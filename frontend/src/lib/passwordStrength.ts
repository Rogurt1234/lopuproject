/**
 * Password strength with the same zxcvbn-ts setup as the backend (core + common + English
 * dictionaries, and the common-password list counted as score 0). The server accepts score ≥ 3.
 * Loaded on demand: the dictionaries are large and only the registration form needs them.
 */
export const REQUIRED_SCORE = 3;
export const MIN_LENGTH = 10;

let scorer: Promise<(password: string) => number> | null = null;

export function loadPasswordScorer(): Promise<(password: string) => number> {
  scorer ??= Promise.all([
    import('@zxcvbn-ts/core'),
    import('@zxcvbn-ts/language-common'),
    import('@zxcvbn-ts/language-en'),
  ]).then(([core, common, en]) => {
    const strength = new core.ZxcvbnFactory({
      dictionary: { ...common.dictionary, ...en.dictionary },
      graphs: common.adjacencyGraphs,
      translations: en.translations,
    });
    const banned = new Set(common.dictionary['passwords-common'].map((word) => String(word).toLowerCase()));
    return (password: string) => (banned.has(password.toLowerCase()) ? 0 : strength.check(password).score);
  });
  return scorer;
}
