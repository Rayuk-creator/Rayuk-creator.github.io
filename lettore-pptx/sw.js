/* Lettore PPTX – service worker: funzionamento offline e ricezione dei file condivisi */
const V = 'lettore-pptx-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icona-192.png', './icona-512.png', './icona-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('lettore-pptx-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);

  // «Condividi → Lettore PPTX»: il file arriva qui, lo teniamo da parte e apriamo l'app
  if (req.method === 'POST' && url.pathname.endsWith('/condividi')) {
    e.respondWith((async () => {
      try {
        const fd = await req.formData(), f = fd.get('file');
        if (f && f.size) {
          const c = await caches.open('lettore-condiviso');
          await c.put('file', new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'presentazione.pptx') } }));
        }
      } catch (err) {}
      return Response.redirect('./?condiviso=1', 303);
    })());
    return;
  }

  if (req.method !== 'GET' || url.origin !== location.origin) return;

  // Prima dalla memoria (subito, anche offline), poi aggiorna in sottofondo per la prossima apertura
  e.respondWith((async () => {
    const c = await caches.open(V);
    const key = req.mode === 'navigate' ? './' : req;
    const hit = await c.match(key, { ignoreSearch: true });
    const net = fetch(req).then(r => { if (r.ok && r.type === 'basic') c.put(key, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || Response.error();
  })());
});
