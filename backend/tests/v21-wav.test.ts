import { it, expect } from 'vitest';
import { readFile } from 'node:fs/promises';
import { parseWav, joinWav, speechChunks } from '../src/services/narration/wav.js';
const sample = await readFile(new URL('../tests/mocks/data/audio/v21-example.wav', import.meta.url));
it('parses the genuine float WAV and joins compatible data without arbitrary metadata', () => {
  const parsed = parseWav(sample),
    joined = joinWav([sample, sample]);
  expect(parsed.format).toMatchObject({ tag: 3, rate: 22050, bits: 32, channels: 1 });
  expect(parseWav(joined).duration).toBeCloseTo(parsed.duration * 2, 8);
  expect(parseWav(joined).data.length).toBe(parsed.data.length * 2);
});
it.each([0, 5, 12, 43])('rejects a truncated WAV at %i bytes', (size) =>
  expect(() => parseWav(sample.subarray(0, size))).toThrow('INVALID_WAV'),
);
it.each([4, 20, 22, 24, 28, 32, 34])('rejects corrupt WAV header field at %i', (offset) => {
  const bytes = Buffer.from(sample);
  bytes.writeUInt32LE(0xffffffff, offset);
  expect(() => parseWav(bytes)).toThrow('INVALID_WAV');
});
it('rejects incompatible format joining and empty audio', () => {
  const changed = Buffer.from(sample);
  changed.writeUInt32LE(44100, 24);
  changed.writeUInt32LE(176400, 28);
  expect(() => joinWav([sample, changed])).toThrow('INCOMPATIBLE_WAV');
  expect(() => joinWav([])).toThrow();
});
it('preserves complete sentences and never silently truncates a long script', () => {
  const first = 'A'.repeat(700) + '.',
    second = 'B'.repeat(700) + '.';
  expect(speechChunks(first + ' ' + second)).toEqual([first, second]);
  expect(() => speechChunks('x'.repeat(1001))).toThrow('TEXT_TOO_LONG');
  expect(() => speechChunks((first + ' ').repeat(12))).toThrow('TEXT_TOO_LONG');
});
