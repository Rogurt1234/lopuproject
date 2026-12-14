/** The corner code's width on the glass: scannable from 30–40 cm. */
export const QR_TARGET_CM = 2.5;
/** Pixels per centimetre of the reference panel (Raspberry Pi Touch Display 2: 7", 720×1280), used when the diagonal is unknown. */
export const REFERENCE_PX_PER_CM = Math.hypot(720, 1280) / 7 / 2.54;
/** Below this a module gets too small for a camera at arm's length. */
const MIN_MODULE_PX = 3;
/** The label's cap height on the glass: one small line, readable at arm's length. */
const LABEL_CM = 0.16;

export type ScreenSize = { widthPx: number; heightPx: number; diagonalInch: number | null };

/**
 * Sizes the corner QR from the panel's real size: about 2.5 cm wide on the glass (≈ 200 px on a 7" 720×1280 screen).
 * Every module is a whole number of device pixels, so the code stays sharp. `devicePerCanvas` is the canvas zoom
 * times the device pixel ratio. Returns sizes in canvas pixels (the 720×1280 / 1280×720 design units).
 */
export function cornerQrSize(screen: ScreenSize | null, devicePerCanvas: number, modules: number): { tile: number; label: number } {
  const pxPerCm = screen?.diagonalInch ? Math.hypot(screen.widthPx, screen.heightPx) / screen.diagonalInch / 2.54 : REFERENCE_PX_PER_CM;
  const modulePx = Math.max(MIN_MODULE_PX, Math.round((QR_TARGET_CM * pxPerCm) / modules));
  const scale = devicePerCanvas > 0 ? devicePerCanvas : 1;
  return {
    tile: (modulePx * modules) / scale,
    label: Math.max(12, Math.round((LABEL_CM * pxPerCm * 1.4) / scale)),
  };
}
