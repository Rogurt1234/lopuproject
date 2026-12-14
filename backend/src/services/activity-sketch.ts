import { createHmac } from 'node:crypto';
import { DateTime } from 'luxon';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { config } from '../config.js';
import { logger } from '../logger.js';

export const sketchSize = 1024;
export function addToSketch(registers: Uint8Array, digest: Uint8Array) {
  if (registers.length !== sketchSize || digest.length < 10)
    throw new Error('Invalid activity sketch');
  const index = ((digest[0]! << 8) | digest[1]!) & (sketchSize - 1);
  let rank = 1;
  for (let i = 2; i < 10; i++) {
    const byte = digest[i]!;
    if (byte === 0) {
      rank += 8;
      continue;
    }
    rank += Math.clz32(byte) - 24;
    break;
  }
  registers[index] = Math.max(registers[index]!, rank);
}
export function mergeSketches(sketches: Uint8Array[]) {
  const merged = new Uint8Array(sketchSize);
  for (const sketch of sketches) {
    if (sketch.length !== sketchSize) throw new Error('Invalid stored activity sketch');
    for (let i = 0; i < sketchSize; i++) merged[i] = Math.max(merged[i]!, sketch[i]!);
  }
  return merged;
}
export function estimateSketch(registers: Uint8Array) {
  const zeros = registers.reduce((sum, rank) => sum + Number(rank === 0), 0);
  const estimate =
    ((0.7213 / (1 + 1.079 / sketchSize)) * sketchSize ** 2) /
    registers.reduce((sum, rank) => sum + 2 ** -rank, 0);
  return Math.round(
    estimate <= 2.5 * sketchSize && zeros ? sketchSize * Math.log(sketchSize / zeros) : estimate,
  );
}
const pending = new Map<string, { day: string; signupWeek: string; registers: Uint8Array }>();
let flush: Promise<void> | undefined, timer: ReturnType<typeof setTimeout> | undefined;
export function recordActiveUser(userId: string, createdAt: Date, now = new Date()) {
  const day = now.toISOString().slice(0, 10),
    signupWeek = DateTime.fromJSDate(createdAt, { zone: 'utc' }).startOf('week').toISODate()!;
  const key = day + ':' + signupWeek;
  const row = pending.get(key) ?? { day, signupWeek, registers: new Uint8Array(sketchSize) };
  addToSketch(
    row.registers,
    createHmac('sha256', config.SESSION_SECRET)
      .update('aggregate-activity:' + userId)
      .digest(),
  );
  pending.set(key, row);
  if (!timer) {
    timer = setTimeout(() => {
      timer = undefined;
      void flushActivity().catch((err: unknown) =>
        logger.error({ err }, 'Activity aggregates could not be flushed'),
      );
    }, 1000);
    timer.unref();
  }
}
export async function flushActivity(): Promise<void> {
  if (flush) {
    await flush;
    if (pending.size) return flushActivity();
    return;
  }
  const batch = [...pending.values()];
  pending.clear();
  if (!batch.length) return;
  flush = databaseWrite(() =>
    db.$transaction(async (tx) => {
      for (const row of batch) {
        const where = { day_signupWeek: { day: row.day, signupWeek: row.signupWeek } };
        // The upsert also locks an existing cohort row before merging across workers.
        const previous = await tx.dailyActivitySketch.upsert({
          where,
          create: {
            day: row.day,
            signupWeek: row.signupWeek,
            registers: new Uint8Array(row.registers),
          },
          update: { day: row.day },
        });
        await tx.dailyActivitySketch.update({
          where,
          data: { registers: mergeSketches([previous.registers, row.registers]) },
        });
      }
    }),
  )
    .then(() => undefined)
    .catch((error: unknown) => {
      for (const row of batch) {
        const key = row.day + ':' + row.signupWeek,
          current = pending.get(key);
        if (current) current.registers = mergeSketches([current.registers, row.registers]);
        else pending.set(key, row);
      }
      throw error;
    });
  try {
    await flush;
  } finally {
    flush = undefined;
  }
}
