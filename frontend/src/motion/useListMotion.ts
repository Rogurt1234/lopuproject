import { useAutoAnimate } from '@formkit/auto-animate/react';
import { useEffect } from 'react';
import { useReducedMotion } from '../lib/motion';
import { duration, easing } from './tokens';

/**
 * A list whose items are added, removed or reordered by the reader (favourite stops, the watchlist, to-dos,
 * notifications): items fade in and out and slide to their new places (AutoAnimate, 180 ms). With reduced motion,
 * the system's or Hommik's own, the list simply changes. Put the returned ref on the list element itself.
 */
export function useListMotion<T extends HTMLElement>() {
  const reduced = useReducedMotion();
  const [ref, enable] = useAutoAnimate<T>({ duration: duration.fast, easing: easing.standard });
  useEffect(() => enable(!reduced), [enable, reduced]);
  return ref;
}
