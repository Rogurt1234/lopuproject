import { AppError } from '../lib/errors.js';
import { within } from '../lib/deadline.js';
import { requestContext } from '../lib/request-context.js';
export async function fastData<T>(load: () => Promise<T>): Promise<T> {
  const remaining = (requestContext.getStore()?.deadlineAt ?? Date.now() + 2700) - Date.now();
  if (remaining <= 0)
    throw new AppError(
      503,
      'UPSTREAM_UNAVAILABLE',
      'Transport data exceeded its response deadline.',
    );
  try {
    return await within(Promise.resolve().then(load), remaining);
  } catch (error) {
    if (error instanceof Error && error.message === 'OPERATION_TIMEOUT')
      throw new AppError(
        503,
        'UPSTREAM_UNAVAILABLE',
        'Transport data exceeded its response deadline.',
      );
    throw error;
  }
}
