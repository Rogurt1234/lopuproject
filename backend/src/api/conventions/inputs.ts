import type { Request } from 'express';
import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
import specification from './inputs.json' with { type: 'json' };
import { monetaryInputModel, monetaryRules, type MonetaryRule } from './money.js';
import { CANONICAL_JSON } from './negotiation.js';
import { AppError } from '../../lib/errors.js';

const policySchema = z.union([
  z.object({ kind: z.literal('direct') }).strict(),
  z.object({ kind: z.literal('preferences'), wrapper: z.string().optional() }).strict(),
  z
    .object({ kind: z.literal('step'), wrapper: z.literal('data'), parameter: z.literal('stepId') })
    .strict(),
]);
const policies = z.record(z.string(), policySchema).parse(specification.operations);
export const inputMediaError = specification.error;
export const canonicalInputPolicy = (operation: string) => policies[operation];
let registered = new Map<string, Endpoint>();
let cached = new WeakMap<Endpoint, ReturnType<typeof buildModels>>();
export function configureInputSchemas(endpoints: Endpoint[]) {
  registered = new Map(
    endpoints.map((endpoint) => [endpoint.method.toUpperCase() + ' ' + endpoint.path, endpoint]),
  );
  cached = new WeakMap();
  for (const operation of Object.keys(policies))
    if (!registered.get(operation)?.body)
      throw new Error('Obsolete canonical input operation: ' + operation);
  const source = registered.get(specification.preferenceSource)?.response;
  if (!(source instanceof z.ZodObject))
    throw new Error('Canonical input preference source is not an object');
  for (const field of specification.preferenceFields)
    if (!source.shape[field]) throw new Error('Unknown writable preference field: ' + field);
  return { operations: Object.keys(policies).length };
}
function patchSchema(source: z.ZodType): z.ZodType {
  let node = source;
  while (
    node instanceof z.ZodDefault ||
    node instanceof z.ZodPrefault ||
    node instanceof z.ZodOptional
  )
    node = node.unwrap() as z.ZodType;
  if (node instanceof z.ZodNullable) {
    const inner = node.unwrap();
    if (!(inner instanceof z.ZodType)) throw new Error('Unsupported nullable input schema');
    return patchSchema(inner).nullable();
  }
  if (node instanceof z.ZodObject)
    return z
      .object(
        Object.fromEntries(
          Object.entries(node.shape).map(([field, child]) => [
            field,
            patchSchema(child as z.ZodType).optional(),
          ]),
        ),
      )
      .strict();
  // Arrays/tuples are atomic patches and retain their original item/refinement checks.
  return node;
}
function inheritedRules(operation: string, wrapper?: string, section?: string): MonetaryRule[] {
  const prefix = section ? '/properties/' + section : '';
  return monetaryRules(specification.preferenceSource, 'response')
    .filter((rule) => rule.pointer.startsWith(prefix + '/'))
    .map((rule) => ({
      ...rule,
      operation,
      direction: 'body',
      pointer: (wrapper ? '/properties/' + wrapper : '') + rule.pointer.slice(prefix.length),
    }));
}
function buildModels(endpoint: Endpoint) {
  const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path,
    policy = policies[operation];
  if (!policy || !endpoint.body) throw new Error('No canonical input policy: ' + operation);
  if (policy.kind === 'direct')
    return { model: monetaryInputModel(operation, endpoint.body), steps: undefined };
  const source = registered.get(specification.preferenceSource)?.response;
  if (!(source instanceof z.ZodObject)) throw new Error('Missing canonical preference source');
  if (policy.kind === 'step') {
    const steps = Object.fromEntries(
      specification.steps.map((step) => {
        const field = source.shape[step];
        if (!(field instanceof z.ZodType))
          throw new Error('Unknown onboarding input section: ' + step);
        return [
          step,
          monetaryInputModel(
            operation,
            z.object({ data: patchSchema(field) }).strict(),
            inheritedRules(operation, 'data', step),
          ),
        ];
      }),
    );
    return { model: undefined, steps };
  }
  const writable = z
      .object(
        Object.fromEntries(
          specification.preferenceFields.map((field) => [field, source.shape[field] as z.ZodType]),
        ),
      )
      .strict(),
    partial = patchSchema(writable),
    native = policy.wrapper ? z.object({ [policy.wrapper]: partial }).strict() : partial;
  return {
    model: monetaryInputModel(operation, native, inheritedRules(operation, policy.wrapper)),
    steps: undefined,
  };
}
function models(endpoint: Endpoint) {
  let model = cached.get(endpoint);
  if (!model) {
    model = buildModels(endpoint);
    cached.set(endpoint, model);
  }
  return model;
}
export function canonicalInputDocumentation(endpoint: Endpoint) {
  const policy = policies[endpoint.method.toUpperCase() + ' ' + endpoint.path];
  if (!policy) return undefined;
  const built = models(endpoint);
  if (built.model) return { schema: built.model.schema };
  if (!built.steps) throw new Error('Missing onboarding input models');
  const variants = Object.values(built.steps).map((model) => model.schema),
    [first, ...rest] = variants;
  if (!first) throw new Error('Empty onboarding input model list');
  return { schema: z.union([first, ...rest]), parameter: 'stepId', steps: built.steps };
}
export function parseCanonicalInput(endpoint: Endpoint, req: Request) {
  const media = req.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (media !== CANONICAL_JSON) return;
  const operation = endpoint.method.toUpperCase() + ' ' + endpoint.path;
  if (!policies[operation]) {
    if (req.body === undefined) return;
    throw new AppError(415, 'UNSUPPORTED_MEDIA_TYPE', inputMediaError.messages.en);
  }
  const built = models(endpoint);
  if (built.model) {
    req.body = built.model.toNative(req.body);
    return;
  }
  const raw = req.path.split('/')[3];
  let decoded: string | undefined;
  try {
    decoded = raw === undefined ? undefined : decodeURIComponent(raw);
  } catch {
    decoded = undefined;
  }
  const step = z.enum(specification.steps as [string, ...string[]]).parse(decoded),
    model = built.steps?.[step];
  if (!model) throw new Error('Missing selected onboarding input model');
  req.body = model.toNative(req.body);
}
