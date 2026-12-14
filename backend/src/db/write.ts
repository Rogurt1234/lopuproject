/** Execute an existing atomic database operation, normalizing synchronous failures. */
export async function databaseWrite<T>(work: () => Promise<T>): Promise<T> {
  return work();
}
