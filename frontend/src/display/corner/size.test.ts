import { describe, expect, it } from 'vitest';
import { cornerQrSize, QR_TARGET_CM } from './size';

/** A 37-module tile: a 29-module version 3 code (the remote URL) plus the quiet zone. */
const MODULES = 37;

describe('corner QR size', () => {
  it('is about 2.5 cm on the 7-inch 720×1280 reference panel (≈ 200 px)', () => {
    const { tile } = cornerQrSize({ widthPx: 720, heightPx: 1280, diagonalInch: 7 }, 1, MODULES);
    expect(tile).toBe(222);
    expect(tile / (Math.hypot(720, 1280) / 7 / 2.54)).toBeCloseTo(QR_TARGET_CM, 0);
  });

  it('keeps the physical size on a denser canvas zoom (1080×1920 at 15.6 inches, zoom 1.5)', () => {
    const { tile } = cornerQrSize({ widthPx: 1080, heightPx: 1920, diagonalInch: 15.6 }, 1.5, MODULES);
    // 4 device pixels per module → 148 device px → 98.7 canvas px; 148 px at 55.6 px/cm is 2.66 cm.
    expect(tile * 1.5).toBe(148);
  });

  it('never drops below three device pixels per module on a large, coarse panel', () => {
    const { tile } = cornerQrSize({ widthPx: 1920, heightPx: 1080, diagonalInch: 55 }, 1.5, MODULES);
    expect(tile * 1.5).toBe(3 * MODULES);
  });

  it('uses the reference density when the diagonal is unknown', () => {
    expect(cornerQrSize({ widthPx: 720, heightPx: 1280, diagonalInch: null }, 1, MODULES).tile).toBe(222);
    expect(cornerQrSize(null, 1, MODULES).tile).toBe(222);
  });
});
