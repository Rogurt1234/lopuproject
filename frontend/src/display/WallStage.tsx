import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { DeviceEventType } from '../api/deviceTypes';
import { useI18n } from '../i18n/I18nProvider';
import type { SwitchStyle } from '../stage/choreography';
import type { StageItem } from '../stage/playlist';
import { SceneStage, type StageControls } from '../stage/SceneStage';
import { storyImage } from '../stage/images';
import { SceneView, type KnownScene, type SceneContext, type SceneImage } from './scenes';

/** A feed scene on the wall's stage: its time (`dwellMs`), layout group and prepared images. */
export type WallScene = StageItem & { scene: KnownScene; images: SceneImage[] | null };

/** A press that moves this far sideways is a swipe; less is a tap. */
const SWIPE_PX = 60;

type Props = {
  scenes: WallScene[];
  style: SwitchStyle;
  photoZoom: boolean;
  idleReturnSec: number;
  ctx: SceneContext;
  /** Each scene that comes on screen (engagement and "now showing"). */
  onShown: (scene: WallScene) => void;
  onEvent: (type: DeviceEventType, scene: WallScene, extra?: { durationMs?: number }) => void;
};

/**
 * The wall's scenes on the shared stage. Nothing needs touch: a tap holds the scene for the idle time (a line says
 * when it goes on, a second tap goes on at once), a swipe goes to the next or previous scene. The arrow keys, space
 * and Escape do the same for a keyboard.
 */
export function WallStage({ scenes, style, photoZoom, idleReturnSec, ctx, onShown, onEvent }: Props) {
  const { t } = useI18n();
  const controls = useRef<StageControls | null>(null);
  const [heldSince, setHeldSince] = useState<number | null>(null);
  const [left, setLeft] = useState(idleReturnSec);
  const [position, setPosition] = useState({ index: 0, count: scenes.length });
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const current = useRef<{ scene: WallScene; since: number } | null>(null);

  useEffect(() => {
    if (heldSince === null) return undefined;
    setLeft(idleReturnSec);
    const second = setInterval(() => setLeft(Math.max(0, idleReturnSec - Math.floor((performance.now() - heldSince) / 1000))), 1000);
    const resume = setTimeout(() => setHeldSince(null), idleReturnSec * 1000);
    return () => {
      clearInterval(second);
      clearTimeout(resume);
    };
  }, [heldSince, idleReturnSec]);

  const step = (direction: 1 | -1) => {
    const shown = current.current;
    if (shown) onEvent('swipe-away', shown.scene, { durationMs: Math.round(performance.now() - shown.since) });
    // A swipe ends a hold: the countdown must not tick while the scenes change.
    setHeldSince(null);
    controls.current?.step(direction);
  };
  const toggleHold = () => {
    if (current.current) onEvent('tap', current.current.scene);
    setHeldSince((since) => (since === null ? performance.now() : null));
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    press.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const start = press.current;
    press.current = null;
    if (!start || start.id !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < SWIPE_PX / 4 && Math.abs(dy) < SWIPE_PX / 4) toggleHold();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') step(1);
    else if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      toggleHold();
    } else if (event.key === 'Escape') setHeldSince(null);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <SceneStage
        items={scenes}
        style={style}
        photoZoom={photoZoom}
        held={heldSince !== null}
        label={t.display.scenesLabel}
        controls={controls}
        className="flex-1"
        regionProps={{
          tabIndex: 0,
          'aria-roledescription': t.display.carousel,
          className: 'touch-none select-none outline-offset-[-2px]',
          onPointerDown,
          onPointerUp,
          onPointerCancel: () => {
            press.current = null;
          },
          onKeyDown,
        }}
        imagesOf={(item) => {
          const src = item.scene.type === 'news' ? storyImage(item.images, item.scene.data.imageUrl) : null;
          return src ? [src.url] : [];
        }}
        onShown={(item, index, count) => {
          current.current = { scene: item, since: performance.now() };
          setPosition({ index, count });
          onShown(item);
        }}
        render={(item) => (
          <div className="h-full px-10 py-8">
            <SceneView scene={item.scene} images={item.images} ctx={ctx} />
          </div>
        )}
        progress={{
          className: 'flex items-center gap-4 px-10 pb-2 pt-3 text-base text-muted',
          // With reduced motion the line does not fill; the counter still says where the scenes are.
          still: style === 'reduced',
          aside: <span className="tabular-nums">{t.display.sceneOf(position.index + 1, Math.max(position.count, 1))}</span>,
        }}
      />
      {heldSince !== null && (
        <p role="status" className="absolute left-1/2 top-3 z-20 -translate-x-1/2 bg-ink px-3 py-1 text-base text-paper">
          {t.display.pausedFor(left)}
        </p>
      )}
    </div>
  );
}
