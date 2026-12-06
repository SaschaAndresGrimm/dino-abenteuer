// Offline support. The app is served from ONE cache snapshot (cache first), so a launch never mixes old and new files.
// A new release has a new cache name (stamped by the deploy workflow); its service worker precaches everything
// (all or nothing), then takes over, and the page reloads itself at a quiet moment (the start card).
const CACHE = 'dino-abenteuer-dev'; // the deploy workflow replaces this with 'dino-abenteuer-<commit>'
const FILES = ['./', 'index.html', 'js/core.js', 'js/art.js', 'js/helpers.js', 'js/characters.js', 'js/audio.js', 'js/levels.js', 'js/world.js', 'js/enemies.js', 'js/boss.js', 'js/gadgets.js', 'js/input.js', 'js/play.js', 'js/draw.js', 'js/looks.js', 'js/props.js', 'js/fortart.js', 'js/story.js', 'js/music.js', 'js/mapart.js', 'js/map.js', 'js/main.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }))
      .then(hit => hit || fetch(e.request))
      .catch(() => e.request.mode === 'navigate' ? caches.match('index.html') : Response.error())
  );
});
