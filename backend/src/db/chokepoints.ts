import { db } from './client.js';
import { databaseWrite } from './write.js';
const rows = [
  ['suez', 'Suessi kanal', 'Suez Canal', 32.1, 29.8, 32.7, 31.4],
  ['panama', 'Panama kanal', 'Panama Canal', -80.1, 8.5, -79.3, 9.7],
  ['hormuz', 'Hormuzi väin', 'Strait of Hormuz', 55.5, 25.5, 57.5, 27.5],
  ['malacca', 'Malaka väin', 'Strait of Malacca', 98, 1, 104.5, 6.8],
  ['bab-el-mandeb', 'Bab el Mandeb', 'Bab-el-Mandeb', 42.6, 12.1, 44.1, 13.3],
  ['bosporus', 'Bosporus', 'Bosporus', 28.9, 40.9, 29.3, 41.4],
  ['danish-straits', 'Taani väinad', 'Danish straits', 9.5, 54.4, 13.1, 57.9],
  ['gulf-of-finland', 'Soome laht', 'Gulf of Finland', 22, 59, 31, 61],
] as const;
export async function seedChokepoints() {
  await databaseWrite(async () => {
    for (const [id, nameEt, nameEn, w, s, e, n] of rows) {
      const data = {
        nameEt,
        nameEn,
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [w, s],
              [e, s],
              [e, n],
              [w, n],
              [w, s],
            ],
          ],
        },
        sourceUrl:
          'https://www.eia.gov/international/analysis/special-topics/World_Oil_Transit_Chokepoints',
      };
      await db.chokepoint.upsert({ where: { id }, create: { id, ...data }, update: data });
    }
  });
}
