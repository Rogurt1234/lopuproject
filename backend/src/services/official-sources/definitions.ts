import { z } from 'zod';
import data from '../../data/official-sources.json' with { type: 'json' };
import {
  officialSourceDefinition,
  officialDefinitionCatalogue,
} from '../../api/official-source-types.js';
export const officialDefinitions = officialDefinitionCatalogue
  .extend({ sources: z.array(officialSourceDefinition) })
  .parse(data);
export const VERIFIED_OFFICIAL_FEEDS = officialDefinitions.sources.flatMap((source) =>
  source.sourceId && source.feedUrl
    ? [
        {
          id: source.sourceId,
          name: source.name.et,
          feedUrl: source.feedUrl,
          language: 'et',
          region: 'ee',
          category: source.id === 'health' ? 'health' : 'politics',
          official: true,
        },
      ]
    : [],
);
