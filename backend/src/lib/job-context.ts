import { AsyncLocalStorage } from 'node:async_hooks';
import { requestContext } from './request-context.js';

export const jobContext = new AsyncLocalStorage<{ name: string }>();

export function runBackgroundJob<T>(name: string, work: () => Promise<T>): Promise<T> {
  return requestContext.exit(() => jobContext.run({ name }, work));
}
