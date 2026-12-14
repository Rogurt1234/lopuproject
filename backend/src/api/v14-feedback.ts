import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { strict as o } from './v4-types.js';
import { adminMeta, feedbackSchema } from './admin-types.js';
import {
  feedbackSubmissionSchema,
  feedbackSubmissionResponse,
  feedbackHistoryQuery,
  classifierLabelInput,
  classifierLabelResponse,
  classifierExamplesQuery,
  classifierExampleSchema,
} from './feedback-types.js';
import { deviceGenerationHeaderSchema } from './device-generation.js';
export const feedbackEndpoints: Endpoint[] = [
  {
    method: 'post',
    path: '/me/feedback',
    auth: true,
    body: feedbackSubmissionSchema,
    status: 201,
    response: feedbackSubmissionResponse,
  },
  {
    method: 'get',
    path: '/me/feedback',
    auth: true,
    query: feedbackHistoryQuery,
    response: o({
      items: z.array(feedbackSchema),
      nextCursor: z.string().nullable(),
      ...adminMeta,
    }),
  },
  {
    method: 'post',
    path: '/devices/:id/feedback',
    headers: deviceGenerationHeaderSchema,
    body: feedbackSubmissionSchema,
    status: 201,
    response: feedbackSubmissionResponse,
  },
  {
    method: 'put',
    path: '/admin/feedback/:id/label',
    auth: true,
    admin: true,
    body: classifierLabelInput,
    response: classifierLabelResponse,
  },
  {
    method: 'get',
    path: '/admin/classifier-examples',
    auth: true,
    admin: true,
    query: classifierExamplesQuery,
    response: o({
      examples: z.array(classifierExampleSchema),
      nextCursor: z.string().nullable(),
      ...adminMeta,
    }),
  },
];
