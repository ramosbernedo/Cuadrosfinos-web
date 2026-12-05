// GET /media/<slug>/<archivo> — imágenes subidas o generadas desde el panel (guardadas en D1).
export async function onRequestGet({ request, env, params }) {
  const clave = (params.clave || []).join("/");
  if (!/^[a-z0-9-]+\/[a-z0-9.-]+$/.test(clave) || !env.DB) return new Response("No encontrado", { status: 404 });
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;
  let r = await env.DB.prepare("SELECT tipo, datos FROM media WHERE clave = ?1").bind(clave).first();
  if (!r) r = await porPartes(env, clave);
  if (!r) return new Response("No encontrado", { status: 404 });
  const res = new Response(new Uint8Array(r.datos), { headers: { "content-type": r.tipo, "cache-control": "public, max-age=31536000, immutable" } });
  await cache.put(request, res.clone()).catch(() => {});
  return res;
}

// Imágenes subidas desde fuera del panel (tools/redes.py, por la API de D1): llegan en trozos de ~40 KB porque cada consulta tiene un tope de tamaño.
async function porPartes(env, clave) {
  try {
    const rs = await env.DB.prepare("SELECT tipo, datos FROM media_partes WHERE clave = ?1 ORDER BY n").bind(clave).all();
    if (!rs.results.length) return null;
    const partes = rs.results.map(x => new Uint8Array(x.datos)), datos = new Uint8Array(partes.reduce((t, p) => t + p.length, 0));
    let i = 0; for (const p of partes) { datos.set(p, i); i += p.length; }
    return { tipo: rs.results[0].tipo, datos };
  } catch { return null; }
}
