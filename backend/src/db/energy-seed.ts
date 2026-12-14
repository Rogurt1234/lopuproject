import { db } from './client.js';
import { databaseWrite } from './write.js';
import type { z } from 'zod';
import { networkRuleSchema } from '../api/energy-types.js';
const verifiedAt = new Date('2026-11-30T17:00:00Z');
export async function seedEnergy() {
  const components = [
    [
      'renewable',
      'Taastuvenergia tasu',
      'Renewable energy fee',
      0.84,
      'https://www.elering.ee/taastuvenergia-tasu',
    ],
    [
      'supplySecurity',
      'Varustuskindluse tasu',
      'Security of supply fee',
      0.758,
      'https://www.elering.ee/varustuskindluse-tasu',
    ],
    [
      'balancing',
      'Tasakaalustamisvõimsuse tasu',
      'Balancing capacity fee',
      0.373,
      'https://www.elering.ee/bilansiteenuse-tasud',
    ],
    [
      'excise',
      'Elektriaktsiis',
      'Electricity excise',
      0.21,
      'https://www.emta.ee/ariklient/maksud-ja-tasumine/aktsiisid/kutus-ja-elektrienergia',
    ],
    [
      'vat',
      'Käibemaks',
      'VAT',
      24,
      'https://www.emta.ee/ariklient/maksud-ja-tasumine/kaibemaks/kaibemaksumaarad-ja-maksuvaba-kaive/uldine-kaibemaksumaar',
    ],
  ] as const;
  await databaseWrite(async () => {
    for (const [code, nameEt, nameEn, valueExVat, sourceUrl] of components) {
      const validFrom = new Date(code === 'vat' ? '2025-06-30T21:00:00Z' : '2025-12-31T22:00:00Z');
      await db.tariffComponent.upsert({
        where: { code_validFrom: { code, validFrom } },
        create: {
          code,
          nameEt,
          nameEn,
          valueExVat,
          sourceUrl,
          validFrom,
          validTo: ['renewable', 'supplySecurity', 'balancing'].includes(code)
            ? new Date('2026-12-31T22:00:00Z')
            : null,
          unit: code === 'vat' ? '%' : 'c/kWh',
          verifiedAt,
        },
        update: {},
      });
    }
    const rule = (
      from: string,
      to: string,
      clock: 'local' | 'standard' = 'local',
      months: number[] = [],
      weekdays = [1, 2, 3, 4, 5],
      holidays = false,
    ): z.infer<typeof networkRuleSchema> => ({ from, to, clock, months, weekdays, holidays });
    const elSource =
      'https://public-docs.elektrilevi.ee/2/7/vorguteenuse_kehtiv_hinnakiri_71ed51b53d.pdf';
    const amps = [0, 16, 20, 25, 32, 40, 50, 63];
    const packages = [
      [
        'vork-1',
        'Võrk 1',
        7.72,
        7.72,
        null,
        null,
        [2.81, 4.85, 5.66, 6.48, 7.63, 8.94, 10.58, 12.71],
      ],
      [
        'vork-2',
        'Võrk 2',
        6.07,
        3.51,
        null,
        null,
        [3.65, 6.8, 8.34, 9.83, 11.91, 14.29, 17.27, 21.14],
      ],
      [
        'vork-4',
        'Võrk 4',
        3.69,
        2.1,
        null,
        null,
        [7.87, 16.91, 20.64, 24.96, 31.01, 37.92, 46.56, 57.79],
      ],
      [
        'vork-5',
        'Võrk 5',
        5.29,
        3.03,
        8.18,
        4.74,
        [3.92, 7.32, 8.99, 10.6, 12.85, 15.42, 18.64, 22.83],
      ],
    ] as const;
    for (const [
      pkg,
      packageName,
      dayRate,
      nightRate,
      peakRate,
      weekendPeakRate,
      fees,
    ] of packages) {
      const validFrom = new Date('2026-05-31T21:00:00Z');
      await db.networkTariff.upsert({
        where: { operator_package_validFrom: { operator: 'elektrilevi', package: pkg, validFrom } },
        create: {
          operator: 'elektrilevi',
          operatorName: 'Elektrilevi',
          package: pkg,
          packageName,
          dayRate,
          nightRate,
          peakRate,
          weekendPeakRate,
          validFrom,
          sourceUrl: elSource,
          approvedSourceUrl: elSource,
          verifiedAt,
          monthlyFee: ([1, 3] as const).flatMap((phaseCount) =>
            amps.map((toAmps, i) => ({
              phaseCount,
              fromAmps: i === 0 ? 0 : amps[i - 1]! + 1,
              toAmps,
              fixedEur: fees[i]!,
              perAmpEur: 0,
            })),
          ),
          rules: {
            timezone: 'Europe/Tallinn',
            day: [rule('07:00', '22:00')],
            peak:
              pkg === 'vork-5'
                ? [
                    rule('09:00', '12:00', 'local', [11, 12, 1, 2, 3]),
                    rule('16:00', '20:00', 'local', [11, 12, 1, 2, 3]),
                  ]
                : [],
            weekendPeak:
              pkg === 'vork-5'
                ? [rule('16:00', '20:00', 'local', [11, 12, 1, 2, 3], [6, 7], true)]
                : [],
          },
        },
        update: {},
      });
    }
    const others = [
      [
        'imatra',
        'Imatra Elekter',
        '2025-01-31T22:00:00Z',
        'https://imatraelekter.ee/media/Imatra-Elekter-hinnakiri-alates-01.02.2025-2.pdf',
        [
          ['partner-24', 'Partner 24', 6.07, 6.07, 0, 0, 0],
          ['partner-12-12', 'Partner 12/12', 7.24, 4.2, 0, 0, 0],
          ['partner-24-pluss', 'Partner 24 Pluss', 3.86, 3.86, 0, 0.2, 0.59],
          ['partner-12-12-pluss', 'Partner 12/12 Pluss', 4.64, 2.71, 0, 0.2, 0.59],
        ],
      ],
      [
        'viru',
        'Viru Elektrivõrgud',
        '2026-05-31T21:00:00Z',
        'https://viruev.ee/wp-content/uploads/2026/03/vorgutasud-1-06-2026-est.pdf',
        [
          ['t1', 'T1', 7.34, 7.34, 0.82, 0, 0],
          ['t2', 'T2', 8.81, 5.09, 0.82, 0, 0],
          ['t3', 'T3', 5.21, 5.21, 2.5, 0.2, 0.6],
          ['t4', 'T4', 6.27, 3.65, 2.5, 0.2, 0.6],
        ],
      ],
    ] as const;
    for (const [operator, operatorName, from, sourceUrl, entries] of others)
      for (const [pkg, packageName, dayRate, nightRate, fixedEur, one, three] of entries) {
        const validFrom = new Date(from);
        await db.networkTariff.upsert({
          where: { operator_package_validFrom: { operator, package: pkg, validFrom } },
          create: {
            operator,
            operatorName,
            package: pkg,
            packageName,
            validFrom,
            dayRate,
            nightRate,
            sourceUrl,
            approvedSourceUrl: sourceUrl,
            verifiedAt,
            monthlyFee: ([1, 3] as const).map((phaseCount) => ({
              phaseCount,
              fromAmps: 1,
              toAmps: 63,
              fixedEur,
              perAmpEur: phaseCount === 1 ? one : three,
            })),
            rules: {
              timezone: 'Europe/Tallinn',
              day: [rule('07:00', '23:00', 'standard', [], [1, 2, 3, 4, 5], true)],
              peak: [],
              weekendPeak: [],
            },
          },
          update: {},
        });
      }
  });
}
