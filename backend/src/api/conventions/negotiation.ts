export const CANONICAL_JSON = 'application/vnd.hommik.v2+json';
export function wantsCanonical(req: { get(name: 'accept'): string | undefined }) {
  const accepts = (req.get('accept') ?? '')
    .toLowerCase()
    .split(',')
    .map((part) => {
      const [type, ...parameters] = part.trim().split(';'),
        raw = parameters.find((parameter) => parameter.trim().startsWith('q=')),
        quality = raw ? Number(raw.trim().slice(2)) : 1;
      return {
        type,
        quality: Number.isFinite(quality) && quality >= 0 && quality <= 1 ? quality : 0,
      };
    });
  const canonical = Math.max(
      0,
      ...accepts.filter((entry) => entry.type === CANONICAL_JSON).map((entry) => entry.quality),
    ),
    legacy = Math.max(
      0,
      ...accepts.filter((entry) => entry.type === 'application/json').map((entry) => entry.quality),
    );
  return canonical > 0 && canonical >= legacy;
}
