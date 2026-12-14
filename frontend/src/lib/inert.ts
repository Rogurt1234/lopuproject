/**
 * React 18 has no `inert` prop: this ref makes a decorative duplicate (a marquee's second copy)
 * unfocusable and invisible to assistive tech, in addition to aria-hidden.
 */
export function inertRef(element: HTMLElement | null): void {
  if (element) element.inert = true;
}
