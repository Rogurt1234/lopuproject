import { afterEach, it, expect } from 'vitest';
import { config } from '../src/config.js';
import { emailEndpoints } from '../src/api/v16-email.js';
import {
  emailContentSchema,
  renderEmail,
  type EmailContent,
  categoryForTemplate,
} from '../src/services/email/templates.js';
import {
  unsubscribeToken,
  readUnsubscribeToken,
  recipientHash,
  suppressionExpiry,
} from '../src/services/email/policy.js';
import { emailSettingsPatchSchema } from '../src/api/email-types.js';
import { additionalExportSchema } from '../src/api/privacy-types.js';
import raw from '../tests/mocks/data/v16-email.json' with { type: 'json' };
import portable from '../tests/mocks/data/v10-privacy.json' with { type: 'json' };
const mock = config.MOCK_MODE;
afterEach(() => {
  config.MOCK_MODE = mock;
});
it('validates every exact email fixture and the version16 portable fixture', () => {
  const fixtures = [
    raw.settings,
    raw.settings,
    raw.unsubscribePreview,
    raw.unsubscribe,
    raw.bounce,
    raw.deliveries,
    raw.suppressions,
  ];
  fixtures.forEach((value, i) => emailEndpoints[i]!.response!.parse(value));
  emailSettingsPatchSchema.parse(raw.settingsInput);
  const serialized = JSON.stringify(portable);
  expect(serialized).toContain('"schemaVersion":22');
  const scan = (value: unknown): void => {
    if (value && typeof value === 'object') {
      if ('schemaVersion' in value && 'records' in value) additionalExportSchema.parse(value);
      Object.values(value).forEach(scan);
    }
  };
  scan(portable);
});
const link = (path: string) =>
  new URL(path + '?token=private-test-token', config.PUBLIC_APP_URL).href;
const contents: EmailContent[] = [
  { kind: 'verification', link: link('/kinnita-email') },
  { kind: 'reset', link: link('/taasta-parool') },
  { kind: 'invite', link: link('/households/invite'), householdName: '<script>Home</script>' },
  { kind: 'digest', date: '2026-12-03', body: 'Only real RSS text <img src=x>' },
  { kind: 'alert', title: 'A\r\nB', body: 'Threshold reached & confirmed' },
  { kind: 'weekly-recap', date: '2026-12-03', body: 'Stored weekly numbers only' },
];
for (const language of ['et', 'en'] as const)
  for (const content of contents)
    it('renders escaped ' + language + ' ' + content.kind + ' with no tracking assets', () => {
      const result = renderEmail(
        content,
        language,
        'https://hommik.test/email/unsubscribe?token=opaque',
      );
      expect(result.html).toContain('lang="' + language + '"');
      expect(result.html).not.toContain('<script>');
      expect(result.html).not.toContain('<img');
      expect(result.subject).not.toMatch(/[\r\n]/);
      expect(result.text.includes('token=opaque')).toBe(Boolean(categoryForTemplate(content.kind)));
      if ('body' in content) expect(result.text).toContain(content.body);
      if ('link' in content) {
        expect(result.text).toContain(content.link);
        expect(result.html).toContain('<a href="');
      }
    });
it('rejects external action origins, wrong paths, unexpected data and empty settings patches', () => {
  for (const value of [
    'https://evil.example/taasta-parool',
    'file:///taasta-parool',
    new URL('/wrong', config.PUBLIC_APP_URL).href,
  ])
    expect(emailContentSchema.safeParse({ kind: 'reset', link: value }).success).toBe(false);
  expect(emailSettingsPatchSchema.safeParse({ categories: {} }).success).toBe(false);
  expect(
    emailSettingsPatchSchema.safeParse({
      categories: { alerts: true, email: 'private@example.com' },
    }).success,
  ).toBe(false);
});
it('encrypts randomized recipient/category tokens and rejects tampering, expiry and fixture crossover', () => {
  config.MOCK_MODE = false;
  const now = new Date('2026-12-03T08:00:00Z'),
    a = unsubscribeToken('Reader@example.com', 'alerts', now),
    b = unsubscribeToken('Reader@example.com', 'alerts', now);
  expect(a).not.toBe(b);
  expect(Buffer.from(a, 'base64url').toString('utf8')).not.toContain('example.com');
  expect(readUnsubscribeToken(a, now)).toMatchObject({
    email: 'reader@example.com',
    category: 'alerts',
  });
  expect(() => readUnsubscribeToken(a, new Date(+now + 366 * 86400000))).toThrow(
    'invalid or expired',
  );
  const bytes = Buffer.from(a, 'base64url');
  bytes[15] = bytes[15]! ^ 1;
  expect(() => readUnsubscribeToken(bytes.toString('base64url'), now)).toThrow(
    'invalid or expired',
  );
  config.MOCK_MODE = true;
  expect(() => readUnsubscribeToken(a, now)).toThrow('invalid or expired');
});
it('normalizes recipient hashes without retaining addresses and uses calendar-month expiry', () => {
  expect(recipientHash(' READER@example.com ')).toBe(recipientHash('reader@EXAMPLE.COM'));
  expect(recipientHash('reader@example.com')).toMatch(/^[a-f0-9]{64}$/);
  expect(suppressionExpiry(new Date('2026-01-31T12:00:00Z')).toISOString()).toBe(
    '2027-02-28T12:00:00.000Z',
  );
});
