// sw.js – Service Worker: legt alle App-Dateien in den Cache (Offline-Betrieb) und aktualisiert sauber.
//
// Ablauf bei einem Update:
//  1. Der Browser erkennt, dass sw.js oder js/version.js neu ist und installiert den neuen Worker im Hintergrund
//     (neuer Cache "wurftagebuch-v<Version>").
//  2. Der neue Worker WARTET – die laufende App bleibt unverändert.
//  3. Die App zeigt „Neue Version verfügbar – neu laden“. Tippt man darauf, schickt sie SKIP_WAITING,
//     der neue Worker übernimmt, alte Caches werden gelöscht, die Seite lädt neu.
// Nutzerdaten liegen in IndexedDB und werden von all dem nicht berührt.

importScripts('js/version.js');
const CACHE = 'wurftagebuch-v' + self.APP_VERSION;

// Diese Liste pflegt `node tools/update-sw.mjs` automatisch.
// <ASSETS>
const ASSETS = [
  './',
  'index.html',
  'css/base.css',
  'css/components.css',
  'css/views.css',
  'icons/icon-120.png',
  'icons/icon-152.png',
  'icons/icon-167.png',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-32.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/icon.svg',
  'js/app.js',
  'js/confetti.js',
  'js/db.js',
  'js/export.js',
  'js/format.js',
  'js/meta.js',
  'js/state.js',
  'js/stats.js',
  'js/timer.js',
  'js/ui.js',
  'js/vendor/chart.umd.js',
  'js/version.js',
  'js/views/calendar.js',
  'js/views/competition.js',
  'js/views/day.js',
  'js/views/exerciseEditors.js',
  'js/views/library.js',
  'js/views/picker.js',
  'js/views/session.js',
  'js/views/settings.js',
  'js/views/stats.js',
  'js/views/templates.js',
  'js/views/today.js',
  'manifest.json',
];
// </ASSETS>

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache =>
      // cache: 'reload' umgeht den HTTP-Cache von GitHub Pages, damit wirklich die neuen Dateien gespeichert werden
      Promise.all(ASSETS.map(url => cache.add(new Request(url, { cache: 'reload' })))))
  );
  // Kein skipWaiting() hier: der Nutzer entscheidet über den Hinweis in der App.
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('wurftagebuch-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).catch(() =>
      req.mode === 'navigate' ? caches.match('index.html') : Response.error()))
  );
});
