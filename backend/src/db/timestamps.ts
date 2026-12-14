import { Prisma } from '@prisma/client';

export const utcTimestamp = (value: Date) =>
  Prisma.sql`(${value.toISOString()}::timestamptz AT TIME ZONE 'UTC')`;
