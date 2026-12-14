import { AsyncLocalStorage } from 'node:async_hooks';
import type { UiLocale } from './ui-locale.js';
export const requestContext = new AsyncLocalStorage<{
  requestId: string;
  deadlineAt?: number;
  signal?: AbortSignal;
  locale?: UiLocale;
  featureSubject?: { userId?: string; deviceId?: string; orgId?: string };
  calendar?: { timezone: string };
  catalogue?: {
    operation: string;
    field: string;
    cursor?: string;
    pageSize: number;
    scope: string;
  };
  history?: {
    operation: string;
    cursor?: string;
    pageSize: number;
    scope: string;
    nextCursor?: string | null;
  };
  view?: {
    operation: string;
    cursor?: string;
    pageSize: number;
    collection?: string;
    scopes: Record<string, string>;
  };
}>();
