import { afterEach, expect, it, vi } from 'vitest';
import {
  getReadSnapshot,
  storeReadSnapshot,
  readSnapshotGeneration,
  invalidateReadSnapshots,
} from '../src/services/read-snapshots.js';
afterEach(() => {
  invalidateReadSnapshots();
  vi.restoreAllMocks();
});
it('invalidates only the changed owner while retaining independent active snapshots', () => {
  storeReadSnapshot('a', 'alice', 'private A', {}, readSnapshotGeneration('alice'));
  storeReadSnapshot('b', 'bob', 'private B', {}, readSnapshotGeneration('bob'));
  invalidateReadSnapshots('alice');
  expect(getReadSnapshot('a')).toBeNull();
  expect(getReadSnapshot('b')?.body).toBe('private B');
});
it('rejects late owner/global results but does not discard another owners concurrent work', () => {
  const first = readSnapshotGeneration('alice'),
    other = readSnapshotGeneration('bob');
  invalidateReadSnapshots('alice');
  storeReadSnapshot('a', 'alice', 'outdated', {}, first);
  storeReadSnapshot('b', 'bob', 'current', {}, other);
  expect(getReadSnapshot('a')).toBeNull();
  expect(getReadSnapshot('b')?.body).toBe('current');
  const pending = readSnapshotGeneration('bob');
  invalidateReadSnapshots();
  storeReadSnapshot('b', 'bob', 'late', {}, pending);
  expect(getReadSnapshot('b')).toBeNull();
});
it('expires without extending the lifetime on reads', () => {
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now);
  storeReadSnapshot('a', 'alice', 'body', {}, readSnapshotGeneration('alice'));
  expect(getReadSnapshot('a')).not.toBeNull();
  vi.mocked(Date.now).mockReturnValue(now + 15001);
  expect(getReadSnapshot('a')).toBeNull();
});
