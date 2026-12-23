/* Crawler HUD — offline support.
 * Bump VERSION whenever you upload changed files, so phones pick up the update.
 */
const VERSION = 'hud-v64';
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
  // Code always comes fresh from the server, all or nothing. Pictures and fonts never change under the same name, so
  // they're copied from the version already on the phone: an update takes seconds, not a few hundred downloads.
  const still = (u) => /^(portraits|bg|icons|fonts)\//.test(u);
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(SHELL.filter((u) => !still(u)).map((u) => new Request(u, { cache: 'reload' })));
    await Promise.all(SHELL.filter(still).map(async (u) => { const old = await caches.match(u); if (old) await c.put(u, old); }));
    await self.skipWaiting();
    const have = new Set((await c.keys()).map((r) => r.url));
    for (const u of SHELL.filter(still)) if (!have.has(new URL(u, self.location).href)) await c.add(u).catch(() => {}); // the rest, one by one
  })());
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
