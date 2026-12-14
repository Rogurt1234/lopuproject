/** Authenticated compatibility tombstones, deliberately absent from the active SDK. */
export const retiredOperations = [
  '/transport/ferries',
  '/transport/roads',
  '/signals/predictions',
  '/markets/compare',
] as const;
export function retiredOperation(method: string, path: string) {
  return (
    method.toLowerCase() === 'get' && retiredOperations.some((entry) => path === '/api/v1' + entry)
  );
}
