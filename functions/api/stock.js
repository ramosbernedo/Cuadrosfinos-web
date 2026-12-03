// GET /api/stock?p=<producto> — unidades disponibles del lote (ver functions/_lib/stock.js).
import { json, error, sinDB } from "../_lib/comun.js";
import { STOCK, calcularStock, msDeSqlite } from "../_lib/stock.js";

export async function onRequestGet({ request, env }) {
  const p = new URL(request.url).searchParams.get("p") || "";
  const cfg = STOCK[p];
  if (!cfg) return error("Producto sin inventario", 404);
  if (sinDB(env)) return error("Base de datos no configurada", 503);
  let filas;
  try {
    filas = (await env.DB.prepare(`SELECT creado, items FROM pedidos WHERE estado != 'cancelado' AND creado >= ?1 AND items LIKE ?2`)
      .bind(cfg.desde, `%"${p}-%`).all()).results;
  } catch { return error("No se pudo calcular", 500); }
  const ventas = [];
  for (const f of filas) {
    let items = [];
    try { items = JSON.parse(f.items); } catch {}
    const qty = items.filter(i => String(i.s || "").startsWith(p + "-")).reduce((a, i) => a + (Number(i.qty) || 0), 0);
    if (qty > 0) ventas.push({ t: msDeSqlite(f.creado), qty });
  }
  return json({ ok: true, stock: calcularStock(cfg, ventas) }, 200, { "cache-control": "public, max-age=20" });
}
