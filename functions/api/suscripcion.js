// POST /api/suscripcion — correo del formulario «Suscríbete a nuestra red de clientes» (página experimental /lienzo/).
// La tabla se crea sola la primera vez; los suscriptores se ven en el panel (Marketing → Análisis).
import { json, error, txt, mismoOrigen, sinDB } from "../_lib/comun.js";

const TABLA_SUSCRIPTORES = `CREATE TABLE IF NOT EXISTS suscriptores (
  correo  TEXT PRIMARY KEY,
  fecha   TEXT NOT NULL DEFAULT (datetime('now')),
  pagina  TEXT, fuente TEXT, campana TEXT
)`;
const CORREO_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[a-z]{2,24}$/i;

export async function onRequestPost({ request, env }) {
  if (sinDB(env)) return error("Base de datos no configurada", 503);
  if (!mismoOrigen(request)) return error("Origen no permitido", 403);
  let d;
  try { d = await request.json(); } catch { return error("JSON inválido"); }
  const correo = (txt(d.correo, 254) || "").toLowerCase();
  if (!CORREO_RE.test(correo)) return error("Correo inválido");
  const o = d.origen || {};
  try {
    await env.DB.prepare(TABLA_SUSCRIPTORES).run();
    await env.DB.prepare("INSERT OR IGNORE INTO suscriptores (correo, pagina, fuente, campana) VALUES (?1, ?2, ?3, ?4)")
      .bind(correo, txt(d.pagina, 200), txt(o.utm_source, 80), txt(o.utm_campaign, 120)).run();
  } catch { return error("No se pudo guardar", 500); }
  return json({ ok: true });
}
