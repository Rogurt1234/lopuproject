import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { defaultLoan, loanSettingsSchema } from '../api/finalisation-types.js';
export async function getLoan(userId: string) {
  const row = await db.loanSettings.findUnique({ where: { userId } });
  return loanSettingsSchema.parse(row?.value ?? defaultLoan);
}
export async function updateLoan(userId: string, patch: unknown) {
  const input = loanSettingsSchema.partial().parse(patch);
  return databaseWrite(() =>
    db.$transaction(async (tx) => {
      const row = await tx.loanSettings.findUnique({ where: { userId } });
      const loan = loanSettingsSchema.parse({
        ...defaultLoan,
        ...(row?.value as object | undefined),
        ...input,
      });
      await tx.loanSettings.upsert({
        where: { userId },
        create: { userId, value: loan as Prisma.InputJsonValue },
        update: { value: loan as Prisma.InputJsonValue },
      });
      return loan;
    }),
  );
}
