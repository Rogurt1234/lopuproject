import { expect, it, vi } from 'vitest';
import { createHommikClient } from '../src/client.js';
import {
  putApiV1MeEnergySettings,
  putApiV1MeEnergySettingsV2,
  putApiV1MeEnergySettingsMoney,
  putApiV1OnboardingStepsByStepIdMoney,
} from '../src/operations.generated.js';

const media = 'application/vnd.hommik.v2+json';
const json = () => new Response('{}', { headers: { 'Content-Type': media } });
it('pins Money request/response media while preserving both existing numeric body helpers', async () => {
  const fetcher = vi.fn(async (_request: Request) => json());
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: fetcher,
    headers: { 'Content-Type': media, Accept: media },
  });
  await putApiV1MeEnergySettings(client, { body: { sellerMarginCentsKwh: 1 } });
  await putApiV1MeEnergySettingsV2(client, { body: { sellerMarginCentsKwh: 1 } });
  await putApiV1MeEnergySettingsMoney(client, {
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: { sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false } },
  });
  const requests = fetcher.mock.calls.map(([request]) => request);
  expect(requests.map((request) => request.headers.get('content-type'))).toEqual([
    'application/json',
    'application/json',
    media,
  ]);
  expect(requests.map((request) => request.headers.get('accept'))).toEqual([
    'application/json',
    media,
    media,
  ]);
  expect(await requests[0]!.json()).toEqual({ sellerMarginCentsKwh: 1 });
  expect(await requests[1]!.json()).toEqual({ sellerMarginCentsKwh: 1 });
  expect(await requests[2]!.json()).toEqual({
    sellerMargin: { amount: 1, currency: 'EUR', unit: 'c/kWh', incVat: false },
  });
});
it('uses the selected onboarding path with a flat section patch and current authentication', async () => {
  const fetcher = vi.fn(async (_request: Request) => json());
  const client = createHommikClient({ baseUrl: 'https://hommik.example', fetch: fetcher });
  client.changeAuthentication({ Authorization: 'Bearer demo-current' });
  await putApiV1OnboardingStepsByStepIdMoney(client, {
    params: { path: { stepId: 'energy' } },
    body: {
      data: { sellerMargin: { amount: 0.5, currency: 'EUR', unit: 'c/kWh', incVat: false } },
    },
  });
  const request = fetcher.mock.calls[0]![0];
  expect(new URL(request.url).pathname).toBe('/api/v1/onboarding/steps/energy');
  expect(request.headers.get('authorization')).toBe('Bearer demo-current');
  expect(request.headers.get('content-type')).toBe(media);
  expect(request.credentials).toBe('include');
  expect(await request.json()).toHaveProperty('data.sellerMargin.amount', 0.5);
});
it('fences pending Money responses when the authentication scope changes', async () => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  const client = createHommikClient({
    baseUrl: 'https://hommik.example',
    fetch: async () => {
      await pending;
      return json();
    },
  });
  const response = putApiV1MeEnergySettingsMoney(client, { body: {} });
  client.changeAuthentication();
  release();
  await expect(response).rejects.toMatchObject({ code: 'CONTEXT_CHANGED' });
});
