import type { z } from 'zod';
import { classifierReason, classifierDecision } from '../../api/classifier-types.js';
const t = (et: string, en: string) => ({ et, en });
export const classifierNotice = t(
  'Täpsus põhineb ainult administraatori kontrollitud tagasisidel, mitte kõigil uudistel. Sama loo näited hoitakse koos; uusim veerand loorühmadest jääb hindamiseks. Asukohamudel valib ainult tekstis juba leitud riikide vahel.',
  'Accuracy covers administrator-reviewed feedback, not all news. Examples from one story stay together; the newest quarter of story groups is held out. The location model only chooses among countries already detected in the text.',
);
export const classifierReasonTexts: Record<
  z.infer<typeof classifierReason>,
  ReturnType<typeof t>
> = {
  INSUFFICIENT_LABELS: t('Kontrollitud näiteid on liiga vähe.', 'Too few reviewed examples.'),
  INSUFFICIENT_CONTROLS: t(
    'Õige algtulemusega kontrollnäiteid on liiga vähe.',
    'Too few correctly classified baseline controls.',
  ),
  NO_VALID_MODEL: t('Kehtivat õpitud mudelit pole.', 'No valid learned model.'),
  NOT_TRAINED: t('Mudelit pole veel treenitud.', 'The model has not been trained.'),
  LABELS_CHANGED: t(
    'Alusmärgendid või artikli nähtavus on muutunud; kasutatakse algreegleid.',
    'Labels or article visibility changed; static rules are used.',
  ),
  BASELINE_CHANGED: t(
    'Alusreeglid on muutunud; vaja on uut hindamist.',
    'Baseline rules changed; a new evaluation is required.',
  ),
  FEATURE_DISABLED: t('Õppimine on välja lülitatud.', 'Learning is disabled.'),
  FLAGS_UNAVAILABLE: t(
    'Funktsioonilippude olek pole kättesaadav.',
    'Feature flag status is unavailable.',
  ),
  DATA_UNAVAILABLE: t('Hindamisandmed pole kättesaadavad.', 'Evaluation data is unavailable.'),
};
export const classifierDecisionTexts: Record<
  z.infer<typeof classifierDecision>,
  ReturnType<typeof t>
> = {
  INSUFFICIENT_LABELS: classifierReasonTexts.INSUFFICIENT_LABELS,
  INSUFFICIENT_CONTROLS: classifierReasonTexts.INSUFFICIENT_CONTROLS,
  NO_RULES: t(
    'Piisava toega kontekstireegleid ei leitud.',
    'No context rules with enough support were found.',
  ),
  NO_IMPROVEMENT: t(
    'Paranemine ei ületa kasutuselevõtu lävendit.',
    'Improvement does not meet the activation threshold.',
  ),
  REGRESSION: t(
    'Mõni varem õige kontrolltulemus halvenes.',
    'A previously correct control prediction regressed.',
  ),
  WOULD_ACTIVATE: t(
    'Kontroll läbitud; hindamine ei lülita mudelit sisse.',
    'Checks passed; evaluation does not activate the model.',
  ),
  ACTIVATED: t('Kontrollitud mudel võeti kasutusele.', 'The validated model was activated.'),
  UNCHANGED: t('Sama mudel on juba kasutusel.', 'The same model is already active.'),
  LABELS_CHANGED: classifierReasonTexts.LABELS_CHANGED,
};
