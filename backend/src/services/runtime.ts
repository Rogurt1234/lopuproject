import { db } from '../db/client.js';
export async function assertDatabaseMode() {
  const [
    marker,
    article,
    cache,
    candle,
    frame,
    geo,
    vessel,
    presence,
    home,
    household,
    calendar,
    parcel,
    forecast,
    observation,
    classifierModel,
    classifierEvaluation,
    image,
    clientError,
  ] = await Promise.all([
    db.apiCache.findUnique({ where: { key: 'system:fixtures' } }),
    db.article.findFirst({
      where: { OR: [{ origin: 'fixture' }, { id: { startsWith: 'fixture-' } }] },
      select: { id: true },
    }),
    db.apiCache.findFirst({ where: { origin: 'fixture' }, select: { key: true } }),
    db.marketCandle.findFirst({ where: { origin: 'fixture' }, select: { symbol: true } }),
    db.streamMessage.findFirst({
      where: { origin: { startsWith: 'fixture' } },
      select: { id: true },
    }),
    db.geoEvent.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.aisVessel.findFirst({ where: { origin: 'fixture' }, select: { mmsi: true } }),
    db.shipPresence.findFirst({ where: { origin: 'fixture' }, select: { mmsi: true } }),
    db.homeIntegration.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.household.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.calendarConnection.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.parcelBookmark.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.forecastSnapshot.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.forecastObservation.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.classifierModel.findFirst({
      where: { OR: [{ origin: 'fixture' }, { id: { startsWith: 'fixture-' } }] },
      select: { id: true },
    }),
    db.classifierEvaluation.findFirst({
      where: { OR: [{ origin: 'fixture' }, { id: { startsWith: 'fixture-' } }] },
      select: { id: true },
    }),
    db.imageAsset.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
    db.clientError.findFirst({ where: { origin: 'fixture' }, select: { id: true } }),
  ]);
  if (
    marker ||
    article ||
    cache ||
    candle ||
    frame ||
    geo ||
    vessel ||
    presence ||
    home ||
    household ||
    calendar ||
    parcel ||
    forecast ||
    observation ||
    classifierModel ||
    classifierEvaluation ||
    image ||
    clientError
  )
    throw new Error('Refusing fixture-backed data in a real server. Use a clean live database.');
}
