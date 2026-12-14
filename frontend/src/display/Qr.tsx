import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

/** The quiet zone around the code, in modules (ISO/IEC 18004 asks for four). */
const QUIET = 4;

/** The code as one SVG path in module units, and the tile's width in modules (code plus quiet zone). */
export function qrMatrix(value: string): { path: string; modules: number } {
  const code = qrcode(0, 'M');
  code.addData(value);
  code.make();
  const count = code.getModuleCount();
  let path = '';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) if (code.isDark(row, col)) path += `M${col + QUIET} ${row + QUIET}h1v1h-1z`;
  }
  return { path, modules: count + QUIET * 2 };
}

/**
 * A QR code as one SVG path: dark modules on a light tile with a four-module quiet zone, error correction M. The tile
 * stays light in the dark theme too, so every phone camera reads it. `size` is the whole tile in CSS pixels.
 */
export function Qr({ value, size, label }: { value: string; size: number; label: string }) {
  const { path, modules } = useMemo(() => qrMatrix(value), [value]);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${modules} ${modules}`} width={size} height={size} shapeRendering="crispEdges" className="block">
      <rect width={modules} height={modules} fill="#ffffff" />
      <path d={path} fill="#111111" />
    </svg>
  );
}
