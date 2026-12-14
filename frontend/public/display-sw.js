/*
 * Hommik wall (/ekraan only): scene images kept on the device in Cache Storage, so the wall keeps its pictures when
 * the network drops. The total stays under the feed's `cacheBudgetMb` (the page sends it); above it the least
 * recently used images go first. Only same-origin image requests are kept (the backend's resized variants and maps).
 */
const CACHE = 'hommik-wall-images-v1';
const INDEX = '/__hommik-wall-image-index';
let budgetBytes = 500 * 1024 * 1024;
/** url -> { bytes, used } */
let index = null;
let saveTimer = null;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

async function loadIndex(cache) {
  if (index) return index;
  const stored = await cache.match(INDEX);
  index = new Map(stored ? await stored.json() : []);
  return index;
}

function saveSoon(cache) {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    void cache.put(INDEX, new Response(JSON.stringify([...index])));
  }, 2000);
}

async function evict(cache) {
  const entries = [...index].sort((a, b) => a[1].used - b[1].used);
  let total = entries.reduce((sum, [, entry]) => sum + entry.bytes, 0);
  for (const [url, entry] of entries) {
    if (total <= budgetBytes) break;
    await cache.delete(url);
    index.delete(url);
    total -= entry.bytes;
  }
  saveSoon(cache);
}

async function respond(event) {
  const request = event.request;
  const cache = await caches.open(CACHE);
  await loadIndex(cache);
  const hit = await cache.match(request.url);
  if (hit) {
    const entry = index.get(request.url);
    if (entry) entry.used = Date.now();
    saveSoon(cache);
    return hit;
  }
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    event.waitUntil(
      (async () => {
        const blob = await copy.blob();
        await cache.put(request.url, new Response(blob, { headers: copy.headers }));
        index.set(request.url, { bytes: blob.size, used: Date.now() });
        await evict(cache);
      })(),
    );
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || request.destination !== 'image') return;
  if (new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(respond(event));
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'budget' || typeof data.mb !== 'number' || data.mb <= 0) return;
  budgetBytes = data.mb * 1024 * 1024;
  event.waitUntil(caches.open(CACHE).then(async (cache) => {
    await loadIndex(cache);
    await evict(cache);
  }));
});
