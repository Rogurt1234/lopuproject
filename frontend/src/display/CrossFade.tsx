import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { play } from '../motion/animate';

type Layer = { key: string; node: ReactNode };

/**
 * Swaps its content with a cross-fade: the new layer fades in over the old one, which is removed when the fade ends.
 * Opacity only (no layout work while it runs); with reduced motion `play` shortens it to a brief fade.
 */
export function CrossFade({ contentKey, children, durationMs = 300, className = '' }: { contentKey: string; children: ReactNode; durationMs?: number; className?: string }) {
  const [layers, setLayers] = useState<Layer[]>([{ key: contentKey, node: children }]);
  const top = layers[layers.length - 1];
  // Same content key: keep the layer and refresh what it shows (no fade).
  if (top && top.key === contentKey && top.node !== children) {
    setLayers((current) => current.map((layer, index) => (index === current.length - 1 ? { key: contentKey, node: children } : layer)));
  } else if (top && top.key !== contentKey) {
    setLayers((current) => [...current.slice(-1), { key: contentKey, node: children }]);
  }

  const refs = useRef(new Map<string, HTMLDivElement>());
  useLayoutEffect(() => {
    if (layers.length < 2) return undefined;
    const incoming = refs.current.get(layers[layers.length - 1]?.key ?? '');
    if (!incoming) return undefined;
    const animation = play(incoming, [{ opacity: 0 }, { opacity: 1 }], { duration: durationMs, easing: 'standard' });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      setLayers((current) => current.slice(-1));
    };
    if (!animation) {
      finish();
      return undefined;
    }
    animation.addEventListener('finish', finish);
    animation.addEventListener('cancel', finish);
    return () => animation.cancel();
  }, [layers, durationMs]);

  return (
    <div className={`relative ${className}`}>
      {layers.map((layer, index) => (
        <div
          key={layer.key}
          ref={(element) => {
            if (element) refs.current.set(layer.key, element);
            else refs.current.delete(layer.key);
          }}
          className={index === layers.length - 1 ? 'relative h-full' : 'absolute inset-0'}
          aria-hidden={index === layers.length - 1 ? undefined : true}
        >
          {layer.node}
        </div>
      ))}
    </div>
  );
}
