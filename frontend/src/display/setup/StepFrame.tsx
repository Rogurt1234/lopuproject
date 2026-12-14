import type { ReactNode } from 'react';
import type { Orientation } from '../layout';

type Props = {
  orientation: Orientation;
  /** "1/2": numbered steps; null for states that are not a step (connecting, done, reconnecting). */
  step: string | null;
  title: string;
  /** The one thing on this screen: a QR code, a code. */
  visual?: ReactNode;
  /** One or two lines under the visual (portrait) or the title (landscape). */
  children?: ReactNode;
  /** Small print at the bottom edge. */
  footer?: ReactNode;
  /** A problem to fix first, shown under the title. */
  alert?: ReactNode;
};

/**
 * The setup screens' one layout, read from 2–3 m: a step number, a serif title, one visual, at most two lines of
 * instruction and the small print at the bottom edge. Portrait stacks them around the visual; landscape puts the
 * visual on the right. Screens without a visual keep their words in the optical centre.
 */
export function StepFrame({ orientation, step, title, visual, children, footer, alert }: Props) {
  const heading = (
    <div className="space-y-5">
      {step && <p className="font-serif text-[40px] leading-none tabular-nums text-accent">{step}</p>}
      <h2 className="font-serif text-[60px] font-semibold leading-[1.05] tracking-tight [text-wrap:balance]">{title}</h2>
      {alert && <div className="pt-3">{alert}</div>}
    </div>
  );
  const small = footer && (
    <div className={`border-t border-rule pt-5 leading-snug text-muted ${orientation === 'landscape' ? 'text-[22px]' : 'text-center text-[24px]'}`}>{footer}</div>
  );
  if (orientation === 'landscape') {
    return (
      <section className="grid h-full grid-cols-[minmax(0,1fr)_auto] gap-14 px-14 py-12">
        <div className="flex min-w-0 flex-col">
          <div className="flex flex-1 flex-col justify-center">
            {heading}
            {children && <div className="mt-8 space-y-4 text-[30px] leading-snug">{children}</div>}
          </div>
          {small}
        </div>
        {visual && <div className="flex items-center justify-center">{visual}</div>}
      </section>
    );
  }
  if (!visual) {
    return (
      <section className="flex h-full flex-col px-14 pb-12 pt-16">
        <div className="flex flex-1 flex-col justify-center pb-24">
          {heading}
          {children && <div className="mt-8 space-y-4 text-[32px] leading-snug">{children}</div>}
        </div>
        {small}
      </section>
    );
  }
  return (
    <section className="flex h-full flex-col px-14 pb-12 pt-16">
      {heading}
      <div className="flex flex-1 flex-col items-center justify-center gap-10">
        {visual}
        {children && <div className="space-y-4 text-center text-[32px] leading-snug">{children}</div>}
      </div>
      {small}
    </section>
  );
}
