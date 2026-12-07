const CACHE_NAME = 'moje-finansije-shell-v4';
const SHELL = [
  './', './index.html', './style.css', './core.js', './db.js', './charts.js',
  './ui.js', './screens.js', './forms.js', './forms2.js', './app.js',
  './manifest.webmanifest', './icon.svg', './rates.json',
];
const RATE_API = './rates.json';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/rates.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }).then((response) => {
      if (response.ok) caches.open(CACHE_NAME).then((cache) => cache.put(request, response.clone()));
      return response;
    }).catch(() => caches.match(request)));
    return;
  }
  event.respondWith(caches.match(request).then((cached) => cached || fetch(request).then((response) => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)); }
    return response;
  }).catch(() => caches.match('./index.html'))));
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'nbs-rates-daily') event.waitUntil(updateRatesInDatabase());
});

async function updateRatesInDatabase() {
  const response = await fetch(RATE_API, { cache: 'no-store', headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error('NBS kurs nije dostupan.');
  const data = await response.json();
  const entries = (Array.isArray(data) ? data : data.rates || []).filter((r) => ['EUR', 'USD', 'CHF'].includes(String(r.code).toUpperCase()));
  if (!['EUR', 'USD', 'CHF'].every((cur) => entries.some((r) => String(r.code).toUpperCase() === cur))) throw new Error('NBS lista je nepotpuna.');
  const rates = entries.map((r) => {
    const cur = String(r.code).toUpperCase();
    const date = String(r.date || '').slice(0, 10);
    const mid = Number(r.exchange_middle) / (Number(r.parity) || 1);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(mid) || mid <= 0) throw new Error('NBS kurs nije ispravan.');
    return { id: cur + '|' + date, cur, date, mid, src: 'nbs' };
  });
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('moje-finansije', 1);
    request.onupgradeneeded = () => {
      const stores = { tx: 'id', accounts: 'id', deposits: 'id', jobs: 'id', vehicles: 'id', fuel: 'id', rates: 'id', kv: 'k', snapshots: 'id' };
      for (const [name, keyPath] of Object.entries(stores)) if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  await new Promise((resolve, reject) => {
    const tx = db.transaction(['rates', 'kv'], 'readwrite');
    for (const rate of rates) tx.objectStore('rates').put(rate);
    tx.objectStore('kv').put({ k: 'rateMeta', v: { lastOk: new Date().toISOString(), lastAttempt: new Date().toISOString(), lastRateDate: rates[0].date, failed: false, provider: 'NBS · Kurs API' } });
    tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error);
  });
  db.close();
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: 'rates-updated' });
}
