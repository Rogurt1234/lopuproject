type Snapshot = {
  ownerId: string;
  expiresAt: number;
  body: string;
  headers: Record<string, string>;
  bytes: number;
};
const snapshots = new Map<string, Snapshot>();
let generation = 0,
  totalBytes = 0;
const owners = new Map<string, { version: number }>();
export function readSnapshotGeneration(ownerId: string) {
  let owner = owners.get(ownerId);
  if (!owner) {
    if (owners.size >= 5000) owners.delete(owners.keys().next().value!);
    owner = { version: 0 };
    owners.set(ownerId, owner);
  }
  return { global: generation, owner, version: owner.version };
}
export function invalidateReadSnapshots(ownerId?: string) {
  if (ownerId) {
    const state = owners.get(ownerId);
    if (state) state.version++;
  } else {
    generation++;
    owners.clear();
  }
  for (const [key, value] of snapshots)
    if (!ownerId || value.ownerId === ownerId) {
      snapshots.delete(key);
      totalBytes -= value.bytes;
    }
}
export function getReadSnapshot(key: string) {
  const value = snapshots.get(key);
  if (!value) return null;
  if (value.expiresAt <= Date.now()) {
    snapshots.delete(key);
    totalBytes -= value.bytes;
    return null;
  }
  return value;
}
export function storeReadSnapshot(
  key: string,
  ownerId: string,
  body: string,
  headers: Record<string, string>,
  startedGeneration: ReturnType<typeof readSnapshotGeneration>,
) {
  if (
    startedGeneration.global !== generation ||
    owners.get(ownerId) !== startedGeneration.owner ||
    startedGeneration.owner.version !== startedGeneration.version
  )
    return;
  const bytes = Buffer.byteLength(body);
  if (bytes > 8000000) return;
  while (snapshots.size >= 1000 || totalBytes + bytes > 64000000) {
    const first = snapshots.entries().next().value;
    if (!first) break;
    snapshots.delete(first[0]);
    totalBytes -= first[1].bytes;
  }
  const previous = snapshots.get(key);
  if (previous) totalBytes -= previous.bytes;
  snapshots.set(key, { ownerId, body, headers, bytes, expiresAt: Date.now() + 15000 });
  totalBytes += bytes;
}
