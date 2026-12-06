// Service worker próprio e pequeno. Cache-first dos arquivos com hash; navegação cai no index offline.
// Atualização: o novo SW instala e ESPERA; o app mostra "Nova versão disponível — Atualizar" e manda SKIP_WAITING.
const V = 'prumo-__VERSION__'
const FILES = __FILES__
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(FILES))))
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('prumo-') && k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting() })
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url)
  if (r.method !== 'GET' || u.origin !== location.origin) return
  if (r.mode === 'navigate') return e.respondWith(fetch(r).catch(() => caches.match('/').then((m) => m || caches.match('/index.html'))))
  e.respondWith(caches.match(r).then((m) => m || fetch(r)))
})
