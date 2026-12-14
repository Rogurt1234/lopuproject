import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import openapiTS, { astToString } from 'openapi-typescript';
import ts from 'typescript';
import { format } from 'prettier';
const schemaUrl = new URL('../../../backend/openapi.json', import.meta.url),
  raw = await readFile(schemaUrl, 'utf8'),
  document = JSON.parse(raw),
  hash = createHash('sha256').update(raw).digest('hex'),
  check = process.argv.includes('--check'),
  banner = '// Generated from backend/openapi.json; run npm run client:generate.\n';
const routes = Object.entries(document.paths)
  .flatMap(([path, methods]) =>
    Object.entries(methods)
      .filter(([method]) =>
        ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'].includes(method),
      )
      .map(([method, operation]) => ({ path, method, operation })),
  )
  .sort((a, b) => a.operation.operationId.localeCompare(b.operation.operationId, 'en'));
const seen = new Set();
let functions =
  banner +
  "import type { FetchOptions } from 'openapi-fetch';\nimport type { operations, components } from './schema.generated.js';\nimport type { LegacyRequest, RequestByPathBody } from './request-types.js';\nimport type { WireOperation } from './transport-types.js';\nimport { requestSignal, type HommikClient } from './client.js';\n";
let hooks =
  banner +
  "import { skipToken, useQuery, useMutation, useQueryClient, type UseQueryOptions, type UseMutationOptions } from '@tanstack/react-query';\nimport { useHommikClient } from './react-context.js';\nimport { queryPolicy, queryRetry, queryRetryDelay } from './policies.js';\nimport { requestSignal, type HommikApiError } from './client.js';\nimport * as api from './operations.generated.js';\n";
const manifest = {
  version: document.info.version,
  schemaSha256: hash,
  operations: [],
};
for (const { path, method, operation } of routes) {
  const id = operation.operationId;
  if (!id || seen.has(id)) throw Error('Missing/duplicate operationId: ' + method + ' ' + path);
  seen.add(id);
  const name = id[0].toUpperCase() + id.slice(1),
    success = Object.entries(operation.responses).find(([status]) => /^2\d\d$/.test(status)),
    content = success?.[1].content ?? {},
    type = Object.keys(content)[0],
    stream = type === 'text/event-stream',
    binary = type && !['application/json', 'text/plain', 'text/event-stream'].includes(type),
    parseAs = stream
      ? 'stream'
      : binary
        ? 'arrayBuffer'
        : type === 'text/plain' || !success
          ? 'text'
          : type
            ? 'json'
            : undefined,
    required = Boolean(
      operation.requestBody?.required || operation.parameters?.some((p) => p.required),
    ),
    descriptor = JSON.stringify({
      id,
      method,
      path,
      ...(stream ? { stream: true } : {}),
    }),
    option = `${name}Request${required ? '' : ' = {}'}`;
  const canonicalKeys =
    (operation.parameters ?? [])
      .filter(
        (parameter) =>
          parameter.in === 'query' && parameter['x-hommik-representation'] === 'canonical',
      )
      .map((parameter) => JSON.stringify(parameter.name))
      .join(' | ') || 'never';
  const legacyQuery = (operation.parameters ?? [])
    .filter((parameter) => parameter.in === 'query' && parameter['x-hommik-legacy-schema'])
    .map((parameter) => {
      const schema = parameter['x-hommik-legacy-schema'];
      const values = schema.enum ?? (Object.hasOwn(schema, 'const') ? [schema.const] : null);
      if (!values || values.some((value) => typeof value !== 'string'))
        throw new Error('Unsupported legacy query override: ' + parameter.name);
      return (
        JSON.stringify(parameter.name) +
        (parameter.required ? ':' : '?:') +
        values.map((value) => JSON.stringify(value)).join('|')
      );
    })
    .join(';');
  functions += `\nexport type ${name}Request = LegacyRequest<Omit<FetchOptions<WireOperation<operations[${JSON.stringify(id)}]>>, 'parseAs'>, ${canonicalKeys}${legacyQuery ? ', {' + legacyQuery + '}' : ''}>;\nexport function ${id}(client: HommikClient, options: ${option}) {\nreturn client.execute(signal => client.raw.${method.toUpperCase()}(${JSON.stringify(path)}, { ...options, signal: requestSignal(signal, options.signal), ${parseAs ? "parseAs: '" + parseAs + "'," : ''}${!success ? " redirect: 'manual'," : ''} }), ${descriptor}, options.signal);\n}\nexport type ${name}Response = Awaited<ReturnType<typeof ${id}>>;\n`;
  if (!stream && method === 'get') {
    hooks += `\nexport function use${name}<Selected = api.${name}Response>(request: api.${name}Request | typeof skipToken${required ? '' : ' = {}'}, options?: Omit<UseQueryOptions<api.${name}Response, HommikApiError, Selected>, 'queryFn' | 'queryKey'>) {\nconst client = useHommikClient();\nreturn useQuery({ ...queryPolicy(${JSON.stringify(path)}), retry: queryRetry, retryDelay: queryRetryDelay, refetchIntervalInBackground: false, ...options, queryKey: client.queryKey(${JSON.stringify(id)}, request === skipToken ? 'disabled' : request), queryFn: request === skipToken ? skipToken : ({ signal }) => api.${id}(client, { ...request, signal: requestSignal(signal, request.signal) }), meta: { hommik: true, path: ${JSON.stringify(path)}, operationId: ${JSON.stringify(id)} } });\n}\n`;
  } else if (!stream) {
    hooks += `\nexport function use${name}(options?: Omit<UseMutationOptions<api.${name}Response, HommikApiError, api.${name}Request>, 'mutationFn' | 'mutationKey'>) {\nconst client = useHommikClient(), cache = useQueryClient();\nreturn useMutation({ retry: false, gcTime: 0, ...options, mutationKey: [client.id, client.getSnapshot(), ${JSON.stringify(id)}], mutationFn: request => api.${id}(client, request), onSuccess: (...args) => { void cache.invalidateQueries({ queryKey: [client.id] }); return options?.onSuccess?.(...args); } });\n}\n`;
  } else hooks += `\nexport { useStream as use${name} } from './react-stream.js';\n`;
  const canonical = Boolean(content['application/vnd.hommik.v2+json']);
  if (canonical) {
    const canonicalName = name + 'V2',
      canonicalId = id + 'V2',
      canonicalDescriptor = JSON.stringify({ id: canonicalId, method, path, canonical: true });
    functions += `\nexport type ${canonicalName}Request = Omit<FetchOptions<WireOperation<operations[${JSON.stringify(id)}]>>, 'parseAs'>;\nexport function ${canonicalId}(client: HommikClient, options: ${canonicalName}Request${required ? '' : ' = {}'}) {\nreturn client.execute(signal => client.rawCanonical.${method.toUpperCase()}(${JSON.stringify(path)}, { ...options, signal: requestSignal(signal, options.signal), parseAs: 'json' }), ${canonicalDescriptor}, options.signal);\n}\nexport type ${canonicalName}Response = Awaited<ReturnType<typeof ${canonicalId}>>;\n`;
    if (method === 'get') {
      hooks += `\nexport function use${canonicalName}<Selected = api.${canonicalName}Response>(request: api.${canonicalName}Request | typeof skipToken${required ? '' : ' = {}'}, options?: Omit<UseQueryOptions<api.${canonicalName}Response, HommikApiError, Selected>, 'queryFn' | 'queryKey'>) {\nconst client = useHommikClient();\nreturn useQuery({ ...queryPolicy(${JSON.stringify(path)}), retry: queryRetry, retryDelay: queryRetryDelay, refetchIntervalInBackground: false, ...options, queryKey: client.queryKey(${JSON.stringify(canonicalId)}, request === skipToken ? 'disabled' : request), queryFn: request === skipToken ? skipToken : ({ signal }) => api.${canonicalId}(client, { ...request, signal: requestSignal(signal, request.signal) }), meta: { hommik: true, path: ${JSON.stringify(path)}, operationId: ${JSON.stringify(canonicalId)} } });\n}\n`;
    } else {
      hooks += `\nexport function use${canonicalName}(options?: Omit<UseMutationOptions<api.${canonicalName}Response, HommikApiError, api.${canonicalName}Request>, 'mutationFn' | 'mutationKey'>) {\nconst client = useHommikClient(), cache = useQueryClient();\nreturn useMutation({ retry: false, gcTime: 0, ...options, mutationKey: [client.id, client.getSnapshot(), ${JSON.stringify(canonicalId)}], mutationFn: request => api.${canonicalId}(client, request), onSuccess: (...args) => { void cache.invalidateQueries({ queryKey: [client.id] }); return options?.onSuccess?.(...args); } });\n}\n`;
    }
  }
  const money = Boolean(operation.requestBody?.content?.['application/vnd.hommik.v2+json']);
  if (money) {
    if (!canonical || method === 'get' || stream)
      throw new Error('Unsupported canonical input operation: ' + id);
    const moneyName = name + 'Money',
      moneyId = id + 'Money',
      moneyDescriptor = JSON.stringify({ id: moneyId, method, path, canonical: true }),
      base = `Omit<FetchOptions<WireOperation<operations[${JSON.stringify(id)}], 'application/vnd.hommik.v2+json'>>, 'parseAs'>`,
      selector = operation['x-hommik-body-by-path'];
    const request = selector
      ? Object.entries(selector.schemas)
          .map(([value, schema]) => {
            const prefix = '#/components/schemas/';
            if (!schema.$ref?.startsWith(prefix))
              throw new Error('Unsupported canonical input reference: ' + id);
            const component = schema.$ref.slice(prefix.length);
            if (!document.components.schemas[component])
              throw new Error('Missing canonical input component: ' + component);
            return `RequestByPathBody<${base}, ${JSON.stringify(selector.parameter)}, ${JSON.stringify(value)}, components['schemas'][${JSON.stringify(component)}]>`;
          })
          .join(' | ')
      : base;
    functions += `\nexport type ${moneyName}Request = ${request};\nexport function ${moneyId}(client: HommikClient, options: ${moneyName}Request) {\nreturn client.execute(signal => client.rawMoney.${method.toUpperCase()}(${JSON.stringify(path)}, { ...options, signal: requestSignal(signal, options.signal), parseAs: 'json' }), ${moneyDescriptor}, options.signal);\n}\nexport type ${moneyName}Response = Awaited<ReturnType<typeof ${moneyId}>>;\n`;
    hooks += `\nexport function use${moneyName}(options?: Omit<UseMutationOptions<api.${moneyName}Response, HommikApiError, api.${moneyName}Request>, 'mutationFn' | 'mutationKey'>) {\nconst client = useHommikClient(), cache = useQueryClient();\nreturn useMutation({ retry: false, gcTime: 0, ...options, mutationKey: [client.id, client.getSnapshot(), ${JSON.stringify(moneyId)}], mutationFn: request => api.${moneyId}(client, request), onSuccess: (...args) => { void cache.invalidateQueries({ queryKey: [client.id] }); return options?.onSuccess?.(...args); } });\n}\n`;
  }
  manifest.operations.push({
    id,
    method,
    path,
    required,
    representation: stream
      ? 'stream'
      : binary
        ? 'binary'
        : !success
          ? 'redirect'
          : (type ?? 'empty'),
    hook: 'use' + name,
    ...(canonical ? { canonicalHook: 'use' + name + 'V2' } : {}),
    ...(money ? { moneyHook: 'use' + name + 'Money' } : {}),
  });
}
const aliases = {
  Capabilities: 'getApiV1Capabilities',
  News: 'getApiV1News',
  Electricity: 'getApiV1Electricity',
  Weather: 'getApiV1Weather',
  Markets: 'getApiV1Markets',
  Currency: 'getApiV1Currency',
  Dashboard: 'getApiV1Dashboard',
  Events: 'getApiV1Events',
  AuthMe: 'getApiV1AuthMe',
  Preferences: 'getApiV1MePreferences',
  Notifications: 'getApiV1MeNotifications',
  Login: 'postApiV1AuthLogin',
  Logout: 'postApiV1AuthLogout',
  Register: 'postApiV1AuthRegister',
};
for (const [alias, id] of Object.entries(aliases)) {
  if (!seen.has(id)) throw Error('Unknown hook alias: ' + id);
  hooks += `\nexport const use${alias} = use${id[0].toUpperCase() + id.slice(1)};\n`;
  if (manifest.operations.find((operation) => operation.id === id)?.canonicalHook)
    hooks += `export const use${alias}V2 = use${id[0].toUpperCase() + id.slice(1)}V2;\n`;
}
// Examples do not affect types. The pinned generator also walks example data as
// schemas, so a legitimate data field named allOf would otherwise crash it.
// Keep the published examples intact; remove media examples only from this copy.
const typeDocument = structuredClone(document);
for (const methods of Object.values(typeDocument.paths))
  for (const operation of Object.values(methods)) {
    for (const response of Object.values(operation.responses ?? {}))
      for (const media of Object.values(response.content ?? {})) {
        delete media.example;
        delete media.examples;
      }
    for (const media of Object.values(operation.requestBody?.content ?? {})) {
      delete media.example;
      delete media.examples;
    }
  }
const ast = await openapiTS(typeDocument, {
  alphabetize: true,
  transform(schema) {
    // JSON Schema "not: {}" forbids every value. Preserve that constraint in
    // TypeScript; the pinned generator otherwise emits unknown for it.
    if (
      typeof schema === 'object' &&
      schema !== null &&
      schema.not &&
      typeof schema.not === 'object' &&
      Object.keys(schema.not).length === 0
    )
      return ts.factory.createKeywordTypeNode(ts.SyntaxKind.NeverKeyword);
  },
});
const eventEntries = Object.entries(document['x-hommik-sse'].events).sort(([a], [b]) =>
  a.localeCompare(b, 'en'),
);
let events =
  banner +
  "import type { components } from './schema.generated.js';\nexport interface StreamEvents {\n";
for (const [name, event] of eventEntries) {
  const component = event.payload.$ref.replace('#/components/schemas/', '');
  if (!Object.hasOwn(document.components.schemas, component))
    throw Error('Missing stream component: ' + name);
  events += `${JSON.stringify(name)}: components['schemas'][${JSON.stringify(component)}];\n`;
}
events +=
  '}\nexport type StreamEventName = keyof StreamEvents;\nexport const streamEventNames = ' +
  JSON.stringify(eventEntries.map(([name]) => name)) +
  ' as const;\n';
const files = {
  'schema.generated.ts': banner + astToString(ast),
  'operations.generated.ts': functions,
  'hooks.generated.ts': hooks,
  'events.generated.ts': events,
  'error-codes.generated.ts':
    banner +
    "import type { components } from './schema.generated.js';\nexport type ServerErrorCode = components['schemas']['CanonicalError']['error']['code'];\ntype Info = components['schemas']['OpenApiDocument']['x-hommik-errors'][ServerErrorCode];\nexport type ServerErrorInfo = { readonly [Key in keyof Info]: Info[Key] extends (infer Item)[] ? readonly Item[] : Info[Key] };\nexport const httpErrors = " +
    JSON.stringify(document['x-hommik-errors']) +
    ' as const satisfies Record<ServerErrorCode, ServerErrorInfo>;\nexport function isServerErrorCode(code: string): code is ServerErrorCode { return Object.hasOwn(httpErrors, code); }\n',
  'manifest.generated.json': JSON.stringify(manifest),
};
for (const [name, text] of Object.entries(files)) {
  const output = await format(text, {
      parser: name.endsWith('.json') ? 'json' : 'typescript',
      singleQuote: true,
      printWidth: 100,
      trailingComma: 'all',
    }),
    url = new URL('../src/' + name, import.meta.url);
  if (check) {
    const stored = await readFile(url, 'utf8').catch(() => null);
    if (stored !== output) throw Error(name + ' is out of date; run npm run client:generate');
  } else await writeFile(url, output);
}
console.log(
  JSON.stringify({
    operations: routes.length,
    hooks: manifest.operations.filter((op) => op.hook).length,
    streams: manifest.operations.filter((op) => op.representation === 'stream').length,
    schemaSha256: hash,
    check,
  }),
);
