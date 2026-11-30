/* Cuadros Finos — service worker: si se va internet, la web sigue mostrando lo que ya viste.
   - Páginas y data.js: primero la red (siempre lo último); sin red, la copia guardada o /sin-conexion/.
   - CSS, JS e imágenes: lo guardado al instante y se actualiza por detrás.
   - Nunca toca /api/, /admin/ ni /panel. */
const V = "cf-v1";
const BASE = ["/", "/sin-conexion/", "/styles.css", "/app.js", "/data.js", "/personaliza.js", "/medicion.js", "/img/marca/logo-blanco.svg", "/img/favicon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(V).then(c => Promise.allSettled(BASE.map(u => c.add(u)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const guardar = (req, res) => { if (res && res.ok && res.type === "basic") { const copia = res.clone(); caches.open(V).then(c => c.put(req, copia)); } return res; };

self.addEventListener("fetch", e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== "GET" || u.origin !== location.origin || /^\/(api|admin|panel|media)\b/.test(u.pathname)) return;
  const pagina = req.mode === "navigate" || req.destination === "document";
  if (pagina || u.pathname === "/data.js") {
    e.respondWith(fetch(req).then(r => guardar(req, r)).catch(async () =>
      (await caches.match(req, { ignoreSearch: !pagina })) || (await caches.match(u.pathname)) || (pagina ? caches.match("/sin-conexion/") : Response.error())));
    return;
  }
  if (/\.(css|js|webp|png|jpg|svg|json|glb|woff2?)$/.test(u.pathname)) {
    e.respondWith(caches.match(req).then(hit => { const red = fetch(req).then(r => guardar(req, r)).catch(() => hit); return hit || red; }));
  }
});
