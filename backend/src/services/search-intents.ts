import { z } from 'zod';
import { uiTextSchema, type UiLocale } from '../lib/ui-locale.js';
import type { SearchResult } from '../api/search-result-types.js';
import type { SettingSection } from '../api/settings-schema-types.js';
import input from '../api/search-copy.json' with { type: 'json' };
const copy = z
  .object({
    pages: z.array(
      z
        .object({
          id: z.string(),
          requiresLogin: z.boolean(),
          capability: z.string().nullable(),
          title: uiTextSchema,
        })
        .strict(),
    ),
    commands: z.array(
      z
        .object({ id: z.string(), enabled: z.boolean(), title: uiTextSchema, help: uiTextSchema })
        .strict(),
    ),
  })
  .strict()
  .parse(input);
export function searchIntents(sections: SettingSection[], locale: UiLocale) {
  const entries: { hit: SearchResult; terms: string[] }[] = [];
  for (const page of copy.pages)
    entries.push({
      hit: {
        id: 'page:' + page.id,
        type: 'page',
        title: page.title[locale],
        description: null,
        capability: page.capability,
        requiresLogin: page.requiresLogin,
        target: { kind: 'page', pageId: page.id },
      },
      terms: Object.values(page.title),
    });
  for (const section of sections) {
    const sectionTerms = [...Object.values(section.title), ...Object.values(section.help)];
    entries.push({
      hit: {
        id: 'setting:' + section.id,
        type: 'setting',
        title: section.title[locale],
        description: section.help[locale],
        capability: section.capability,
        requiresLogin: true,
        target: { kind: 'setting', sectionId: section.id, fieldPath: null },
      },
      terms: sectionTerms,
    });
    for (const field of section.fields)
      entries.push({
        hit: {
          id: `setting:${section.id}:${field.path}`,
          type: 'setting',
          title: field.label[locale],
          description: field.help[locale],
          capability: field.capability ?? section.capability,
          requiresLogin: true,
          target: { kind: 'setting', sectionId: section.id, fieldPath: field.path },
        },
        terms: [...Object.values(field.label), ...Object.values(field.help)],
      });
  }
  for (const command of copy.commands)
    entries.push({
      hit: {
        id: 'command:' + command.id,
        type: 'command',
        title: command.title[locale],
        description: command.help[locale],
        capability: null,
        requiresLogin: true,
        target: {
          kind: 'command',
          command: 'device.night-schedule',
          enabled: command.enabled,
          requiresDeviceSelection: true,
          requiresConfirmation: true,
        },
      },
      terms: [...Object.values(command.title), ...Object.values(command.help)],
    });
  return entries;
}
