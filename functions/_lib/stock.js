// Inventario por lotes de los productos a pedido (lienzos): baja con los pedidos reales del panel y se repone así:
//  - cada sábado (hora de Lima) se suman `repone` unidades, sin pasar de `tope`;
//  - si en algún momento llega a `minimo` (5) o menos, se suman `repone` de inmediato.
// Todos los visitantes ven el mismo número y nunca salta sin motivo.
export const STOCK = {
  "lienzo-el-amor-de-cristo": { desde: "2026-12-03", inicial: 19, repone: 20, tope: 40, minimo: 5 },
};

const LIMA_MS = 5 * 3600 * 1000; // Lima es UTC-5 todo el año
const diaLima = iso => `${iso}T00:00:00-05:00`;

// Sábados 00:00 de Lima (en ms UTC) entre dos instantes
function sabados(desdeMs, hastaMs) {
  const out = [], d = new Date(desdeMs - LIMA_MS); // reloj de Lima expresado en UTC
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7)); // próximo sábado estrictamente después del inicio
  for (let t = d.getTime() + LIMA_MS; t <= hastaMs; t += 7 * 864e5) out.push(t);
  return out;
}

// ventas: [{ t: ms UTC, qty }] — devuelve las unidades disponibles ahora
export function calcularStock(cfg, ventas, ahora = Date.now()) {
  const ini = Date.parse(diaLima(cfg.desde));
  const ev = [
    ...sabados(ini, ahora).map(t => ({ t, tipo: "sabado" })),
    ...ventas.filter(v => v.t >= ini && v.t <= ahora).map(v => ({ t: v.t, tipo: "venta", qty: v.qty })),
  ].sort((a, b) => a.t - b.t || (a.tipo === "sabado" ? -1 : 1));
  let n = cfg.inicial;
  for (const e of ev) {
    if (e.tipo === "sabado") n = Math.max(n, Math.min(n + cfg.repone, cfg.tope));
    else { n -= e.qty; while (n <= (cfg.minimo || 0)) n += cfg.repone; }
  }
  return n;
}

// Fechas de SQLite (datetime('now') = UTC, «YYYY-MM-DD HH:MM:SS») a ms
export const msDeSqlite = s => Date.parse(String(s).replace(" ", "T") + "Z");
