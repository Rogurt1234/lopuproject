import { getApiV1TransportDepartures } from "@hommik/api-client";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Eye, EyeOff, KeyRound, Monitor } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import { calendarApi } from "../api/calendars";
import { hommik } from "../api/client";
import { api } from "../api/endpoints";
import { v10 } from "../api/v10";
import { useI18n } from "../i18n/I18nProvider";
import {
  WallPreview,
  type DraftPreview,
  type PreviewModule,
} from "../preview/WallPreview";
import { useTheme } from "../lib/theme";

const CANVAS = {
  portrait: { width: 720, height: 1280 },
  landscape: { width: 1280, height: 720 },
} as const;
const BEZEL = 6;
type Layout = keyof typeof CANVAS;

/**
 * /ekraan for an account with no paired display: the wall as it would look today, drawn from the account's own data
 * (city, weather, the electricity price, news, favourite stops, calendar) with the same component the registration
 * preview uses, and the three steps to connect a real display.
 */
export function OwnerPreview() {
  const { t } = useI18n();
  const p = t.display.preview;
  const [shown, setShown] = useState(false);
  const [layout, setLayout] = useState<Layout>("portrait");

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <a
          href="/"
          className="inline-flex min-h-9 items-center gap-1 rounded-sm text-sm text-muted hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {p.back}
        </a>
        <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
          {p.title}
        </h1>
        <p className="mt-2 max-w-prose text-muted">{p.lead}</p>

        <div className="mt-8 grid items-start gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <section
            aria-label={p.label}
            className="min-w-0 rounded-xl border border-rule bg-surface p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                className="button h-9"
                aria-controls="owner-wall-preview"
                aria-expanded={shown}
                onClick={() => setShown((value) => !value)}
              >
                {shown ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
                {shown ? p.hide : p.show}
              </button>
              {shown && (
                <div
                  role="radiogroup"
                  aria-label={p.orientation}
                  className="segmented"
                >
                  {(["portrait", "landscape"] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      role="radio"
                      aria-checked={layout === value}
                      onClick={() => setLayout(value)}
                    >
                      {p[value]}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div id="owner-wall-preview" hidden={!shown} className="pt-4">
              {shown && <Screen layout={layout} />}
            </div>
          </section>

          <section aria-labelledby="connect-heading" className="min-w-0">
            <h2
              id="connect-heading"
              className="font-serif text-xl font-semibold"
            >
              {p.connectTitle}
            </h2>
            <ol className="mt-4 space-y-4">
              {p.steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full border border-rule text-sm tabular-nums text-muted"
                  >
                    {index + 1}
                  </span>
                  <span className="pt-0.5">{step}</span>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="/alusta" className="button">
                <KeyRound aria-hidden="true" className="size-4" />
                {p.enterCode}
              </a>
              <a href="/seaded/seadmed" className="button-quiet h-11">
                <Monitor aria-hidden="true" className="size-4" />
                {p.devices}
              </a>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

/** The wall canvas scaled into the space it has, with the display's black bezel. */
function Screen({ layout }: { layout: Layout }) {
  const { t } = useI18n();
  const { preview, failed } = useOwnPreview(layout);
  const { theme } = useTheme();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    const observer = new ResizeObserver(
      ([entry]) => entry && setWidth(entry.contentRect.width),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const canvas = CANVAS[layout];
  // Portrait is limited by the window's height, landscape by the column's width.
  const maxHeight =
    typeof window === "undefined"
      ? 800
      : Math.max(320, window.innerHeight * 0.75);
  const scale =
    width > 0
      ? Math.min(
          (width - BEZEL * 2) / canvas.width,
          (maxHeight - BEZEL * 2) / canvas.height,
        )
      : 0;
  return (
    <div ref={box} className="w-full">
      {scale > 0 && (
        <div
          className="mx-auto border-black bg-black ring-1 ring-rule"
          style={{
            borderWidth: BEZEL,
            width: canvas.width * scale + BEZEL * 2,
            height: canvas.height * scale + BEZEL * 2,
          }}
        >
          <div
            className="overflow-hidden"
            style={{
              width: canvas.width * scale,
              height: canvas.height * scale,
            }}
          >
            {preview ? (
              <div
                style={{
                  width: canvas.width,
                  height: canvas.height,
                  transform: `scale(${scale})`,
                  transformOrigin: "top left",
                }}
              >
                <WallPreview
                  preview={preview}
                  options={{
                    modules: modulesOf(preview),
                    clockStyle: null,
                    theme,
                    night: false,
                  }}
                />
              </div>
            ) : (
              <div
                role="status"
                className="flex h-full items-center justify-center bg-paper p-4 text-sm text-muted"
              >
                {failed ? t.state.unavailable : t.display.loading}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The scenes this account has something for, in the wall's order; the clock and weather always. */
function modulesOf(preview: DraftPreview): PreviewModule[] {
  const modules: PreviewModule[] = ["clock", "weather"];
  if (preview.news.length > 0) modules.push("news");
  if (preview.electricity) modules.push("electricity");
  if (preview.departures && preview.departures.stops.length > 0)
    modules.push("buses");
  if (preview.agenda.length > 0) modules.push("calendar");
  return modules;
}

/** The preview's data from the account's own reads (each optional: a part that fails is left out, not the page). */
function useOwnPreview(layout: Layout): {
  preview: DraftPreview | null;
  failed: boolean;
} {
  const { lang } = useI18n();
  const prefs = useQuery({
    queryKey: ["preferences"],
    queryFn: api.preferences,
  });
  const cityId = prefs.data?.city.id;
  const weather = useQuery({
    queryKey: ["weather", cityId],
    queryFn: () => api.weather(cityId ?? ""),
    enabled: Boolean(cityId),
  });
  const electricity = useQuery({
    queryKey: ["electricity", "today"],
    queryFn: () => api.electricity("today"),
  });
  const news = useQuery({
    queryKey: ["news", "wall-preview", lang],
    queryFn: ({ signal }) => api.news({ limit: 5 }, signal),
  });
  const stops = useQuery({ queryKey: ["my-stops"], queryFn: v10.myStops });
  const ids = (stops.data?.stops ?? []).map((stop) => stop.id);
  const departures = useQuery({
    queryKey: ["departures-board", ids],
    queryFn: () =>
      getApiV1TransportDepartures(hommik, {
        params: { query: { stopIds: ids.join(",") } },
      }),
    enabled: ids.length > 0,
    refetchInterval: 60_000,
  });
  const agenda = useQuery({
    queryKey: ["calendar-agenda", 1],
    queryFn: () => calendarApi.agenda(1),
    retry: false,
  });

  const city = prefs.data?.city;
  if (!city) return { preview: null, failed: prefs.isError };
  if (weather.isPending || electricity.isPending || news.isPending)
    return { preview: null, failed: false };
  const board =
    departures.data && "stops" in departures.data ? departures.data : null;
  const preview = {
    layout,
    revision: 0,
    city: { id: city.id, name: city.name, lat: city.lat, lon: city.lon },
    theme: "system",
    weather: weather.data
      ? {
          current: weather.data.current,
          hourly: weather.data.hourly,
          daily: weather.data.daily,
        }
      : null,
    electricity: electricity.data?.current ?? null,
    departures: board as DraftPreview["departures"],
    agenda: (agenda.data?.items ?? []).slice(0, 5) as DraftPreview["agenda"],
    news: (news.data?.items ?? []).slice(0, 5) as DraftPreview["news"],
    updatedAt: new Date().toISOString(),
    stale: false,
  } satisfies DraftPreview;
  return { preview, failed: false };
}
