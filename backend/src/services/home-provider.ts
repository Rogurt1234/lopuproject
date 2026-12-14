import { z } from 'zod';
import { setTimeout as delay } from 'node:timers/promises';
import { createHash } from 'node:crypto';
import { publicFetch } from '../lib/public-url.js';
import { AppError } from '../lib/errors.js';
import { haEntities } from './home-entities.js';
import { homeEntitySchema, homeResultSchema } from '../api/home-types.js';
export const homeRequestSchema = z
  .object({
    kind: z.enum(['homeassistant', 'shelly', 'discover']),
    operation: z.enum(['refresh', 'switch', 'temperature', 'discover']),
    url: z.string().nullable(),
    secret: z.string().nullable(),
    entityId: z.string().nullable(),
    on: z.boolean().nullable(),
    temperatureC: z.number().nullable(),
    maxRuntimeSeconds: z.number().nullable(),
    preferred: z.array(z.string()).default([]),
  })
  .strict();
export type HomeRequest = z.infer<typeof homeRequestSchema>;
async function fetchHa(
  base: string,
  token: string,
  path: string,
  body: unknown,
  signal: AbortSignal,
) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await publicFetch(new URL('api/' + path, base).href, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          Authorization: 'Bearer ' + token,
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        timeoutMs: 8000,
        maxBytes: 5_000_000,
        signal,
      });
      if (!response.ok)
        throw new AppError(
          503,
          response.status === 401 || response.status === 403
            ? 'HOME_AUTH_REJECTED'
            : 'HOME_PROVIDER_UNAVAILABLE',
          'Home Assistant request failed.',
        );
      return (await response.json()) as unknown;
    } catch (error) {
      if (attempt || (error instanceof AppError && error.code === 'HOME_AUTH_REJECTED'))
        throw error;
      await delay(200, undefined, { signal });
    }
  }
  throw new AppError(503, 'HOME_PROVIDER_UNAVAILABLE', 'Home Assistant is unavailable.');
}
export async function executePublicHome(
  request: HomeRequest,
  integrationId: string,
  actionId: string,
  expiresAt: Date,
) {
  const signal = AbortSignal.timeout(8000);
  const haJson = (base: string, token: string, path: string, body?: unknown) =>
    fetchHa(base, token, path, body, signal);
  if (request.kind !== 'homeassistant' || !request.url || !request.secret)
    throw new AppError(
      400,
      'HOME_TRANSPORT_INVALID',
      'This operation requires the paired device bridge.',
    );
  const read = async () => {
    const [raw, config, services] = await Promise.all([
      haJson(request.url!, request.secret!, 'states'),
      haJson(request.url!, request.secret!, 'config'),
      haJson(request.url!, request.secret!, 'services'),
    ]);
    const rows = z.array(z.unknown()).parse(raw),
      unit = z.object({ unit_system: z.object({ temperature: z.string() }) }).parse(config)
        .unit_system.temperature,
      script = z
        .array(z.object({ domain: z.string(), services: z.record(z.string(), z.unknown()) }))
        .parse(services)
        .find((v) => v.domain === 'script'),
      helper = rows.some((value) => {
        const parsed = z.object({ entity_id: z.string(), state: z.string() }).safeParse(value);
        return (
          parsed.success &&
          parsed.data.entity_id === 'input_text.hommik_controlled_loads' &&
          !['unknown', 'unavailable'].includes(parsed.data.state)
        );
      });
    return {
      ...haEntities(integrationId, raw, new Date().toISOString(), request.preferred, unit),
      automationReady: Boolean(script?.services.hommik_safe_switch && helper),
    };
  };
  if (request.operation === 'refresh')
    return homeResultSchema.parse({ kind: 'refresh', ...(await read()) });
  if (!request.entityId || !/^(light|switch|climate)\.[a-z0-9_]+$/.test(request.entityId))
    throw new AppError(400, 'HOME_ENTITY_INVALID', 'Unsupported Home Assistant entity.');
  const before = await read(),
    entity = before.entities.find((v) => v.id === request.entityId);
  if (!entity?.available)
    throw new AppError(409, 'HOME_STATE_UNAVAILABLE', 'The entity has no fresh available state.');
  if (request.operation === 'temperature') {
    if (
      entity.domain !== 'climate' ||
      request.temperatureC === null ||
      !['°C', '°F'].includes(entity.unit ?? '')
    )
      throw new AppError(
        400,
        'HOME_TEMPERATURE_UNSUPPORTED',
        'The thermostat temperature unit is unavailable.',
      );
    if (
      (entity.minC !== null && request.temperatureC < entity.minC) ||
      (entity.maxC !== null && request.temperatureC > entity.maxC)
    )
      throw new AppError(
        400,
        'HOME_TEMPERATURE_RANGE',
        'Temperature is outside the thermostat range.',
      );
    await haJson(request.url, request.secret, 'services/climate/set_temperature', {
      entity_id: entity.id,
      temperature:
        entity.unit === '°F' ? (request.temperatureC * 9) / 5 + 32 : request.temperatureC,
    });
  } else if (request.on && request.maxRuntimeSeconds !== null) {
    if (!before.automationReady)
      throw new AppError(
        409,
        'HOME_FAILSAFE_REQUIRED',
        'Install the Home Assistant bounded-switch helpers first.',
      );
    const seconds = Math.min(
      request.maxRuntimeSeconds,
      Math.floor((+expiresAt - Date.now()) / 1000),
    );
    if (seconds <= 0) throw new AppError(409, 'HOME_ACTION_EXPIRED', 'The ON action has expired.');
    await haJson(request.url, request.secret, 'services/script/turn_on', {
      entity_id: 'script.hommik_safe_switch',
      variables: {
        load_entity: entity.id,
        on: true,
        max_runtime_seconds: seconds,
        run_token: createHash('sha256').update(actionId).digest('hex').slice(0, 8),
      },
    });
  } else if (!request.on && before.automationReady && entity.domain === 'switch')
    await haJson(request.url, request.secret, 'services/script/turn_on', {
      entity_id: 'script.hommik_safe_switch',
      variables: {
        load_entity: entity.id,
        on: false,
        max_runtime_seconds: 0,
        run_token: createHash('sha256').update(actionId).digest('hex').slice(0, 8),
      },
    });
  else
    await haJson(
      request.url,
      request.secret,
      `services/${entity.domain}/${request.on ? 'turn_on' : 'turn_off'}`,
      { entity_id: entity.id },
    );
  for (let attempt = 0; attempt < 8; attempt++) {
    const raw = await haJson(
        request.url,
        request.secret,
        'states/' + encodeURIComponent(entity.id),
      ),
      current = haEntities(integrationId, [raw], new Date().toISOString(), [], entity.unit)
        .entities[0];
    if (
      current?.available &&
      (request.operation === 'temperature'
        ? current.targetC !== null && Math.abs(current.targetC - request.temperatureC!) < 0.1
        : current.state === (request.on ? 'on' : 'off'))
    )
      return homeResultSchema.parse({ kind: 'service', entity: homeEntitySchema.parse(current) });
    await delay(250);
  }
  throw new AppError(
    503,
    'HOME_STATE_UNCONFIRMED',
    'The service call could not be confirmed by an observed state.',
  );
}
