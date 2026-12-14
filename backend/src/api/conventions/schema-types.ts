type Schema = Record<string, unknown>;
const object = (value: unknown): value is Schema =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

// JSON Schema allOf constraints inherit the parent's type. The pinned Zod importer
// otherwise treats fragments such as {pattern: ...} as unknown and drops their checks.
export function explicitSchemaTypes(node: Schema, inherited?: unknown): Schema {
  const type = node.type ?? inherited,
    output = { ...node };
  if (node.type === undefined && type !== undefined) output.type = type;
  for (const field of ['allOf', 'anyOf', 'oneOf'] as const)
    if (Array.isArray(node[field]))
      output[field] = node[field].map((child) =>
        object(child) ? explicitSchemaTypes(child, field === 'allOf' ? type : undefined) : child,
      );
  for (const field of [
    'properties',
    'patternProperties',
    '$defs',
    'definitions',
    'dependentSchemas',
  ])
    if (object(node[field]))
      output[field] = Object.fromEntries(
        Object.entries(node[field]).map(([key, child]) => [
          key,
          object(child) ? explicitSchemaTypes(child) : child,
        ]),
      );
  for (const field of [
    'items',
    'additionalProperties',
    'contains',
    'propertyNames',
    'not',
    'if',
    'then',
    'else',
  ])
    if (object(node[field])) output[field] = explicitSchemaTypes(node[field]);
  return output;
}
