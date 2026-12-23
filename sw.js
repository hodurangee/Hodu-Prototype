/* 홈 화면에 추가했을 때 인터넷 없이도 실행되게 한다.
 * VERSION과 FILES는 tools/build-web.js가 채운다. 파일이 바뀌면 VERSION도 바뀌어 새로 내려받는다. */
'use strict';
const VERSION = 'dev';
const FILES = [];
const CACHE = 'hodu-screws-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('hodu-screws-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((hit) => hit || fetch(e.request)));
});
