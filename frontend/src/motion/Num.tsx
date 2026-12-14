import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { useI18n } from "../i18n/I18nProvider";
import { useReducedMotion } from "../lib/motion";
import { duration, easing } from "./tokens";

type Props = {
  value: number;
  /** Fraction digits shown (fixed). */
  decimals?: number;
  /** Show + for positive values (changes). */
  signed?: boolean;
  prefix?: string;
  suffix?: string;
  className?: string;
};

const locale = (lang: string) => (lang === "en" ? "en-GB" : "et-EE");
const roll = { duration: duration.base, easing: easing.standard };

/**
 * A changing figure (price, temperature, quote, rate): NumberFlow rolls only the digits that change, transform and
 * opacity only, and screen readers get the whole number once (never digit by digit). Hommik's own reduced-motion
 * choice (or the system's) makes it a plain swap.
 */
export function Num({
  value,
  decimals = 0,
  signed = false,
  prefix,
  suffix,
  className,
}: Props) {
  const { lang } = useI18n();
  const reduced = useReducedMotion();
  return (
    <NumberFlow
      value={value}
      locales={locale(lang)}
      format={{
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
        signDisplay: signed ? "exceptZero" : "auto",
      }}
      prefix={prefix}
      suffix={suffix}
      animated={!reduced}
      transformTiming={roll}
      spinTiming={roll}
      opacityTiming={{ duration: duration.fast, easing: easing.standard }}
      respectMotionPreference={false}
      willChange={false}
      className={className}
    />
  );
}

type TimeProps = {
  hours: number;
  minutes: number;
  seconds?: number;
  period?: string;
  animate?: boolean;
  className?: string;
};

/** The clock rolls as a group and exposes a single time to assistive technology. */
export function TimeNum({
  hours,
  minutes,
  seconds,
  period,
  animate = true,
  className,
}: TimeProps) {
  const reduced = useReducedMotion();
  const common = {
    animated: animate && !reduced,
    respectMotionPreference: false,
    willChange: false,
    trend: 1 as const,
    format: { minimumIntegerDigits: 2 },
    transformTiming: roll,
    spinTiming: roll,
    opacityTiming: { duration: duration.fast, easing: easing.standard },
  };
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  const time = [
    period ? String(hours) : twoDigits(hours),
    twoDigits(minutes),
    ...(seconds === undefined ? [] : [twoDigits(seconds)]),
  ].join(":");
  return (
    <span className={className}>
      <span aria-hidden="true">
        <NumberFlowGroup>
          <NumberFlow
            value={hours}
            {...common}
            format={{ minimumIntegerDigits: period ? 1 : 2 }}
          />
          <NumberFlow
            value={minutes}
            prefix=":"
            digits={{ 1: { max: 5 } }}
            {...common}
          />
          {seconds !== undefined && (
            <NumberFlow
              value={seconds}
              prefix=":"
              digits={{ 1: { max: 5 } }}
              {...common}
            />
          )}
        </NumberFlowGroup>
        {period && (
          <span className="ml-[0.3em] align-baseline text-[0.25em]">
            {period}
          </span>
        )}
      </span>
      <span className="sr-only">{period ? `${time} ${period}` : time}</span>
    </span>
  );
}
