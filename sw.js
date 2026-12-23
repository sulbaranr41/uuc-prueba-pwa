/* Offline cache for public app-shell only. Never intercept or store private API responses. */
const VERSION = 'uuc-public-shell-chat4-qa-v1';
const ASSETS = ['./','./index.html','./styles.css','./app.js','./academia-publica.mjs','./manifest.webmanifest','./icons/icon-192.png','./icons/icon-512.png'];
self.addEventListener('install',event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate',event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('uuc-public-shell-') && key !== VERSION).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch',event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const url = new URL(req.url);
  if (url.search || req.headers.has('Authorization')) return;
  if (!ASSETS.some(path => new URL(path,self.registration.scope).pathname === url.pathname)) return;
  event.respondWith(caches.open(VERSION).then(cache=>cache.match(req)).then(cached => cached || fetch(req)));
});

