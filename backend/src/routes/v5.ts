import { Router, type RequestHandler } from 'express';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { requireUser } from '../middleware/auth.js';
import { AppError } from '../lib/errors.js';
import { componentInput, networkInput } from '../api/v5-schemas.js';
import { energySettingsSchema } from '../api/energy-types.js';
import { tariffCatalog, energySettings, updateEnergy } from '../services/energy.js';
import { monthlyEstimate } from '../services/monthly-estimate.js';
import { requestEnergy } from '../services/request-energy.js';
import { lockAccountAdministration } from '../db/administration-lock.js';
import { requireCurrentAdmin } from '../services/admin/common.js';
export const v5Router = Router({ caseSensitive: true });
v5Router.get('/chokepoints', async (_req, res) => {
  res.json(await (await import('../services/maps/chokepoints.js')).chokepoints());
});
export const requireAdmin: RequestHandler = (req, res, next) => {
  requireUser(req, res, () => {
    if (req.adminModeOff)
      throw new AppError(403, 'ADMIN_MODE_OFF', 'Administrator mode is disabled.');
    if (req.role !== 'admin') throw new AppError(403, 'FORBIDDEN', 'Administrator role required.');
    next();
  });
};
v5Router.get('/me/energy-settings', requireUser, async (req, res) => {
  res.json(await energySettings(req.user!.id));
});
v5Router.put('/me/energy-settings', requireUser, async (req, res) => {
  res.json(await updateEnergy(req.user!.id, energySettingsSchema.partial().parse(req.body)));
});
v5Router.get('/electricity/tariffs', async (req, res) => {
  res.json(await tariffCatalog(req.query.at ? new Date(String(req.query.at)) : undefined));
});
v5Router.get('/electricity/monthly-estimate', async (req, res) => {
  res.json(
    await monthlyEstimate(
      String(req.query.month ?? DateTime.now().setZone('Europe/Tallinn').toFormat('yyyy-MM')),
      req.user?.id,
      await requestEnergy(req),
    ),
  );
});
v5Router.post('/admin/tariffs/components', requireAdmin, async (req, res) => {
  const { supersedePrevious, ...i } = componentInput.parse(req.body),
    validFrom = new Date(i.validFrom),
    validTo = i.validTo ? new Date(i.validTo) : null;
  if (validTo && +validTo <= +validFrom)
    throw new AppError(400, 'INVALID_PERIOD', 'validTo must follow validFrom.');
  if ((i.code === 'vat' && i.unit !== '%') || (i.code !== 'vat' && i.unit !== 'c/kWh'))
    throw new AppError(400, 'INVALID_UNIT', 'Invalid component unit.');
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, req.user!.id);
      if (supersedePrevious)
        await tx.tariffComponent.updateMany({
          where: {
            code: i.code,
            validFrom: { lt: validFrom },
            OR: [{ validTo: null }, { validTo: { gt: validFrom } }],
          },
          data: { validTo: validFrom },
        });
      if (
        await tx.tariffComponent.count({
          where: {
            code: i.code,
            ...(validTo ? { validFrom: { lt: validTo } } : {}),
            OR: [{ validTo: null }, { validTo: { gt: validFrom } }],
          },
        })
      )
        throw new AppError(409, 'TARIFF_OVERLAP', 'Tariff validity overlaps an existing row.');
      await tx.tariffComponent.create({
        data: {
          code: i.code,
          nameEt: i.name_et,
          nameEn: i.name_en,
          unit: i.unit,
          valueExVat: i.valueExVat,
          sourceUrl: i.sourceUrl,
          validFrom,
          validTo,
          verifiedAt: new Date(),
        },
      });
    }),
  );
  const component = (await tariffCatalog(validFrom)).components.find((c) => c.code === i.code)!;
  res.status(201).json({ component });
});
v5Router.post('/admin/tariffs/network', requireAdmin, async (req, res) => {
  const { supersedePrevious, ...i } = networkInput.parse(req.body),
    validFrom = new Date(i.validFrom),
    validTo = i.validTo ? new Date(i.validTo) : null;
  if ((validTo && +validTo <= +validFrom) || !DateTime.now().setZone(i.rules.timezone).isValid)
    throw new AppError(400, 'INVALID_TARIFF', 'Invalid tariff dates or timezone.');
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      await lockAccountAdministration(tx);
      await requireCurrentAdmin(tx, req.user!.id);
      if (supersedePrevious)
        await tx.networkTariff.updateMany({
          where: {
            operator: i.operator,
            package: i.package,
            validFrom: { lt: validFrom },
            OR: [{ validTo: null }, { validTo: { gt: validFrom } }],
          },
          data: { validTo: validFrom },
        });
      if (
        await tx.networkTariff.count({
          where: {
            operator: i.operator,
            package: i.package,
            ...(validTo ? { validFrom: { lt: validTo } } : {}),
            OR: [{ validTo: null }, { validTo: { gt: validFrom } }],
          },
        })
      )
        throw new AppError(409, 'TARIFF_OVERLAP', 'Tariff validity overlaps an existing row.');
      await tx.networkTariff.create({ data: { ...i, validFrom, validTo, verifiedAt: new Date() } });
    }),
  );
  res.status(201).json({
    tariff: (await tariffCatalog(validFrom)).networks.find(
      (n) => n.operator === i.operator && n.package === i.package,
    )!,
  });
});
