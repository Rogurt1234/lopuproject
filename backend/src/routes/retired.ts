import { Router } from 'express';
import { retiredOperations } from '../api/retired-operations.js';
import { AppError } from '../lib/errors.js';
export const retiredRouter = Router({ caseSensitive: true });
for (const path of retiredOperations)
  retiredRouter.get(path, () => {
    throw new AppError(410, 'FEATURE_REMOVED', 'This feature has been removed.');
  });
