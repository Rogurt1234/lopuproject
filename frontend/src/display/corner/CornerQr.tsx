import { getApiV1DevicesByIdRemoteQr, type GetApiV1DevicesByIdRemoteQrResponse } from '@hommik/api-client';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { hommik } from '../../api/client';
import { useI18n } from '../../i18n/I18nProvider';
import { play } from '../../motion/animate';
import { Qr, qrMatrix } from '../Qr';
import { scheduler } from '../../motion/scheduler';
import { cornerQrSize, type ScreenSize } from './size';

type Code = GetApiV1DevicesByIdRemoteQrResponse;

/** The next code is fetched in the last two minutes of a window (the backend serves it only then). */
const PREFETCH_BEFORE_MS = 110_000;
const RETRY_MS = 30_000;
/** Without a scene boundary (one scene, paused), the swap still happens this long after the rotation time. */
const SWAP_FALLBACK_MS = 45_000;
const SWAP_MS = 300;

const fetchCode = (deviceId: string, next: boolean) =>
  getApiV1DevicesByIdRemoteQr(hommik, { params: { path: { id: deviceId }, query: next ? { next: '1' } : {} } });

/**
 * The only QR code on the wall after setup: bottom right, inside the burn-in shift, in a slot the scenes keep free.
 * It opens the phone remote (`/r/<token>`). Codes rotate every 30 minutes: the next one is fetched early and swapped
 * in at the next scene boundary through the one scheduler, with a 300 ms cross-fade. An expired code is never shown:
 * if no new one arrives, the old one stays until its own expiry, then "Ühendus puudub" takes its place.
 */
export function CornerQr({ deviceId, screen, devicePerCanvas, attention }: { deviceId: string | null; screen: ScreenSize | null; devicePerCanvas: number; attention: string | null }) {
  const { t } = useI18n();
  const [shown, setShown] = useState<Code | null>(null);
  const [incoming, setIncoming] = useState<Code | null>(null);
  const [next, setNext] = useState<Code | null>(null);
  const [expired, setExpired] = useState(false);
  const incomingRef = useRef<HTMLDivElement>(null);
  const finishSwap = useRef<(() => void) | null>(null);

  // The current code, retried while there is none (offline, or the backend not answering).
  useEffect(() => {
    if (!deviceId || (shown && !expired)) return undefined;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      fetchCode(deviceId, false)
        .then((code) => {
          if (!alive) return;
          if (Date.parse(code.expiresAt) > Date.now()) {
            setShown(code);
            setExpired(false);
          } else timer = setTimeout(load, RETRY_MS);
        })
        .catch(() => {
          if (alive) timer = setTimeout(load, RETRY_MS);
        });
    };
    load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [deviceId, shown, expired]);

  // The next code, early: from two minutes before the rotation until the old code expires.
  useEffect(() => {
    if (!deviceId || !shown || next) return undefined;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const load = () => {
      if (Date.now() > Date.parse(shown.expiresAt)) return;
      fetchCode(deviceId, true)
        .then((code) => {
          if (!alive) return;
          if (code.url !== shown.url && Date.parse(code.expiresAt) > Date.now()) setNext(code);
          else timer = setTimeout(load, RETRY_MS);
        })
        .catch(() => {
          if (alive) timer = setTimeout(load, RETRY_MS);
        });
    };
    timer = setTimeout(load, Math.max(0, Date.parse(shown.rotateAt) - PREFETCH_BEFORE_MS - Date.now()));
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [deviceId, shown, next]);

  // At the rotation time, the swap waits for the next scene boundary (or the fallback), then runs as one move.
  useEffect(() => {
    if (!shown || !next) return undefined;
    let cancelBoundary: (() => void) | null = null;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    let started = false;
    const swap = () => {
      if (started) return;
      started = true;
      cancelBoundary?.();
      clearTimeout(fallback);
      void scheduler.run(
        'qr',
        () =>
          new Promise<void>((done) => {
            finishSwap.current = done;
            setIncoming(next);
          }),
      );
    };
    const arm = () => {
      cancelBoundary = scheduler.onBoundary(swap);
      fallback = setTimeout(swap, SWAP_FALLBACK_MS);
    };
    const wait = setTimeout(arm, Math.max(0, Date.parse(shown.rotateAt) - Date.now()));
    return () => {
      clearTimeout(wait);
      clearTimeout(fallback);
      cancelBoundary?.();
    };
  }, [shown, next]);

  // The incoming code is in the DOM: fade it in over the old one, then it becomes the shown code.
  useLayoutEffect(() => {
    if (!incoming) return;
    const commit = () => {
      setShown(incoming);
      setIncoming(null);
      setNext(null);
      setExpired(false);
      finishSwap.current?.();
      finishSwap.current = null;
    };
    const element = incomingRef.current;
    const animation = element ? play(element, [{ opacity: 0 }, { opacity: 1 }], { duration: SWAP_MS, easing: 'standard' }) : null;
    if (!animation) {
      commit();
      return;
    }
    animation.addEventListener('finish', commit, { once: true });
    animation.addEventListener('cancel', commit, { once: true });
  }, [incoming]);

  // An old code is never shown past its expiry.
  useEffect(() => {
    if (!shown || expired) return undefined;
    const timer = setTimeout(() => setExpired(true), Math.max(0, Date.parse(shown.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [shown, expired]);

  const matrix = useMemo(() => (shown ? qrMatrix(shown.url) : null), [shown]);
  const incomingMatrix = useMemo(() => (incoming ? qrMatrix(incoming.url) : null), [incoming]);
  // The slot keeps its size before the first code and while offline, so nothing moves when it arrives.
  const { tile, label } = cornerQrSize(screen, devicePerCanvas, matrix?.modules ?? incomingMatrix?.modules ?? 37);

  return (
    <div className="flex flex-col items-end gap-2" data-corner-qr>
      {attention && (
        <p className="max-w-full text-right font-medium leading-snug" style={{ fontSize: label * 1.1 }}>
          {attention}
        </p>
      )}
      <div className="relative" style={{ width: tile, height: tile }}>
        {matrix && shown && !expired ? (
          <Qr value={shown.url} size={tile} label={t.display.corner.qrLabel} />
        ) : deviceId ? (
          <div role="status" className="flex size-full items-center justify-center bg-white p-2 text-center leading-tight text-[#111111]" style={{ fontSize: label }}>
            {t.display.corner.offline}
          </div>
        ) : null}
        {incoming && incomingMatrix && (
          <div ref={incomingRef} className="absolute inset-0">
            <Qr value={incoming.url} size={tile} label={t.display.corner.qrLabel} />
          </div>
        )}
      </div>
      <p className="leading-none text-muted" style={{ fontSize: label }}>
        {t.display.corner.label}
      </p>
    </div>
  );
}
