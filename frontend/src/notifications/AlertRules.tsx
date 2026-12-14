import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useId, useMemo, useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import { api } from '../api/endpoints';
import type { AlertRule, AlertRuleInput } from '../api/types';
import { v10 } from '../api/v10';
import { QueryView } from '../components/QueryView';
import { SkeletonLines } from '../components/Skeleton';
import { useI18n } from '../i18n/I18nProvider';
import { localise } from '../i18n/localise';
import {
  INTERCONNECTORS,
  LINK_STATUSES,
  SEVERITY_LEVELS,
  levelOf,
  readRule,
  usesSeverity,
  type Direction,
  type LinkStatus,
  type RuleShape,
  type SeverityLevel,
} from './ruleParams';

export const ALERT_RULES_KEY = ['alert-rules'] as const;

/** Electricity thresholds are set in the notification preferences above, so the form does not offer them twice. */
const FORM_KINDS = ['keyword', 'country', 'layer', 'market', 'interconnector', 'aurora'] as const;
type FormKind = (typeof FORM_KINDS)[number];

/** One sentence per rule, in the reader's language. */
export function useDescribeRule() {
  const { t, lang, fmt } = useI18n();
  const layers = useQuery({ queryKey: ['layers'], queryFn: v10.layers, staleTime: 5 * 60_000 });
  const regions = useMemo(() => new Intl.DisplayNames([lang], { type: 'region' }), [lang]);
  const r = t.alertRules;
  return (shape: RuleShape, type: string): string => {
    switch (shape.kind) {
      case 'keyword':
        return r.sentence.keyword(shape.keyword);
      case 'country':
        return r.sentence.country(regions.of(shape.iso2.toUpperCase()) ?? shape.iso2);
      case 'layer': {
        const layer = layers.data?.layers.find((item) => item.id === shape.layer);
        return r.sentence.layer(layer ? localise(layer, 'name', lang) : shape.layer);
      }
      case 'interconnector':
        return r.sentence.link(r.links[shape.id], shape.statuses.map((value) => r.statuses[value]).join(` ${r.or} `));
      case 'market':
        return r.sentence.market(shape.symbol, r.directions[shape.direction], fmt.number(shape.threshold, 0, 4));
      case 'electricity':
        return r.sentence.electricity(r.directions[shape.direction], fmt.number(shape.threshold, 1, 2));
      case 'aurora':
        return r.sentence.aurora(fmt.number(shape.thresholdKp, 0, 1));
      default:
        return r.sentence.unknown(type);
    }
  };
}

/** The reader's own alert rules: each as a sentence that can be paused or deleted, and a form to add one. */
export function AlertRules() {
  const { t } = useI18n();
  const rules = useQuery({ queryKey: ALERT_RULES_KEY, queryFn: api.alertRules, staleTime: 60_000 });
  return (
    <div className="space-y-6">
      <QueryView query={rules} skeleton={<SkeletonLines count={3} />}>
        {(data) =>
          data.rules.length === 0 ? (
            <p className="text-sm text-muted">{t.alertRules.empty}</p>
          ) : (
            <ul className="divide-y divide-rule border-y border-rule">
              {data.rules.map((rule) => (
                <RuleRow key={rule.id} rule={rule} />
              ))}
            </ul>
          )
        }
      </QueryView>
      <AddRule />
    </div>
  );
}

function RuleRow({ rule }: { rule: AlertRule }) {
  const { t, fmt } = useI18n();
  const client = useQueryClient();
  const describe = useDescribeRule();
  const shape = readRule(rule);
  const sentence = describe(shape, rule.type);
  const refresh = () => void client.invalidateQueries({ queryKey: ALERT_RULES_KEY });
  const toggle = useMutation({ mutationFn: (enabled: boolean) => api.updateAlertRule(rule.id, { enabled }), onSettled: refresh });
  const remove = useMutation({ mutationFn: () => api.deleteAlertRule(rule.id), onSuccess: refresh });
  const enabled = toggle.isPending && toggle.variables !== undefined ? toggle.variables : rule.enabled;
  return (
    <li className="flex items-start gap-3 py-2">
      <label className="flex min-h-11 min-w-0 flex-1 items-start gap-3 pt-2.5">
        <input
          type="checkbox"
          className="mt-0.5 size-4 shrink-0 accent-[rgb(var(--accent))]"
          checked={enabled}
          onChange={(event) => toggle.mutate(event.target.checked)}
          aria-describedby={`${rule.id}-meta`}
        />
        <span className="min-w-0">
          <span className={enabled ? '' : 'text-muted'}>{sentence}</span>
          <span id={`${rule.id}-meta`} className="block text-xs text-muted">
            {!enabled && `${t.alertRules.paused} · `}
            {usesSeverity(shape) && `${t.alertRules.levels[levelOf(rule.minSeverity)]} · `}
            {rule.lastEvaluatedAt ? t.alertRules.checked(fmt.stamp(rule.lastEvaluatedAt)) : t.alertRules.notChecked}
          </span>
          {(toggle.isError || remove.isError) && (
            <span role="alert" className="block text-xs text-dear">
              {t.alertRules.changeFailed}
            </span>
          )}
        </span>
      </label>
      <button
        type="button"
        className="inline-flex size-11 shrink-0 items-center justify-center text-muted hover:text-dear"
        aria-label={t.alertRules.delete(sentence)}
        disabled={remove.isPending}
        onClick={() => remove.mutate()}
      >
        <Trash2 aria-hidden="true" className="size-4" />
      </button>
    </li>
  );
}

function AddRule() {
  const { t, lang } = useI18n();
  const id = useId();
  const client = useQueryClient();
  const r = t.alertRules;
  const [kind, setKind] = useState<FormKind>('keyword');
  const [level, setLevel] = useState<SeverityLevel>('important');
  const [statuses, setStatuses] = useState<LinkStatus[]>(['outage']);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState('');
  const layers = useQuery({ queryKey: ['layers'], queryFn: v10.layers, staleTime: 5 * 60_000, enabled: kind === 'layer' });
  const describe = useDescribeRule();

  const add = useMutation({
    mutationFn: (body: AlertRuleInput) => api.addAlertRule(body),
    onSuccess: ({ rule }) => {
      setError(null);
      setAdded(r.added(describe(readRule(rule), rule.type)));
      void client.invalidateQueries({ queryKey: ALERT_RULES_KEY });
    },
    onError: (caught) => {
      const code = caught instanceof ApiError ? caught.code : null;
      setError(
        code === 'INVALID_INSTRUMENT'
          ? t.portfolio.unknownSymbol
          : caught instanceof ApiError && caught.status === 404 && kind === 'country'
            ? r.unknownCountry
            : r.failed,
      );
    },
  });

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const value = (name: string) => String(data.get(name) ?? '').trim();
    const decimal = (name: string) => Number(value(name).replace(',', '.'));
    const minSeverity = SEVERITY_LEVELS[level];
    const body = ((): AlertRuleInput | null => {
      switch (kind) {
        case 'keyword':
          return { type: 'keyword', params: { keyword: value('keyword') }, minSeverity };
        case 'country':
          return { type: 'country', params: { iso2: value('iso2').toUpperCase() }, minSeverity };
        case 'layer': {
          // Only a layer from the backend's own list can be chosen.
          const layer = layers.data?.layers.find((item) => item.id === value('layer'));
          return layer ? { type: 'layer', params: { layer: layer.id }, minSeverity } : null;
        }
        case 'market': {
          const direction: Direction = value('direction') === 'below' ? 'below' : 'above';
          return {
            type: 'price',
            params: { kind: 'market', symbol: value('symbol').toUpperCase(), direction, threshold: decimal('threshold') },
          };
        }
        case 'interconnector': {
          const link = INTERCONNECTORS.find((item) => item === value('link'));
          if (!link || statuses.length === 0) return null;
          return { type: 'interconnector', params: { id: link, statuses } };
        }
        case 'aurora':
          return { type: 'aurora', params: { thresholdKp: decimal('kp') } };
      }
    })();
    if (!body) return setError(kind === 'interconnector' ? r.pickStatus : r.failed);
    setAdded('');
    add.mutate(body);
  };

  const label = (name: string, text: string) => (
    <label htmlFor={`${id}-${name}`} className="mb-1 block text-sm">
      {text}
    </label>
  );
  const kindFields: Record<FormKind, JSX.Element> = {
    keyword: (
      <div className="sm:col-span-2">
        {label('keyword', r.keywordLabel)}
        <input id={`${id}-keyword`} name="keyword" required minLength={2} maxLength={100} className="field" aria-describedby={`${id}-keyword-hint`} />
        <p id={`${id}-keyword-hint`} className="mt-1 text-xs text-muted">
          {r.keywordHint}
        </p>
      </div>
    ),
    country: (
      <div>
        {label('iso2', r.countryLabel)}
        <input
          id={`${id}-iso2`}
          name="iso2"
          required
          pattern="[A-Za-z]{2}"
          maxLength={2}
          autoCapitalize="characters"
          className="field w-24 uppercase"
          aria-describedby={`${id}-iso2-hint`}
        />
        <p id={`${id}-iso2-hint`} className="mt-1 text-xs text-muted">
          {r.countryHint}
        </p>
      </div>
    ),
    layer: (
      <div className="sm:col-span-2">
        {label('layer', r.layerLabel)}
        <select id={`${id}-layer`} name="layer" required className="field">
          {(layers.data?.layers ?? []).map((layer) => (
            <option key={layer.id} value={layer.id}>
              {localise(layer, 'name', lang)}
              {layer.available ? '' : ` (${r.layerOff})`}
            </option>
          ))}
        </select>
      </div>
    ),
    market: <MarketFields id={id} />,
    interconnector: (
      <>
        <div>
          {label('link', r.linkLabel)}
          <select id={`${id}-link`} name="link" className="field">
            {INTERCONNECTORS.map((link) => (
              <option key={link} value={link}>
                {r.links[link]}
              </option>
            ))}
          </select>
        </div>
        <fieldset>
          <legend className="mb-1 text-sm">{r.statusesLabel}</legend>
          {LINK_STATUSES.map((value) => (
            <label key={value} className="flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={statuses.includes(value)}
                onChange={(event) =>
                  setStatuses((current) => (event.target.checked ? [...current, value] : current.filter((item) => item !== value)))
                }
              />
              {r.statuses[value]}
            </label>
          ))}
        </fieldset>
      </>
    ),
    aurora: (
      <div className="sm:col-span-2">
        {label('kp', r.kpLabel)}
        <input
          id={`${id}-kp`}
          name="kp"
          required
          inputMode="decimal"
          pattern="[0-9]([.,][0-9])?"
          defaultValue="5"
          className="field w-24"
          aria-describedby={`${id}-kp-hint`}
        />
        <p id={`${id}-kp-hint`} className="mt-1 text-xs text-muted">
          {r.kpHint}
        </p>
      </div>
    ),
  };

  return (
    <form onSubmit={submit} className="border-t border-rule pt-4">
      <h3 className="mb-3 font-serif text-lg font-semibold">{r.add}</h3>
      <div className="grid gap-3 sm:grid-cols-3 sm:items-start">
        <div>
          {label('kind', r.kind)}
          <select
            id={`${id}-kind`}
            className="field"
            value={kind}
            onChange={(event) => {
              const next = FORM_KINDS.find((item) => item === event.target.value);
              if (next) setKind(next);
              setError(null);
            }}
          >
            {FORM_KINDS.map((item) => (
              <option key={item} value={item}>
                {r.kinds[item]}
              </option>
            ))}
          </select>
        </div>
        {kindFields[kind]}
        {(kind === 'keyword' || kind === 'country' || kind === 'layer') && (
          <div>
            {label('level', r.levelLabel)}
            <select
              id={`${id}-level`}
              className="field"
              value={level}
              onChange={(event) => setLevel(event.target.value === 'big' ? 'big' : event.target.value === 'all' ? 'all' : 'important')}
            >
              {(Object.keys(SEVERITY_LEVELS) as SeverityLevel[]).map((value) => (
                <option key={value} value={value}>
                  {r.levels[value]}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className="button" disabled={add.isPending}>
          {r.save}
        </button>
        <p role="alert" className="text-sm text-dear">
          {error}
        </p>
        <p aria-live="polite" className="text-sm">
          {added}
        </p>
      </div>
    </form>
  );
}

/** Symbol, direction and threshold for a stock price rule; also used on the stock page with the symbol fixed. */
export function MarketFields({ id, symbol, price }: { id: string; symbol?: string; price?: number }) {
  const { t, lang } = useI18n();
  const r = t.alertRules;
  const start = price === undefined ? '' : lang === 'en' ? String(price) : String(price).replace('.', ',');
  return (
    <>
      {symbol ? (
        <input type="hidden" name="symbol" value={symbol} />
      ) : (
        <div>
          <label htmlFor={`${id}-symbol`} className="mb-1 block text-sm">
            {t.onboarding.markets.symbol}
          </label>
          <input id={`${id}-symbol`} name="symbol" required maxLength={12} autoCapitalize="characters" autoComplete="off" className="field" />
        </div>
      )}
      <div>
        <label htmlFor={`${id}-direction`} className="mb-1 block text-sm">
          {r.directionLabel}
        </label>
        <select id={`${id}-direction`} name="direction" className="field">
          <option value="above">{r.directions.above}</option>
          <option value="below">{r.directions.below}</option>
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-threshold`} className="mb-1 block text-sm">
          {r.thresholdLabel}
        </label>
        <input
          id={`${id}-threshold`}
          name="threshold"
          required
          inputMode="decimal"
          pattern="-?[0-9]+([.,][0-9]+)?"
          defaultValue={start}
          className="field"
        />
      </div>
    </>
  );
}

