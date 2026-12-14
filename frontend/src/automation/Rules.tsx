import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useId, useState, type FormEvent } from 'react';
import { smarthome, type AutomationInput, type AutomationRule, type OverrideMode, type RuleKind } from '../api/smarthome';
import { useI18n } from '../i18n/I18nProvider';
import { autoKeys, useAutoError, useEntities } from './Connections';

/** The contract's documented defaults; a new rule plans daily inside its window and never runs on forecasts. */
const RULE_DEFAULTS: AutomationInput['params'] = {
  allowForecast: false,
  deadline: null,
  energyEntityId: null,
  powerEntityId: null,
  hours: null,
  targetKwh: null,
  powerKw: null,
  priceLimitCentsKwh: null,
  maxRuntimeMinutes: 120,
  minOnMinutesPerDay: 0,
  planning: 'daily',
  windowFrom: '00:00',
  windowTo: '00:00',
};

const euros = (format: (value: number, digits: number) => string, value: number) => `${format(value, 2)} €`;

/**
 * Rules that run a load in the cheapest FINAL-price hours (network fees and VAT included), charge
 * to a target, or only below a price cap. Each shows today's plan, its expected saving against
 * running at random times, and quick overrides.
 */
export function Rules() {
  const { t } = useI18n();
  const id = useId();
  const rules = useQuery({ queryKey: autoKeys.rules, queryFn: smarthome.rules });
  const { integrations } = useEntities();
  if (integrations.length === 0 && (rules.data?.rules.length ?? 0) === 0) return null;
  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.automation.rules}
      </h2>
      <div className="divide-y divide-rule">
        {rules.data?.rules.map((rule) => (
          <RuleCard key={rule.id} rule={rule} />
        ))}
      </div>
      <NewRule />
    </section>
  );
}

function RuleCard({ rule }: { rule: AutomationRule }) {
  const { t, fmt } = useI18n();
  const client = useQueryClient();
  const errorText = useAutoError();
  const schedule = useQuery({
    queryKey: autoKeys.schedule(rule.id),
    queryFn: () => smarthome.schedule(rule.id),
    enabled: rule.enabled,
  });
  const refresh = () => client.invalidateQueries({ queryKey: ['smarthome'] });
  const toggle = useMutation({ mutationFn: () => smarthome.updateRule(rule.id, { enabled: !rule.enabled }), onSettled: refresh });
  const remove = useMutation({ mutationFn: () => smarthome.deleteRule(rule.id), onSettled: refresh });
  const override = useMutation({
    mutationFn: (mode: OverrideMode) =>
      smarthome.override(rule.id, mode, mode === 'auto' ? undefined : new Date(Date.now() + 3_600_000).toISOString()),
    onSettled: refresh,
  });
  const error = toggle.error ?? remove.error ?? override.error;
  const plan = schedule.data;
  const params = rule.params;
  const summary =
    rule.kind === 'cheapest_hours'
      ? t.automation.summary.hours(fmt.number(params.hours ?? 0, 0, 2))
      : rule.kind === 'charge'
        ? t.automation.summary.charge(fmt.number(params.targetKwh ?? 0, 0, 1), fmt.number(params.powerKw ?? 0, 0, 1))
        : t.automation.summary.limit(fmt.number(params.priceLimitCentsKwh ?? 0, 1), t.electricity.unit);
  const window = params.windowFrom === params.windowTo ? t.automation.allDay : `${params.windowFrom}–${params.windowTo}`;

  return (
    <article className="py-4">
      <header className="flex flex-wrap items-baseline gap-x-3">
        <h3 className={`font-serif text-lg font-semibold ${rule.enabled ? '' : 'text-muted'}`}>{rule.name}</h3>
        <p className="text-sm text-muted">
          {summary} · {window}
        </p>
      </header>
      {rule.override.mode !== 'auto' && (
        <p className="mt-1 border-l-2 border-accent pl-2 text-sm">
          {rule.override.mode === 'on' ? t.automation.forcedOn : t.automation.forcedOff}
          {rule.override.until && ` ${t.automation.until(fmt.stamp(rule.override.until))}`}
        </p>
      )}
      {rule.enabled && plan && (
        <div className="mt-2 text-sm">
          {plan.status === 'unavailable' ? (
            <p className="text-muted">{t.automation.noPlan}</p>
          ) : (
            <>
              <p className="font-medium">{t.automation.todayPlan}</p>
              <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                {plan.intervals.map((slot) => (
                  <li key={slot.from}>
                    {fmt.time(slot.from)}–{fmt.time(slot.to)}{' '}
                    <span className="text-muted">
                      {fmt.number(slot.avgFinalCentsKwh, 1)} {t.electricity.unit}
                      {slot.reason === 'minimum_runtime' && ` · ${t.automation.minimum}`}
                    </span>
                  </li>
                ))}
              </ul>
              {plan.expectedSavingsEur !== null && plan.totalCostEur !== null && (
                <p className="mt-1 text-muted">
                  {t.automation.expected(euros(fmt.number, plan.totalCostEur), euros(fmt.number, plan.expectedSavingsEur))}
                </p>
              )}
            </>
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <button type="button" className="button-quiet" disabled={override.isPending} onClick={() => override.mutate('on')}>
          {t.automation.onHour}
        </button>
        <button type="button" className="button-quiet" disabled={override.isPending} onClick={() => override.mutate('off')}>
          {t.automation.offHour}
        </button>
        {rule.override.mode !== 'auto' && (
          <button type="button" className="button-quiet" onClick={() => override.mutate('auto')}>
            {t.automation.backToAuto}
          </button>
        )}
        <button type="button" className="button-quiet" aria-pressed={!rule.enabled} onClick={() => toggle.mutate()}>
          {rule.enabled ? t.automation.pause : t.automation.resume}
        </button>
        <button type="button" className="button-quiet text-dear" onClick={() => remove.mutate()}>
          {t.automation.delete}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-dear">
          {errorText(error)}
        </p>
      )}
    </article>
  );
}

function NewRule() {
  const { t } = useI18n();
  const id = useId();
  const client = useQueryClient();
  const errorText = useAutoError();
  const { entities } = useEntities();
  const loads = entities.filter((entity) => entity.domain === 'switch' || entity.domain === 'light');
  const [target, setTarget] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<RuleKind>('cheapest_hours');
  const [hours, setHours] = useState('3');
  const [targetKwh, setTargetKwh] = useState('');
  const [powerKw, setPowerKw] = useState('');
  const [limit, setLimit] = useState('10');
  const [from, setFrom] = useState('00:00');
  const [to, setTo] = useState('00:00');
  const create = useMutation({
    mutationFn: (body: AutomationInput) => smarthome.createRule(body),
    onSuccess: () => {
      setName('');
      void client.invalidateQueries({ queryKey: ['smarthome'] });
    },
  });
  const number = (value: string) => Number(value.replace(',', '.'));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const entity = loads.find((entry) => `${entry.integrationId}|${entry.id}` === target);
    if (!entity) return;
    const params = {
      ...RULE_DEFAULTS,
      ...(kind === 'cheapest_hours'
        ? { hours: Math.round(number(hours) * 4) / 4 }
        : kind === 'charge'
          ? { targetKwh: number(targetKwh), powerKw: number(powerKw) }
          : { priceLimitCentsKwh: number(limit) }),
    };
    create.mutate({
      integrationId: entity.integrationId,
      entityId: entity.id,
      name: name.trim() || entity.name,
      kind,
      enabled: true,
      params: { ...params, windowFrom: from, windowTo: to },
    });
  };

  if (loads.length === 0) return <p className="border-t border-rule py-3 text-sm text-muted">{t.automation.needLoad}</p>;

  return (
    <form onSubmit={submit} aria-labelledby={`${id}-title`} className="mt-2 grid gap-3 border-t border-rule pt-4 sm:grid-cols-2">
      <h3 id={`${id}-title`} className="font-serif text-lg font-semibold sm:col-span-2">
        {t.automation.newRule}
      </h3>
      <label className="text-sm">
        <span className="mb-1 block font-medium">{t.automation.load}</span>
        <select className="field" value={target} required onChange={(event) => setTarget(event.target.value)}>
          <option value="">{t.automation.chooseLoad}</option>
          {loads.map((entity) => (
            <option key={`${entity.integrationId}|${entity.id}`} value={`${entity.integrationId}|${entity.id}`}>
              {entity.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        <span className="mb-1 block font-medium">{t.automation.name}</span>
        <input
          className="field"
          value={name}
          maxLength={100}
          placeholder={t.automation.namePlaceholder}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-sm font-medium">{t.automation.kindLabel}</legend>
        <div className="flex flex-col gap-1 text-sm">
          {(['cheapest_hours', 'charge', 'price_limit'] as const).map((value) => (
            <label key={value} className="flex items-center gap-2">
              <input
                type="radio"
                className="accent-[rgb(var(--accent))]"
                checked={kind === value}
                onChange={() => setKind(value)}
              />
              {t.automation.kind[value]}
            </label>
          ))}
        </div>
      </fieldset>
      {kind === 'cheapest_hours' && (
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.hoursPerDay}</span>
          <input
            className="field tabular-nums"
            inputMode="decimal"
            value={hours}
            required
            onChange={(event) => setHours(event.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">{t.automation.quarterHours}</span>
        </label>
      )}
      {kind === 'charge' && (
        <>
          <label className="text-sm">
            <span className="mb-1 block font-medium">{t.automation.targetKwh}</span>
            <input
              className="field tabular-nums"
              inputMode="decimal"
              value={targetKwh}
              required
              onChange={(event) => setTargetKwh(event.target.value)}
            />
          </label>
          <label className="text-sm">
            <span className="mb-1 block font-medium">{t.automation.powerKw}</span>
            <input
              className="field tabular-nums"
              inputMode="decimal"
              value={powerKw}
              required
              onChange={(event) => setPowerKw(event.target.value)}
            />
          </label>
        </>
      )}
      {kind === 'price_limit' && (
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.limit(t.electricity.unit)}</span>
          <input
            className="field tabular-nums"
            inputMode="decimal"
            value={limit}
            required
            onChange={(event) => setLimit(event.target.value)}
          />
          <span className="mt-1 block text-xs text-muted">{t.automation.finalNote}</span>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:max-w-sm">
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.from}</span>
          <input
            type="time"
            className="field tabular-nums"
            value={from}
            required
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block font-medium">{t.automation.to}</span>
          <input type="time" className="field tabular-nums" value={to} required onChange={(event) => setTo(event.target.value)} />
        </label>
        <p className="col-span-2 text-xs text-muted">{t.automation.windowNote}</p>
      </div>
      <div>
        <button type="submit" className="button" disabled={create.isPending || !target}>
          {t.automation.createRule}
        </button>
      </div>
      {create.error && (
        <p role="alert" className="text-sm text-dear sm:col-span-2">
          {errorText(create.error)}
        </p>
      )}
    </form>
  );
}

/** This month's measured savings per rule; missing measurements stay blank rather than estimated. */
export function Savings() {
  const { t, fmt } = useI18n();
  const id = useId();
  const savings = useQuery({ queryKey: autoKeys.savings, queryFn: () => smarthome.savings() });
  const rows = savings.data?.rules ?? [];
  if (rows.length === 0) return null;
  const dash = '–';
  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="border-b border-rule pb-2 font-serif text-2xl font-semibold">
        {t.automation.savings}
      </h2>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-rule text-left text-muted">
              <th scope="col" className="py-1 pr-3 font-medium">
                {t.automation.rule}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">
                {t.automation.kwh}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">
                {t.automation.paid}
              </th>
              <th scope="col" className="py-1 pr-3 text-right font-medium">
                {t.automation.randomTimes}
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {t.automation.saved}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {rows.map((row) => (
              <tr key={row.ruleId}>
                <th scope="row" className="py-1.5 pr-3 text-left font-normal">
                  {row.name}
                  {row.measurement === 'unavailable' && (
                    <span className="block text-xs text-muted">{t.automation.notMeasured}</span>
                  )}
                </th>
                <td className="py-1.5 pr-3 text-right">{row.measuredKwh === null ? dash : fmt.number(row.measuredKwh, 1)}</td>
                <td className="py-1.5 pr-3 text-right">
                  {row.actualCostEur === null ? dash : euros(fmt.number, row.actualCostEur)}
                </td>
                <td className="py-1.5 pr-3 text-right">
                  {row.uniformCostEur === null ? dash : euros(fmt.number, row.uniformCostEur)}
                </td>
                <td className="py-1.5 text-right font-medium">
                  {row.savingsEur === null ? dash : euros(fmt.number, row.savingsEur)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
