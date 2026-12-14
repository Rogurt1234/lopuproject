import { useEffect, useState } from 'react';
import type { DeviceFeed } from '../api/types';
import { scheduler } from '../motion/scheduler';
import { useI18n } from '../i18n/I18nProvider';
import { TimeNum } from '../motion/Num';
import { duration as motionDuration } from '../motion/tokens';
import { useMinute, useSecond } from './ticker';

export type ClockContext = NonNullable<DeviceFeed['clock']>;
export type ClockSettings = ClockContext['settings'];

const DEFAULTS: ClockSettings = {
  style: 'splitflap',
  showSeconds: false,
  showWeekNumber: true,
  showDate: true,
  hourFormat: '24h',
  secondaryTimezones: [],
  nightClockOnly: false,
};

type Variant = 'wall' | 'night' | 'header';
type Props = {
  variant: Variant;
  settings?: ClockSettings | null;
  /** The feed's clock line: date, ISO week, name days, the next calendar event. */
  context?: ClockContext | null;
  /** On a Pi, false until the agent has checked its time service: the digits stay hidden until then. */
  synced?: boolean;
  landscape?: boolean;
  /** The wall can place the context line itself (beside the weather and price); then the clock shows only the time. */
  withContext?: boolean;
};

const SIZES: Record<Variant, { portrait: string; landscape: string }> = {
  // Portrait 720×1280: digits about 120 px tall (readable from 3 m); landscape fits the 420 px band.
  wall: { portrait: 'text-[168px]', landscape: 'text-[96px]' },
  night: { portrait: 'text-[200px]', landscape: 'text-[180px]' },
  header: { portrait: 'text-sm', landscape: 'text-sm' },
};

/**
 * The clock for the wall's top band, night mode and the website header. Rolling digits, plain digital or a
 * minimal analog face (a second hand only when seconds are on); 24-hour, tabular numerals, server time. It updates
 * exactly at each minute (each second only with seconds on) and only this component re-renders. A new minute rolls
 * through the wall's single scheduler, so it never moves together with a scene switch or the corner QR swap.
 */
export function Clock({ variant, settings, context, synced = true, landscape = false, withContext = true }: Props) {
  const { t, lang } = useI18n();
  const options = settings ?? DEFAULTS;
  const zone = context?.timezone ?? 'Europe/Tallinn';
  const seconds = options.showSeconds && variant !== 'header';
  const stamp = useSecond(seconds);
  const twelve = options.hourFormat === '12h' && lang === 'en';
  const minuteText = formatTime(stamp, zone, twelve, false);
  const shownMinute = useScheduledMinute(minuteText, variant === 'header');
  const size = SIZES[variant][landscape ? 'landscape' : 'portrait'];

  if (!synced) {
    return (
      <div className={variant === 'header' ? 'inline' : 'space-y-2'}>
        <p role="status" className={`${variant === 'header' ? 'text-sm' : 'text-3xl'} text-muted`}>
          {t.clock.syncing}
        </p>
        {variant === 'wall' && withContext && context && <ContextLine context={context} settings={options} />}
      </div>
    );
  }

  const fullText = seconds ? formatTime(stamp, zone, twelve, true) : shownMinute;
  const [digits, period] = fullText.split(/\s+/);
  const [hours = 0, minutes = 0, second] = (digits ?? '').split(':').map(Number);
  const numberSize = seconds ? 'font-normal text-[0.65em]' : '';
  const face =
    options.style === 'analog' && variant !== 'header' ? (
      <Analog stamp={stamp} zone={zone} seconds={seconds} size={variant === 'night' ? 360 : landscape ? 180 : 220} label={fullText} />
    ) : (
      <span className={`${size} whitespace-nowrap leading-none tabular-nums`}>
        <TimeNum hours={hours} minutes={minutes} seconds={second} period={period} animate={options.style !== 'digital'} className={numberSize} />
      </span>
    );

  if (variant === 'header') return <time dateTime={new Date(stamp).toISOString()}>{face}</time>;
  return (
    <div className={variant === 'night' ? 'flex flex-col items-center gap-4' : 'space-y-3'}>
      <time dateTime={new Date(stamp).toISOString()} className="block">
        {face}
      </time>
      {variant === 'wall' && withContext && context && <ContextLine context={context} settings={options} />}
      {variant === 'wall' && options.secondaryTimezones.length > 0 && <SecondaryZones zones={options.secondaryTimezones} stamp={stamp} twelve={twelve} />}
    </div>
  );
}

/**
 * The displayed minute changes as one scheduled move: after a running scene switch or QR swap, then it holds the slot
 * for the animation. The header has nothing to wait for.
 */
function useScheduledMinute(value: string, immediate: boolean): string {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (immediate || value === shown) {
      if (value !== shown) setShown(value);
      return undefined;
    }
    let cancelled = false;
    void scheduler.run(
      'minute',
      () =>
        new Promise<void>((done) => {
          if (!cancelled) setShown(value);
          setTimeout(done, motionDuration.base);
        }),
    );
    return () => {
      cancelled = true;
    };
  }, [value, shown, immediate]);
  return shown;
}

function formatTime(stamp: number, zone: string, twelve: boolean, withSeconds: boolean): string {
  return new Intl.DateTimeFormat(twelve ? 'en-US' : 'et-EE', {
    timeZone: zone,
    hour: twelve ? 'numeric' : '2-digit',
    minute: '2-digit',
    second: withSeconds ? '2-digit' : undefined,
    hourCycle: twelve ? 'h12' : 'h23',
  }).format(new Date(stamp));
}

/** "teisipäev, 8. detsember · nädal 50 · Nimepäev: …" and the next event: "Hambaarst 14:30 · 2 h 10 min pärast". */
export function ContextLine({ context, settings }: { context: ClockContext; settings: ClockSettings | null }) {
  const { t, lang } = useI18n();
  const now = useMinute();
  const options = settings ?? DEFAULTS;
  const parts: string[] = [];
  if (options.showDate) {
    parts.push(new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'et-EE', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${context.date}T12:00:00Z`)));
  }
  if (options.showWeekNumber) parts.push(t.clock.week(context.isoWeek));
  if (context.namedays.length > 0) parts.push(t.header.nameday(context.namedays.join(', ')));
  const event = context.nextCalendarEvent;
  let next: string | null = null;
  if (event) {
    const from = Date.parse(event.from);
    const to = Date.parse(event.to);
    const time = formatTime(from, context.timezone, false, false);
    if (now >= from && now < to) next = `${event.title} · ${t.clock.lasts(duration(to - now, t))}`;
    else if (now < from) next = `${event.title} ${time} · ${t.clock.startsIn(duration(from - now, t))}`;
  }
  return (
    <div className="min-w-0 space-y-1">
      {parts.length > 0 && <p className="line-clamp-2 text-[24px] leading-snug">{parts.join(' · ')}</p>}
      {next && <p className={`truncate text-[22px] leading-snug ${context.nextCalendarEvent?.status === 'ongoing' ? 'text-ink' : 'text-muted'}`}>{next}</p>}
    </div>
  );
}

function duration(ms: number, t: ReturnType<typeof useI18n>['t']): string {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? t.clock.hoursMinutes(hours, minutes % 60) : t.clock.minutes(minutes);
}

function SecondaryZones({ zones, stamp, twelve }: { zones: string[]; stamp: number; twelve: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-6 text-[22px] text-muted">
      {zones.map((zone) => (
        <li key={zone}>
          {(zone.split('/').pop() ?? zone).replace(/_/g, ' ')} <span className="tabular-nums text-ink">{formatTime(stamp, zone, twelve, false)}</span>
        </li>
      ))}
    </ul>
  );
}

/** A minimal face: twelve marks, hour and minute hands, a thin second hand only when seconds are on. */
function Analog({ stamp, zone, seconds, size, label }: { stamp: number; zone: string; seconds: boolean; size: number; label: string }) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(stamp));
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  const minute = value('minute');
  const second = value('second');
  const hourAngle = ((value('hour') % 12) + minute / 60) * 30;
  const minuteAngle = minute * 6;
  return (
    <svg role="img" aria-label={label} viewBox="-100 -100 200 200" width={size} height={size}>
      <circle r="96" fill="none" stroke="currentColor" strokeWidth="2" />
      {Array.from({ length: 12 }, (_, index) => (
        <line key={index} x1="0" y1={index % 3 === 0 ? -94 : -90} x2="0" y2="-80" stroke="currentColor" strokeWidth={index % 3 === 0 ? 4 : 2} transform={`rotate(${index * 30})`} />
      ))}
      <line x1="0" y1="8" x2="0" y2="-50" stroke="currentColor" strokeWidth="7" strokeLinecap="round" transform={`rotate(${hourAngle})`} />
      <line x1="0" y1="10" x2="0" y2="-74" stroke="currentColor" strokeWidth="4" strokeLinecap="round" transform={`rotate(${minuteAngle})`} />
      {seconds && <line x1="0" y1="14" x2="0" y2="-82" stroke="rgb(var(--accent))" strokeWidth="1.5" transform={`rotate(${second * 6})`} />}
      <circle r="4" fill="currentColor" />
    </svg>
  );
}
