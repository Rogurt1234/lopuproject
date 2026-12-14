import type { Endpoint } from './schemas.js';
import {
  nowSummarySchema,
  electricityMonthSchema,
  electricityPlanQuerySchema,
  electricityPlanSchema,
  euriborSchema,
} from './data-finalisation-types.js';
export const dataFinalisationEndpoints: Endpoint[] = [
  { method: 'get', path: '/electricity/now-summary', response: nowSummarySchema },
  { method: 'get', path: '/electricity/month', response: electricityMonthSchema },
  {
    method: 'get',
    path: '/electricity/plan',
    query: electricityPlanQuerySchema,
    response: electricityPlanSchema,
  },
  { method: 'get', path: '/signals/euribor', response: euriborSchema },
];
