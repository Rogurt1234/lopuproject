import { z } from 'zod';
import type { Endpoint } from '../schemas.js';
export function sourceSchema(endpoints: Endpoint[], operation: string, pointer = '') {
  const endpoint = endpoints.find((row) => row.method.toUpperCase() + ' ' + row.path === operation);
  if (!endpoint?.response) throw new Error('Missing source schema: ' + operation);
  let schema = endpoint.response;
  const parts = pointer.split('/').slice(1);
  for (let index = 0; index < parts.length; index++) {
    if ((parts[index] === 'anyOf' || parts[index] === 'oneOf') && schema instanceof z.ZodUnion) {
      const branch = Number(parts[++index]);
      const option = Number.isInteger(branch) && branch >= 0 ? schema.options[branch] : undefined;
      if (!(option instanceof z.ZodType))
        throw new Error('Invalid source variant: ' + operation + pointer);
      schema = option;
    } else if (parts[index] === 'properties' && schema instanceof z.ZodObject) {
      const field = parts[++index]!;
      if (!schema.shape[field]) throw new Error('Invalid source field: ' + operation + pointer);
      schema = schema.shape[field];
    } else if (parts[index] === 'items' && schema instanceof z.ZodArray) {
      const element = schema.element;
      if (!(element instanceof z.ZodType)) throw new Error('Unsupported source array schema');
      schema = element;
    } else throw new Error('Unsupported source schema path: ' + operation + pointer);
  }
  return { endpoint, schema };
}
