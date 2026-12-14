import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  TickMarkType,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Candle, PriceTick } from '../api/types';
import { useI18n } from '../i18n/I18nProvider';
import { TIME_ZONE } from '../i18n/format';
import { useChartTheme, toSeconds } from './chartTheme';
import { formatPrice, priceDigits } from './LivePrice';

export type ChartKind = 'candles' | 'line';

type Props = {
  symbol: string;
  candles: Candle[];
  intraday: boolean;
  kind: ChartKind;
  tick?: PriceTick;
};

type Bar = { time: UTCTimestamp; open: number; high: number; low: number; close: number; volume: number | null };

const toBars = (candles: Candle[]): Bar[] =>
  candles.map((candle) => ({ ...candle, time: toSeconds(candle.time) as UTCTimestamp }));

function timeOf(time: Time): Date {
  return new Date((typeof time === 'number' ? time : 0) * 1000);
}

export function StockChart({ symbol, candles, intraday, kind, tick }: Props) {
  const { t, fmt, lang } = useI18n();
  const theme = useChartTheme();
  const host = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const priceRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const volumeRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const bars = useMemo(() => toBars(candles), [candles]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [announce, setAnnounce] = useState(false);
  const locale = t.locale;

  const formats = useMemo(() => {
    const zone = { timeZone: TIME_ZONE };
    return {
      full: new Intl.DateTimeFormat(locale, intraday ? { ...zone, dateStyle: 'medium', timeStyle: 'short' } : { ...zone, dateStyle: 'medium' }),
      time: new Intl.DateTimeFormat(locale, { ...zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }),
      day: new Intl.DateTimeFormat(locale, { ...zone, day: 'numeric', month: 'short' }),
      month: new Intl.DateTimeFormat(locale, { ...zone, month: 'short' }),
      year: new Intl.DateTimeFormat(locale, { ...zone, year: 'numeric' }),
    };
  }, [locale, intraday]);

  // Create the chart once per series kind; data and colours are applied below.
  useEffect(() => {
    const element = host.current;
    if (!element) return undefined;
    const chart = createChart(element, {
      autoSize: true,
      crosshair: { mode: CrosshairMode.Magnet },
      handleScroll: { mouseWheel: false, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false },
      handleScale: { mouseWheel: true, pinch: true, axisPressedMouseMove: true },
      rightPriceScale: { scaleMargins: { top: 0.08, bottom: 0.26 } },
    });
    const price =
      kind === 'candles'
        ? chart.addSeries(CandlestickSeries, { borderVisible: false, priceLineVisible: false })
        : chart.addSeries(LineSeries, { lineWidth: 2, priceLineVisible: false });
    const volume = chart.addSeries(HistogramSeries, {
      priceScaleId: 'volume',
      priceFormat: { type: 'volume' },
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    chart.subscribeCrosshairMove((param) => {
      const index = param.logical;
      setCursor(param.time === undefined || index === undefined ? null : Math.round(index));
      setAnnounce(false);
    });
    chartRef.current = chart;
    priceRef.current = price;
    volumeRef.current = volume;
    return () => {
      chart.remove();
      chartRef.current = null;
      priceRef.current = null;
      volumeRef.current = null;
    };
  }, [kind]);

  // Colours and locale.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.applyOptions({
      layout: {
        background: { type: ColorType.Solid, color: theme.paper },
        textColor: theme.muted,
        fontFamily: '"IBM Plex Sans", system-ui, sans-serif',
        fontSize: 11,
      },
      grid: { vertLines: { visible: false }, horzLines: { color: theme.rule } },
      rightPriceScale: { borderColor: theme.rule },
      timeScale: {
        borderColor: theme.rule,
        timeVisible: intraday,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, type: TickMarkType) => {
          const date = timeOf(time);
          if (type === TickMarkType.Year) return formats.year.format(date);
          if (type === TickMarkType.Month) return formats.month.format(date);
          if (type === TickMarkType.DayOfMonth) return formats.day.format(date);
          return formats.time.format(date);
        },
      },
      crosshair: {
        vertLine: { color: theme.muted, labelBackgroundColor: theme.ink },
        horzLine: { color: theme.muted, labelBackgroundColor: theme.ink },
      },
      localization: {
        locale,
        timeFormatter: (time: Time) => formats.full.format(timeOf(time)),
        priceFormatter: (value: number) => formatPrice(fmt, value),
      },
    });
    priceRef.current?.applyOptions(
      kind === 'candles'
        ? { upColor: theme.up, downColor: theme.down, wickUpColor: theme.up, wickDownColor: theme.down }
        : { color: theme.ink },
    );
    volumeRef.current?.applyOptions({ color: theme.rule });
  }, [theme, formats, intraday, kind, locale, fmt]);

  // Data.
  useEffect(() => {
    const price = priceRef.current;
    const volume = volumeRef.current;
    if (!price || !volume) return;
    if (kind === 'candles') price.setData(bars);
    else price.setData(bars.map((bar) => ({ time: bar.time, value: bar.close })));
    volume.setData(
      bars.flatMap((bar) =>
        bar.volume === null
          ? []
          : [{ time: bar.time, value: bar.volume, color: bar.close >= bar.open ? withAlpha(theme.up) : withAlpha(theme.down) }],
      ),
    );
    chartRef.current?.timeScale().fitContent();
    setCursor(null);
  }, [bars, kind, theme]);

  // Live ticks extend the newest bar (only on intraday ranges, where that bar is the current session).
  useEffect(() => {
    const last = bars[bars.length - 1];
    const price = priceRef.current;
    if (!tick || !last || !price || !intraday) return;
    if (toSeconds(tick.time) < last.time) return;
    if (kind === 'candles') {
      price.update({ time: last.time, open: last.open, high: Math.max(last.high, tick.price), low: Math.min(last.low, tick.price), close: tick.price });
    } else {
      price.update({ time: last.time, value: tick.price });
    }
  }, [tick, bars, intraday, kind]);

  const moveCursor = (index: number) => {
    const bar = bars[index];
    const chart = chartRef.current;
    const price = priceRef.current;
    if (!bar || !chart || !price) return;
    chart.setCrosshairPosition(bar.close, bar.time, price);
    setCursor(index);
    setAnnounce(true);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (bars.length === 0) return;
    const current = cursor ?? bars.length - 1;
    const step = event.shiftKey ? 10 : 1;
    const target =
      event.key === 'ArrowLeft'
        ? Math.max(0, current - step)
        : event.key === 'ArrowRight'
          ? Math.min(bars.length - 1, current + step)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? bars.length - 1
              : null;
    if (event.key === 'Escape') {
      chartRef.current?.clearCrosshairPosition();
      setCursor(null);
      return;
    }
    if (target === null) return;
    event.preventDefault();
    moveCursor(target);
  };

  const shown = bars[cursor ?? bars.length - 1];
  const [min, max] = shown ? priceDigits(shown.close) : [2, 2];
  const value = (number: number) => fmt.number(number, min, max);

  return (
    <div className="min-w-0">
      <dl
        className="flex flex-wrap gap-x-4 gap-y-1 border-b border-rule pb-2 text-xs"
        aria-live={announce ? 'polite' : 'off'}
        aria-atomic="true"
        lang={lang}
      >
        {shown && (
          <>
            <div className="w-full text-muted sm:w-auto">
              <dt className="sr-only">{t.electricity.colTime}</dt>
              <dd>{formats.full.format(timeOf(shown.time))}</dd>
            </div>
            {[
              [t.stocks.open, value(shown.open)],
              [t.stocks.high, value(shown.high)],
              [t.stocks.low, value(shown.low)],
              [t.stocks.close, value(shown.close)],
              [t.stocks.volume, shown.volume === null ? '–' : fmt.compact(shown.volume)],
            ].map(([label, text]) => (
              <div key={label} className="flex gap-1">
                <dt className="text-muted">{label}</dt>
                <dd className="font-medium">{text}</dd>
              </div>
            ))}
          </>
        )}
      </dl>
      <div
        ref={host}
        tabIndex={0}
        role="group"
        aria-label={t.stocks.chartLabel(symbol)}
        onKeyDown={onKeyDown}
        onBlur={() => setAnnounce(false)}
        className="mt-2 h-[300px] w-full sm:h-[380px]"
      />
    </div>
  );
}

function withAlpha(rgb: string): string {
  return rgb.replace('rgb(', 'rgba(').replace(')', ', 0.35)');
}
