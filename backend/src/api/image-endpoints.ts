import { z } from 'zod';
import type { Endpoint } from './schemas.js';
import { config } from '../config.js';
import {
  imageIdSchema,
  imageQuerySchema,
  imageListQuerySchema,
  imageUploadBodySchema,
  imagePatchSchema,
  imageLinkOptionsSchema,
  ownerImageLinkOptionsSchema,
  imageInfoSchema,
  imageRecordSchema,
  ownerImagePageSchema,
  deviceImagePageSchema,
} from './image-types.js';
const ownerParams = z.object({ id: imageIdSchema }).strict(),
  deviceParams = z.object({ id: imageIdSchema, imageId: imageIdSchema }).strict();
export const imageEndpoints: Endpoint[] = [
  {
    method: 'get',
    path: '/img',
    query: imageQuerySchema,
    binary: 'image/webp',
    binaryAlternatives: ['image/avif'],
  },
  { method: 'get', path: '/img/info', query: imageQuerySchema, response: imageInfoSchema },
  {
    method: 'get',
    path: '/me/images',
    auth: true,
    query: imageListQuerySchema,
    response: ownerImagePageSchema,
  },
  {
    method: 'post',
    path: '/me/images',
    auth: true,
    body: imageUploadBodySchema(config.IMAGE_MAX_UPLOAD_BYTES),
    response: imageRecordSchema,
    status: 201,
  },
  {
    method: 'patch',
    path: '/me/images/:id',
    auth: true,
    params: ownerParams,
    body: imagePatchSchema,
    response: imageRecordSchema,
  },
  {
    method: 'delete',
    path: '/me/images/:id',
    auth: true,
    params: ownerParams,
    status: 204,
  },
  {
    method: 'post',
    path: '/me/images/:id/url',
    auth: true,
    params: ownerParams,
    body: ownerImageLinkOptionsSchema,
    response: imageInfoSchema,
  },
  {
    method: 'get',
    path: '/devices/:id/images',
    auth: true,
    params: ownerParams,
    query: imageListQuerySchema,
    response: deviceImagePageSchema,
  },
  {
    method: 'post',
    path: '/devices/:id/images/:imageId/url',
    auth: true,
    params: deviceParams,
    body: imageLinkOptionsSchema,
    response: imageInfoSchema,
  },
];
