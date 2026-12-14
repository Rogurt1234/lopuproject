import { assertFeatureRule } from '../flags/index.js';
import type { FeatureSubject } from '../../api/feature-types.js';
export const coverageOrigin = () => 'real' as const;
export const coverageNotice = {
  et: 'Ajad pärinevad RSS-ist ja esimesest salvestatud vaatlusest, mitte tõendatud esmakajastusest. Piirkond kirjeldab väljaande teadaolevat asukohariiki; hinnanguid ei anta.',
  en: 'Times come from RSS and the first stored observation, not verified first-ever reporting. Regions describe the outlet’s recorded home country; no ratings are assigned.',
};
export async function assertCoverage(subject?: FeatureSubject) {
  await assertFeatureRule('data.news', subject);
  await assertFeatureRule('data.coverage', subject);
}
