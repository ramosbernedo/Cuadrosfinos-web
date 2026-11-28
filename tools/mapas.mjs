// Genera los mapas listos de «Tu ciudad» (mapas/<slug>.json) y el índice de sugerencias (mapas/indice.json).
// Los lugares de esta lista salen al instante en la web; el resto se arma en vivo con /api/mapa.
//
//   node tools/mapas.mjs            → genera solo los que faltan
//   node tools/mapas.mjs --todo     → vuelve a generar todos
//   node tools/mapas.mjs Miraflores → solo los que contengan ese texto
//
// Pide los mapas de a uno, con pausas, para no saturar los servidores gratuitos de OpenStreetMap.
import fs from "fs"; import path from "path"; import { fileURLToPath } from "url";
import { armarMapa } from "../mapa.js";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(RAIZ, "mapas");
const UA = { "User-Agent": "CuadrosFinos/1.0 (+https://cuadrosfinos.plantify.pe)" };

// [nombre que se muestra, búsqueda en OpenStreetMap, otras formas de escribirlo]
const LIMA = ["Ancón", "Ate", "Barranco", "Breña", "Carabayllo", "Chaclacayo", "Chorrillos", "Cieneguilla", "Comas", "El Agustino",
  "Independencia", "Jesús María", "La Molina", "La Victoria", "Lince", "Los Olivos", "Lurigancho", "Lurín", "Magdalena del Mar", "Miraflores",
  "Pachacámac", "Pucusana", "Pueblo Libre", "Puente Piedra", "Punta Hermosa", "Punta Negra", "Rímac", "San Bartolo", "San Borja", "San Isidro",
  "San Juan de Lurigancho", "San Juan de Miraflores", "San Luis", "San Martín de Porres", "San Miguel", "Santa Anita", "Santa María del Mar",
  "Santa Rosa", "Santiago de Surco", "Surquillo", "Villa El Salvador", "Villa María del Triunfo"];
const ALIAS_LIMA = { "Santiago de Surco": ["Surco"], "San Juan de Lurigancho": ["SJL"], "San Juan de Miraflores": ["SJM"], "San Martín de Porres": ["SMP"],
  "Magdalena del Mar": ["Magdalena"], "Villa El Salvador": ["VES"], "Villa María del Triunfo": ["VMT"], "Lurigancho": ["Chosica", "Lurigancho-Chosica"] };
// Balnearios: el distrito es casi todo desierto; se dibuja el pueblo (punto del distrito, sin límite)
const BALNEARIO = { "Punta Hermosa": "~R1944789", "Punta Negra": "~R1944790", "San Bartolo": "~R1944800", "Santa María del Mar": "~R1944839", "Pucusana": "~R1944787" };
const CALLAO = ["Callao", "Bellavista", "La Perla", "La Punta", "Carmen de la Legua", "Ventanilla"];
const PERU = ["Arequipa", "Cusco", "Trujillo", "Chiclayo", "Piura", "Iquitos", "Huancayo", "Tacna", "Puno", "Ica", "Cajamarca", "Chimbote",
  "Ayacucho", "Huánuco", "Pucallpa", "Tarapoto", "Juliaca", "Huaraz", "Tumbes", "Moquegua", "Puerto Maldonado", "Chachapoyas", "Abancay",
  "Huancavelica", "Cerro de Pasco", "Moyobamba"];
const ALIAS_PERU = { Cusco: ["Cuzco"] };
const MUNDO = [["París", "Paris, Francia", ["Paris"]], ["Madrid", "Madrid, España"], ["Barcelona", "Barcelona, España"], ["Roma", "Roma, Italia", ["Rome"]],
  ["Londres", "N107775", ["London"]], ["Nueva York", "Manhattan, New York", ["New York", "NY", "Manhattan"]], ["Miami", "Miami, Florida"],
  ["Buenos Aires", "Buenos Aires, Argentina"], ["Santiago de Chile", "Santiago, Chile"], ["Bogotá", "Bogotá, Colombia"], ["Ciudad de México", "Cuauhtémoc, Ciudad de México", ["CDMX", "Mexico DF", "México DF"]]];

const LUGARES = [
  ["Lima", "Lima, Perú", ["Lima Metropolitana", "Lima, Peru"]],
  ["Cercado de Lima", "R1944756", ["Cercado"]],
  ...LIMA.map(d => [d + ", Lima", BALNEARIO[d] || d + ", Lima, Perú", [d, ...(ALIAS_LIMA[d] || [])]]),
  ...CALLAO.map(d => [d === "Callao" ? "Callao" : d + ", Callao", (d === "Callao" ? "Callao, Callao" : d + ", Callao") + ", Perú", d === "Callao" ? [] : [d]]),
  ...PERU.map(c => [c, c + ", Perú", ALIAS_PERU[c] || []]),
  ...MUNDO.map(([n, q, a = []]) => [n, q, a]),
];

const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s*,\s*/g, ", ").replace(/\s+/g, " ").trim();
const slug = s => norm(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const espera = ms => new Promise(r => setTimeout(r, ms));

// Formas de escribir cada lugar → la misma clave (con y sin «, Perú»)
function claves(nombre, alias, pais) {
  const ks = new Set();
  for (const base of [nombre, ...alias]) { const b = norm(base); ks.add(b); if (pais) ks.add(b + ", " + norm(pais)); if (pais === "Perú") ks.add(b + ", peru"); }
  return [...ks];
}

const args = process.argv.slice(2), todo = args.includes("--todo"), filtro = args.filter(a => !a.startsWith("--")).map(norm);
fs.mkdirSync(DIR, { recursive: true });
const viejo = fs.existsSync(path.join(DIR, "indice.json")) ? JSON.parse(fs.readFileSync(path.join(DIR, "indice.json"), "utf8")) : [];
const indice = new Map(viejo.map(e => [e.s, e]));
const fallas = [];

for (const [nombre, q, alias] of LUGARES) {
  const s = slug(nombre), archivo = path.join(DIR, s + ".json");
  if (filtro.length && !filtro.some(f => norm(nombre).includes(f))) continue;
  if (!todo && !filtro.length && fs.existsSync(archivo) && indice.has(s)) continue;
  let hecho = false;
  for (let intento = 1; intento <= 3 && !hecho; intento++) {
    const t0 = Date.now();
    try {
      const m = await armarMapa(q, UA);
      const pais = m.pais || "";
      fs.writeFileSync(archivo, JSON.stringify({ ok: true, lat: +m.lat.toFixed(5), lon: +m.lon.toFixed(5), nombre: m.nombre, pais, svg: m.svg }));
      indice.set(s, { n: nombre, s, k: claves(nombre, alias, pais) });
      console.log(`✓ ${nombre} → ${m.nombre} (${m.tipo}${m.delimitado ? ", delimitado" : ""}) · ${(m.svg.length / 1024).toFixed(0)} KB · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      hecho = true;
    } catch (e) {
      console.log(`✗ ${nombre} intento ${intento}: ${e.errors ? e.errors.map(x => x.message).join(" / ") : e.message}`);
      await espera(20000 * intento);
    }
  }
  if (!hecho) fallas.push(nombre);
  // Índice guardado tras cada mapa: si se corta, lo hecho no se pierde
  fs.writeFileSync(path.join(DIR, "indice.json"), JSON.stringify([...indice.values()].sort((a, b) => LUGARES.findIndex(l => slug(l[0]) === a.s) - LUGARES.findIndex(l => slug(l[0]) === b.s))));
  await espera(6000);
}
console.log(fallas.length ? "Faltaron: " + fallas.join(", ") : "Listo: " + indice.size + " mapas");
