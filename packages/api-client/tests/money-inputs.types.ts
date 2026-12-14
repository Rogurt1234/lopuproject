import {
  putApiV1MeEnergySettingsV2,
  putApiV1MeEnergySettingsMoney,
  putApiV1MePreferencesMoney,
  putApiV1MePortfolioByIdMoney,
  putApiV1OnboardingStepsByStepIdMoney,
  postApiV1MeFeedbackMoney,
} from '../src/operations.generated.js';
import type { HommikClient } from '../src/client.js';
declare const client: HommikClient;
putApiV1MeEnergySettingsV2(client, { body: { sellerMarginCentsKwh: 1 } });
putApiV1MeEnergySettingsMoney(client, {
  body: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false } },
});
putApiV1MePreferencesMoney(client, {
  body: { notifications: { electricityBelow: null }, energy: { fixedPrice: null } },
});
putApiV1MePortfolioByIdMoney(client, {
  params: { path: { id: 'holding' } },
  body: { quantity: 2 },
});
putApiV1MePortfolioByIdMoney(client, {
  params: { path: { id: 'holding' } },
  body: { buyPrice: { amount: 10, currency: 'USD', unit: 'quote', incVat: null }, currency: 'USD' },
});
putApiV1OnboardingStepsByStepIdMoney(client, {
  params: { path: { stepId: 'energy' } },
  body: { data: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false } } },
});
putApiV1OnboardingStepsByStepIdMoney(client, {
  params: { path: { stepId: 'news' } },
  body: { data: { sources: ['err-et'] } },
});
putApiV1MeEnergySettingsV2(client, {
  body: {
    // @ts-expect-error Existing V2 helpers keep their numeric JSON body.
    sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false },
  },
});
// @ts-expect-error Money helpers reject native numeric aliases.
putApiV1MeEnergySettingsMoney(client, { body: { sellerMarginCentsKwh: 1 } });
const wrongUnit = {
  body: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'EUR/MWh', incVat: false } },
} as const;
// @ts-expect-error Electricity inputs require cents/kWh.
putApiV1MeEnergySettingsMoney(client, wrongUnit);
const wrongTax = {
  body: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: true } },
} as const;
// @ts-expect-error Seller margin is an ex-VAT input.
putApiV1MeEnergySettingsMoney(client, wrongTax);
const missingQuoteCurrency = {
  params: { path: { id: 'holding' } },
  body: { quantity: 2, buyPrice: { amount: 1, currency: 'EUR', unit: 'quote', incVat: null } },
} as const;
// @ts-expect-error A price update requires an explicit quote currency, including variable inputs.
putApiV1MePortfolioByIdMoney(client, missingQuoteCurrency);
const wrongSection = {
  params: { path: { stepId: 'news' } },
  body: { data: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false } } },
} as const;
// @ts-expect-error Onboarding must correlate path and body section.
putApiV1OnboardingStepsByStepIdMoney(client, wrongSection);
const nestedSection = {
  params: { path: { stepId: 'energy' } },
  body: { data: { energy: {} } },
} as const;
// @ts-expect-error Onboarding sections are flat, not nested under another energy key.
putApiV1OnboardingStepsByStepIdMoney(client, nestedSection);
// @ts-expect-error Canonical preferences exclude derived legacy language fields.
putApiV1MePreferencesMoney(client, { body: { language: 'fi' } });
const wrongFeedbackTax = {
  body: {
    requestId: '00000000-0000-4000-8000-000000000001',
    itemType: 'electricity',
    itemId: 'slot',
    issue: 'price',
    comment: '',
    context: {
      title: null,
      sourceId: null,
      expectedCategory: null,
      expectedCountry: null,
      expectedPrice: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: true },
    },
  },
} as const;
// @ts-expect-error Feedback price tax basis is unknown and must be null.
postApiV1MeFeedbackMoney(client, wrongFeedbackTax);
// @ts-expect-error Unsupported operations are excluded from the raw canonical-input transport.
client.rawMoney.POST('/api/v1/auth/login', {
  body: { email: 'demo@hommik.test', password: 'password' },
});
