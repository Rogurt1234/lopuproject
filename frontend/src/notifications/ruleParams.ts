import type { AlertRule } from '../api/types';

export type Direction = 'above' | 'below';
export const INTERCONNECTORS = ['estlink-1', 'estlink-2', 'ee-lv'] as const;
export type InterconnectorId = (typeof INTERCONNECTORS)[number];
export const LINK_STATUSES = ['reduced', 'outage'] as const;
export type LinkStatus = (typeof LINK_STATUSES)[number];

/** Alert rules as plain sentences need one flat shape per rule kind; `unknown` keeps a rule from a newer backend listable. */
export type RuleShape =
  | { kind: 'keyword'; keyword: string }
  | { kind: 'country'; iso2: string }
  | { kind: 'layer'; layer: string }
  | { kind: 'interconnector'; id: InterconnectorId; statuses: LinkStatus[] }
  | { kind: 'market'; symbol: string; direction: Direction; threshold: number }
  | { kind: 'electricity'; direction: Direction; threshold: number }
  | { kind: 'aurora'; thresholdKp: number }
  | { kind: 'unknown' };

/** A stored rule in the shape the sentences use; the generated type already narrows params by `type`. */
export function readRule(rule: AlertRule): RuleShape {
  switch (rule.type) {
    case 'keyword':
      return { kind: 'keyword', keyword: rule.params.keyword };
    case 'country':
      return { kind: 'country', iso2: rule.params.iso2 };
    case 'layer':
      return { kind: 'layer', layer: rule.params.layer };
    case 'interconnector':
      return { kind: 'interconnector', id: rule.params.id, statuses: rule.params.statuses };
    case 'electricity':
      return { kind: 'electricity', direction: rule.params.direction, threshold: rule.params.threshold };
    case 'price':
      return rule.params.kind === 'market'
        ? { kind: 'market', symbol: rule.params.symbol, direction: rule.params.direction, threshold: rule.params.threshold }
        : { kind: 'electricity', direction: rule.params.direction, threshold: rule.params.threshold };
    case 'aurora':
      return { kind: 'aurora', thresholdKp: rule.params.thresholdKp };
    default:
      return { kind: 'unknown' };
  }
}

/** Severity floors behind the plain-language levels, the same as the notification preferences. */
export const SEVERITY_LEVELS = { big: 85, important: 65, all: 0 } as const;
export type SeverityLevel = keyof typeof SEVERITY_LEVELS;
export const levelOf = (value: number): SeverityLevel => (value >= 85 ? 'big' : value >= 65 ? 'important' : 'all');
/** Severity matters only for map events; price, interconnector and aurora matches carry their own severity. */
export const usesSeverity = (shape: RuleShape) => shape.kind === 'keyword' || shape.kind === 'country' || shape.kind === 'layer';
