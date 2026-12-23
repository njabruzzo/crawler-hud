/* Crawler HUD — offline support.
 * Bump VERSION whenever you upload changed files, so phones pick up the update.
 */
const VERSION = 'hud-v63';
const SHELL = [
  './', 'index.html', 'styles.css', 'config.js', 'vendor/supabase.js',
  'data.js', 'rules.js', 'classes-data.js', 'pm-classes-data.js', 'classrules.js', 'races-data.js', 'pm-races-data.js', 'racerules.js', 'avatars.js', 'equipment.js', 'lootkit.js', 'inbox.js', 'store.js', 'ui.js', 'wizard.js', 'sheet.js', 'actions.js', 'rolls.js', 'gear.js', 'modes.js', 'loot.js', 'classes.js', 'classtree.js', 'races.js', 'levelup.js', 'gifts.js', 'attacks.js', 'app.js',
  'manifest.webmanifest',
  // Photo portraits offered in the picker; the older painted ones are cached the first time a crawler shows one
  ...Array.from({ length: 150 }, (_, i) => `portraits/pp${String(i + 1).padStart(3, '0')}.webp`),
  ...Array.from({ length: 100 }, (_, i) => `portraits/pa${String(i + 1).padStart(3, '0')}.webp`), 'bg/floor-01-d.webp', 'bg/floor-01-m.webp', 'bg/floor-02-d.webp', 'bg/floor-02-m.webp', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  'fonts/sairaxc-700.woff2', 'fonts/sairaxc-800.woff2', 'fonts/sairac-600.woff2', 'fonts/sairac-700.woff2', 'fonts/fira-400.woff2', 'fonts/fira-400i.woff2', 'fonts/fira-500.woff2', 'fonts/fira-700.woff2', 'fonts/bangers-400.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Supabase calls go straight to the network
  if (url.pathname.includes('/videos/')) return; // the tutorials stream; never kept offline
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : undefined)))
  );
});
