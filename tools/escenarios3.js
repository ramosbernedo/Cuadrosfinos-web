/* Tercera tanda: 100 escenarios desde ángulos que las dos anteriores no cubrieron:
   «Tu ciudad», filtros y enlaces, ficha a fondo, teclado y lector de pantalla,
   rendimiento y peso, servidor y seguridad, datos/feeds/panel.
   Uso:  python3 -m http.server 8765 &  node tools/escenarios3.js  [--json salida.json]  */
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), BASE = process.env.BASE || "http://localhost:8765";
const PHONE = devices["iPhone 13"], DESK = { viewport: { width: 1366, height: 800 } };
const CAT = (() => { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "data.js"), "utf8"))(w); return w.CATALOGO; })();
const PRODS = CAT.productos, BY = Object.fromEntries(PRODS.map(x => [x.s, x]));
const leer = f => fs.readFileSync(path.join(ROOT, f), "utf8");
const existe = f => fs.existsSync(path.join(ROOT, f.replace(/^\//, "").split(/[?#]/)[0]));
const kb = f => fs.statSync(path.join(ROOT, f)).size / 1024;
const PAGINAS = [];
(function walk(d) { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (/^(\.git|node_modules|tools|functions|admin|vendor|_plantilla)$/.test(f)) continue;
  if (fs.statSync(p).isDirectory()) walk(p); else if (f === "index.html" || f === "404.html") PAGINAS.push(p); } })(ROOT);
const urlDe = p => "/" + path.relative(ROOT, p).replace(/index\.html$/, "").replace(/\\/g, "/");
const texto = h => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&[a-z]+;/g, " ").replace(/\s+/g, " ");
const FICHAS = PAGINAS.filter(p => /[\\/]cuadro[\\/]/.test(p));
const INDICE = JSON.parse(leer("mapas/indice.json"));
const PERS = PRODS.filter(x => x.p);

let browser;
async function page(dev = PHONE, { storage, offline, bloquear } = {}) {
  const ctx = await browser.newContext({ ...dev, deviceScaleFactor: 1 });
  await ctx.route(/wa\.me|facebook\.com|googletagmanager|clarity|openstreetmap|overpass|nominatim/, r => r.abort());
  if (bloquear) await ctx.route(bloquear, r => r.abort());
  const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !/net::|Failed to load|ERR_/.test(m.text())) p.errs.push("consola: " + m.text().slice(0, 120)); });
  if (storage) { await p.goto(BASE + "/404.html"); await p.evaluate(s => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))), storage); }
  if (offline) await ctx.setOffline(true);
  p.ctx = ctx; return p;
}
const go = async (p, url) => { await p.goto(BASE + url, { waitUntil: "load" }); await p.waitForTimeout(300); };
const msgOf = href => { try { return decodeURIComponent(new URL(href).searchParams.get("text") || ""); } catch { return ""; } };

const R = []; let N = 1, GRUPO = "";
async function esc(quien, objetivo, fn) {
  const r = { id: N++, grupo: GRUPO, quien, objetivo, friccion: [], ok: [], metricas: {} };
  const t0 = Date.now();
  try { await fn(r); } catch (e) { r.friccion.push("Se trabó: " + String(e.message).split("\n")[0].slice(0, 160)); }
  r.metricas.ms = Date.now() - t0; R.push(r);
  process.stdout.write(`${r.friccion.length ? "✗" : "✓"} ${String(r.id).padStart(3)} ${quien} — ${objetivo}${r.friccion.length ? "\n      · " + r.friccion.join("\n      · ") : ""}\n`);
}
const F = (r, cond, msg) => { if (cond) r.friccion.push(msg); else r.ok.push(msg); };
const sinErr = (r, p) => F(r, p.errs.length, "Errores: " + p.errs.slice(0, 3).join(" | "));
const grupo = g => { GRUPO = g; console.log(`\n── ${g} ──`); };
const lista = (a, n = 5) => a.slice(0, n).join(", ") + (a.length > n ? ` y ${a.length - n} más` : "");

(async () => {
  browser = await chromium.launch();

  /* ================= A. Tu ciudad y personalizados (15) ================= */
  grupo("Tu ciudad y personalizados");
  const ciudad = async (p, lugar, ms = 1500) => { await go(p, "/cuadro/tu-ciudad/"); const i = p.locator("#pFieldList input").first(); await i.fill(lugar); await i.dispatchEvent("input"); await p.waitForTimeout(ms); };
  const svgCiudad = p => p.evaluate(() => (document.querySelector("#pStage svg, #pPhoto svg, #pdRoot svg") || {}).outerHTML || "");

  await esc("Limeño escribe «Miraflores, Lima»", "el mapa listo aparece en menos de 2 s", async r => {
    const p = await page(); const t = Date.now(); await ciudad(p, "Miraflores, Lima", 1800);
    const s = await svgCiudad(p); r.metricas.ms_mapa = Date.now() - t; F(r, !/<path[^>]+d="M/.test(s) || /Dibujando/.test(s), "No se dibujaron las calles a tiempo"); sinErr(r, p); await p.ctx.close(); });
  await esc("Escribe «miraflores» sin tilde ni ciudad", "igual encuentra un mapa listo", async r => {
    const k = INDICE.some(e => e.k.includes("miraflores")); F(r, !k, "«miraflores» solo no está entre las claves de los mapas listos"); });
  await esc("Escribe «Cusco» o «Cuzco»", "ambas formas encuentran el mapa", async r => {
    const ks = INDICE.flatMap(e => e.k); F(r, !ks.includes("cusco"), "Falta «cusco»"); F(r, !ks.includes("cuzco"), "Falta «cuzco» (forma antigua muy usada)"); });
  await esc("Lee la descripción del producto", "el número de ciudades coincide con los mapas listos", async r => {
    const f = BY["tu-ciudad"].f || ""; const n = +(f.match(/\d+/) || [0])[0];
    F(r, n && n > INDICE.length, `Dice «${f}» pero hay ${INDICE.length} mapas listos`); });
  await esc("Abre el desplegable de sugerencias", "aparecen los lugares con mapa listo", async r => {
    const p = await page(DESK); await go(p, "/cuadro/tu-ciudad/"); await p.waitForTimeout(600);
    const n = await p.$$eval("#pSug option", o => o.length).catch(() => 0); F(r, n < INDICE.length, `El autocompletado tiene ${n} de ${INDICE.length} lugares`); await p.ctx.close(); });
  await esc("Sin internet escribe su ciudad", "ve un aviso claro (no se queda «dibujando» para siempre)", async r => {
    const p = await page(PHONE, { bloquear: /\/mapas\/|\/api\/mapa|\/mapa\.js/ }); await ciudad(p, "Pueblo Inventado Xyz", 2500);
    const t = await p.evaluate(() => document.body.innerText); F(r, /Dibujando las calles/.test(t) && !/WhatsApp|No encontramos/.test(t), "Sigue «Dibujando» sin decir qué pasa");
    sinErr(r, p); await p.ctx.close(); });
  await esc("Pide Tu ciudad con mapa listo", "el mensaje lleva las coordenadas para imprimir lo mismo", async r => {
    const p = await page(); await ciudad(p, "Arequipa", 1800); const m = msgOf(await p.getAttribute("#pWa", "href"));
    F(r, !/Ubicación del mapa.*-16\.\d+/s.test(m), "El mensaje no lleva la ubicación del mapa"); F(r, !/Arequipa/.test(m), "El mensaje no lleva el lugar"); await p.ctx.close(); });
  await esc("Cambia de ciudad rápido (Lima → Cusco)", "queda el mapa de la última que escribió", async r => {
    const p = await page(); await go(p, "/cuadro/tu-ciudad/"); const i = p.locator("#pFieldList input").first();
    await i.fill("Lima"); await i.dispatchEvent("input"); await p.waitForTimeout(100); await i.fill("Cusco"); await i.dispatchEvent("input"); await p.waitForTimeout(2000);
    const m = msgOf(await p.getAttribute("#pWa", "href")); F(r, /\(Lima\)/.test(m), "Quedó el mapa de Lima"); F(r, !/Cusco/.test(m), "El mensaje no dice Cusco"); await p.ctx.close(); });
  await esc("Todos los mapas listos", "cada archivo del índice existe y trae calles", async r => {
    const malos = INDICE.filter(e => { try { const j = JSON.parse(leer("mapas/" + e.s + ".json")); return !j.ok || (j.svg || "").length < 2000; } catch { return true; } }).map(e => e.s);
    F(r, malos.length, "Mapas vacíos o faltantes: " + lista(malos)); });
  await esc("Mapas listos pesan poco en 4G", "ninguno pasa de 150 KB comprimido (como lo envía Cloudflare)", async r => {
    const gz = s => require("zlib").gzipSync(fs.readFileSync(path.join(ROOT, "mapas/" + s + ".json"))).length / 1024;
    const pes = INDICE.map(e => [e.s, gz(e.s)]).filter(([, k]) => k > 150).map(([s, k]) => `${s} ${k | 0} KB`);
    r.metricas.max_kb = Math.max(...INDICE.map(e => gz(e.s))) | 0; F(r, pes.length, "Pesados: " + lista(pes)); });
  await esc("Archivos de mapas sueltos", "no hay mapas que no estén en el índice", async r => {
    const en = new Set(INDICE.map(e => e.s)); const sobran = fs.readdirSync(path.join(ROOT, "mapas")).filter(f => f !== "indice.json" && !en.has(f.replace(/\.json$/, "")));
    F(r, sobran.length, "Sobran: " + lista(sobran)); });
  for (const x of PERS.slice(0, 4)) await esc(`Personaliza «${x.n}» con texto largo`, "la vista previa no se sale del cuadro", async r => {
    const p = await page(); await go(p, "/cuadro/" + x.s + "/");
    for (const i of await p.$$("#pFieldList input")) await i.fill("Wwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwwww").catch(() => {});
    await p.waitForTimeout(400);
    const sale = await p.evaluate(() => { const s = document.querySelector("#pStage svg, #pPhoto svg"); if (!s) return false; const b = s.getBoundingClientRect();
      return [...s.querySelectorAll("text")].some(t => { const c = t.getBoundingClientRect(); return c.width && (c.left < b.left - 2 || c.right > b.right + 2); }); });
    F(r, sale, "El texto se sale del cuadro"); sinErr(r, p); await p.ctx.close(); });
  await esc("Escribe en un personalizado y vuelve mañana", "lo que escribió sigue ahí", async r => {
    const x = PERS.find(y => y.s !== "tu-ciudad"); const p = await page(); await go(p, "/cuadro/" + x.s + "/");
    await p.locator("#pFieldList input").first().fill("Familia Quispe"); await p.locator("#pFieldList input").first().dispatchEvent("input"); await p.waitForTimeout(300);
    await go(p, "/cuadro/" + x.s + "/"); const v = await p.locator("#pFieldList input").first().inputValue(); F(r, v !== "Familia Quispe", "Se borró lo que escribió"); await p.ctx.close(); });

  /* ================= B. Filtros, orden y enlaces (15) ================= */
  grupo("Filtros, orden y enlaces");
  const cuenta = p => p.$$eval("#grid .card", c => c.filter(e => e.offsetParent).length);
  await esc("Filtra por sala", "todo lo que ve es para sala", async r => {
    const p = await page(DESK); await go(p, "/?amb=sala#catalogo"); const ss = await p.$$eval("#grid .card a[href^='/cuadro/']", a => a.map(e => e.getAttribute("href").split("/")[2]));
    const no = ss.filter(s => BY[s] && !BY[s].a.includes("sala")); F(r, !ss.length, "No hay cuadros"); F(r, no.length, "No son para sala: " + lista(no)); await p.ctx.close(); });
  await esc("Comparte un enlace con filtro", "el filtro llega en la URL y se aplica al abrir", async r => {
    const p = await page(DESK); await go(p, "/#catalogo"); await p.click("#roomFilters [data-room='oficina']").catch(() => p.click("#filtersToggle").then(() => p.click("#roomFilters [data-room='oficina']")));
    await p.waitForTimeout(300); F(r, !/amb=oficina/.test(p.url()), "La URL no guarda el filtro"); await p.ctx.close(); });
  await esc("Ordena por precio menor", "los precios van de menor a mayor", async r => {
    const p = await page(DESK); await go(p, "/#catalogo"); const ops = await p.$$eval("#sort option", o => o.map(e => e.value)); const v = ops.find(o => /precio|asc|barato|menor/i.test(o));
    if (!v) { F(r, true, "No hay orden por precio: " + ops.join(", ")); return p.ctx.close(); }
    await p.selectOption("#sort", v); await p.waitForTimeout(300);
    const pr = await p.$$eval("#grid .card", c => c.filter(e => e.offsetParent).map(e => +((e.innerText.match(/S\/\s*([\d.,]+)/) || [0, "0"])[1].replace(/[.,]/g, ""))).filter(Boolean));
    F(r, pr.some((x, i) => i && x < pr[i - 1]), "Precios desordenados: " + pr.slice(0, 8).join(", ")); await p.ctx.close(); });
  await esc("Filtra y no hay resultados", "ve cómo salir (limpiar filtros)", async r => {
    const p = await page(DESK); await go(p, "/?q=zzzzqqq#catalogo"); const vis = await p.isVisible("#empty"); F(r, !vis, "No aparece el aviso de vacío");
    if (vis) { await p.click("#empty button, #clearFilters, #resetFilters").catch(() => {}); await p.waitForTimeout(300); F(r, (await cuenta(p)) < 10, "Limpiar no devuelve el catálogo"); } await p.ctx.close(); });
  await esc("Filtro y botón Atrás", "al volver de una ficha el filtro sigue", async r => {
    const p = await page(DESK); await go(p, "/?amb=dormitorio#catalogo"); await p.click("#grid .card a[href^='/cuadro/']"); await p.waitForTimeout(500);
    await p.goBack(); await p.waitForTimeout(500); F(r, !/amb=dormitorio/.test(p.url()), "Se perdió el filtro al volver"); await p.ctx.close(); });
  await esc("Busca con mayúsculas y tildes («LEÓN»)", "encuentra lo mismo que «leon»", async r => {
    const p = await page(DESK); await go(p, "/?q=LE%C3%93N#catalogo"); const a = await cuenta(p); await go(p, "/?q=leon#catalogo"); const b = await cuenta(p);
    F(r, !a || a !== b, `«LEÓN» da ${a} y «leon» da ${b}`); await p.ctx.close(); });
  await esc("Busca en plural («leones», «rosas»)", "encuentra algo", async r => {
    const p = await page(DESK); for (const q of ["leones", "virgenes", "cruces"]) { await go(p, "/?q=" + q + "#catalogo"); F(r, !(await cuenta(p)), `«${q}» no encuentra nada`); } await p.ctx.close(); });
  await esc("Busca con falta de ortografía («jesus», «virjen»)", "encuentra algo", async r => {
    const p = await page(DESK); for (const q of ["jesus", "virjen", "machupichu"]) { await go(p, "/?q=" + q + "#catalogo"); F(r, !(await cuenta(p)), `«${q}» no encuentra nada`); } await p.ctx.close(); });
  await esc("Busca sin espacios ni dobles letras («machupichu», «señordelosmilagros»)", "encuentra algo", async r => {
    const p = await page(DESK); for (const q of ["machupichu", "senordelosmilagros", "ultimacena"]) { await go(p, "/?q=" + q + "#catalogo"); F(r, !(await cuenta(p)), `«${q}» no encuentra nada`); } await p.ctx.close(); });
  await esc("Cada colección", "muestra solo sus cuadros y al menos 3", async r => {
    for (const c of CAT.colecciones) { const f = PAGINAS.find(p => urlDe(p) === "/" + (c.url || c.slug || "").replace(/^\/|\/$/g, "") + "/"); if (!f) continue;
      const n = (fs.readFileSync(f, "utf8").match(/href="\/cuadro\/[^"]+"/g) || []).length; F(r, n < 3, `${c.nombre || c.id}: ${n} cuadros`); } });
  await esc("Cada ambiente (sala, dormitorio…)", "tiene página con al menos 6 cuadros", async r => {
    for (const a of CAT.ambientes) { const f = PAGINAS.find(p => urlDe(p).includes("/cuadros-para-" + a.id)); if (!f) { F(r, true, "Sin página: " + a.id); continue; }
      const n = new Set(fs.readFileSync(f, "utf8").match(/\/cuadro\/[a-z0-9-]+\//g) || []).size; F(r, n < 6, `${a.id}: ${n} cuadros`); } });
  await esc("Toca «Ver más» en el catálogo", "aparecen más cuadros y el foco no salta arriba", async r => {
    const p = await page(); await go(p, "/#catalogo"); const a = await cuenta(p); if (!(await p.isVisible("#more"))) { r.ok.push("No hace falta"); return p.ctx.close(); }
    const y0 = await p.evaluate(() => scrollY); await p.click("#more"); await p.waitForTimeout(400); const b = await cuenta(p); const y1 = await p.evaluate(() => scrollY);
    F(r, b <= a, "No cargó más"); F(r, y1 < y0 - 200, "La pantalla saltó hacia arriba"); await p.ctx.close(); });
  await esc("Redirecciones viejas", "cada destino de _redirects existe", async r => {
    const malos = leer("_redirects").split("\n").map(l => l.trim().split(/\s+/)).filter(l => l.length >= 2 && !l[0].startsWith("#")).filter(([, d]) => !/^https?:/.test(d) && !existe(d.split("#")[0].replace(/\/$/, "/index.html") || "index.html")).map(l => l[1]);
    F(r, malos.length, "Destinos inexistentes: " + lista(malos)); });
  await esc("Escribe una dirección inventada", "ve la página 404 con buscador y catálogo", async r => {
    const h = leer("404.html"); F(r, !/openSearch|href="\/#catalogo"|href="\/"/.test(h), "La 404 no ofrece salida"); F(r, !/noindex/.test(h), "La 404 no tiene noindex"); });

  /* ================= C. Ficha a fondo (15) ================= */
  grupo("Ficha a fondo");
  await esc("Toca «En tu pared»", "ve el cuadro sobre una foto de ambiente", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/"); await p.click("#tabPared"); await p.waitForTimeout(500);
    F(r, !(await p.isVisible("#pWall")), "No se ve la pared"); sinErr(r, p); await p.ctx.close(); });
  await esc("Cambia de ambiente en la pared", "cambia la foto de fondo", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/"); await p.click("#tabPared"); await p.waitForTimeout(300);
    const a = await p.$eval("#pSceneBg", e => e.getAttribute("src") || getComputedStyle(e).backgroundImage).catch(() => "");
    const bs = await p.$$("#sceneRoom [data-v]"); if (bs.length < 2) { F(r, true, "Solo hay un ambiente"); return p.ctx.close(); }
    await bs[1].click(); await p.waitForTimeout(400); const b = await p.$eval("#pSceneBg", e => e.getAttribute("src") || getComputedStyle(e).backgroundImage).catch(() => "");
    F(r, a === b, "La foto no cambió"); await p.ctx.close(); });
  await esc("Enlace «?vista=pared»", "abre directo en la pared", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/?vista=pared"); F(r, (await p.getAttribute("#tabPared", "aria-selected")) !== "true", "No abrió en la pared"); await p.ctx.close(); });
  await esc("Toca la foto para ampliar", "se abre el zoom y se cierra con Escape", async r => {
    const p = await page(DESK); await go(p, "/cuadro/leon-fuerza/"); await p.click("#pZoom"); await p.waitForTimeout(300);
    const ab = await p.evaluate(() => document.getElementById("zoom").open); F(r, !ab, "No se abrió el zoom");
    await p.keyboard.press("Escape"); await p.waitForTimeout(200); F(r, await p.evaluate(() => document.getElementById("zoom").open), "Escape no lo cierra"); await p.ctx.close(); });
  await esc("Zoom en celular y botón Atrás", "Atrás cierra el zoom, no sale de la ficha", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/"); await p.click("#pZoom"); await p.waitForTimeout(300);
    await p.goBack(); await p.waitForTimeout(400); F(r, !/leon-fuerza/.test(p.url()), "Atrás sacó de la ficha"); await p.ctx.close(); });
  await esc("Abre el 3D", "el modelo existe y carga el visor", async r => {
    const p = await page(DESK); await go(p, "/cuadro/leon-fuerza/"); await p.click('[data-tab="3d"]'); await p.waitForTimeout(2500);
    F(r, !(await p.$("model-viewer")), "No aparece el visor 3D"); sinErr(r, p); await p.ctx.close(); });
  await esc("Modelos 3D", "todos los .glb pesan menos de 2 MB", async r => {
    const g = fs.existsSync(path.join(ROOT, "3d")) ? fs.readdirSync(path.join(ROOT, "3d")).filter(f => /\.glb$/.test(f)) : [];
    const pes = g.filter(f => kb("3d/" + f) > 2048); F(r, pes.length, "Pesados: " + lista(pes)); });
  await esc("Toca «Copiar enlace»", "copia la URL de la ficha y avisa", async r => {
    const p = await page(DESK); await p.ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE }); await go(p, "/cuadro/leon-fuerza/");
    await p.click("#pShare").catch(() => {}); await p.waitForTimeout(200); await p.click("#shCopy"); await p.waitForTimeout(300);
    const c = await p.evaluate(() => navigator.clipboard.readText()).catch(() => ""); F(r, !/leon-fuerza/.test(c), "No copió el enlace"); F(r, !(await p.isVisible("#toast")), "No avisa que copió"); await p.ctx.close(); });
  await esc("Comparte por WhatsApp", "el mensaje lleva nombre y enlace del cuadro", async r => {
    const p = await page(DESK); await go(p, "/cuadro/leon-fuerza/"); const t = msgOf(await p.getAttribute("#shWa", "href"));
    F(r, !/leon-fuerza/.test(t), "El mensaje no lleva el enlace"); F(r, !/León · Fuerza/.test(t), "El mensaje no lleva el nombre"); await p.ctx.close(); });
  await esc("Tríptico: ve las tres piezas", "la ficha nombra las 3 piezas y enlaza a cada una", async r => {
    const t = PRODS.filter(x => x.set); for (const x of t) { const h = leer("cuadro/" + x.s + "/index.html"); const no = x.set.filter(s => !h.includes("/cuadro/" + s + "/")); F(r, no.length, `${x.s} no enlaza a: ${no.join(", ")}`); } });
  await esc("Pieza suelta de un tríptico", "le ofrecen el tríptico completo", async r => {
    const t = PRODS.filter(x => x.set); const faltan = []; for (const x of t) for (const s of x.set) { if (!existe("cuadro/" + s + "/index.html")) continue; if (!leer("cuadro/" + s + "/index.html").includes("/cuadro/" + x.s + "/")) faltan.push(s); }
    F(r, faltan.length, "No ofrecen el tríptico: " + lista(faltan)); });
  await esc("Lee la medida en la ficha", "dice medida en cm y que incluye marco", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/"); const t = await p.textContent("#pMeasure, #pSize").catch(() => ""); F(r, !/\d+\s*×\s*\d+\s*cm/.test(t), "No se ve la medida: " + t.slice(0, 60)); await p.ctx.close(); });
  await esc("Ficha sin JavaScript", "se ve nombre, precio, foto y botón de WhatsApp", async r => {
    const ctx = await browser.newContext({ ...PHONE, javaScriptEnabled: false }); const p = await ctx.newPage(); await p.goto(BASE + "/cuadro/leon-fuerza/");
    const t = await p.evaluate(() => document.body.innerText); F(r, !/S\/\s*\d/.test(t), "Sin precio"); F(r, !(await p.$("a[href*='wa.me']")), "Sin WhatsApp");
    F(r, !(await p.$("img[src*='leon-fuerza']")), "Sin foto"); await ctx.close(); });
  await esc("Portada sin JavaScript", "ve cuadros y puede entrar a una ficha", async r => {
    const ctx = await browser.newContext({ ...PHONE, javaScriptEnabled: false }); const p = await ctx.newPage(); await p.goto(BASE + "/");
    F(r, (await p.$$("a[href^='/cuadro/']")).length < 6, "Casi no hay cuadros sin JavaScript"); await ctx.close(); });
  await esc("Fichas generadas", "cada cuadro del catálogo tiene su ficha y su foto", async r => {
    const sinF = PRODS.filter(x => !existe("cuadro/" + x.s + "/index.html")).map(x => x.s);
    const sinI = PRODS.filter(x => !x.set && !x.p && x.i && !existe("img/cuadros/" + x.s + ".webp") && !existe("img/cuadros/" + x.s + "-1.webp")).map(x => x.s); F(r, sinF.length, "Sin ficha: " + lista(sinF)); F(r, sinI.length, "Sin foto: " + lista(sinI)); });

  /* ================= D. Teclado y lector de pantalla (15) ================= */
  grupo("Teclado y lector de pantalla");
  await esc("Usa Tab desde el inicio", "el primer Tab lleva a «Saltar al contenido»", async r => {
    const p = await page(DESK); await go(p, "/"); await p.keyboard.press("Tab"); const t = await p.evaluate(() => (document.activeElement.textContent + document.activeElement.getAttribute("href")));
    F(r, !/saltar|#main/i.test(t), "El primer foco es: " + t.slice(0, 50)); await p.ctx.close(); });
  await esc("Navega con Tab", "el foco siempre se ve (contorno)", async r => {
    const p = await page(DESK); await go(p, "/"); const sin = [];
    for (let i = 0; i < 25; i++) { await p.keyboard.press("Tab"); const s = await p.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return (c.outlineStyle === "none" || c.outlineWidth === "0px") && c.boxShadow === "none" ? e.tagName + "." + e.className : ""; }); if (s) sin.push(s); }
    F(r, sin.length, "Sin foco visible: " + lista([...new Set(sin)])); await p.ctx.close(); });
  await esc("Abre la búsqueda con teclado", "el foco va al campo y Escape la cierra", async r => {
    const p = await page(DESK); await go(p, "/"); await p.focus("#openSearch"); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
    F(r, (await p.evaluate(() => document.activeElement.id)) !== "sq", "El foco no va al campo"); await p.keyboard.press("Escape"); await p.waitForTimeout(200);
    F(r, (await p.evaluate(() => document.activeElement.id)) !== "openSearch", "Al cerrar, el foco no vuelve a la lupa"); await p.ctx.close(); });
  await esc("Abre su selección con teclado", "el foco queda dentro del cajón", async r => {
    const p = await page(DESK, { storage: { cf_bag: [{ s: "leon-fuerza", f: null, qty: 1 }] } }); await go(p, "/"); await p.focus("#openBag"); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
    for (let i = 0; i < 15; i++) await p.keyboard.press("Tab"); F(r, !(await p.evaluate(() => !!document.activeElement.closest("#bag"))), "El foco se escapó del cajón"); await p.ctx.close(); });
  await esc("Lector de pantalla en la portada", "todas las imágenes tienen alt (o alt vacío decorativo)", async r => {
    const malos = []; for (const f of PAGINAS) { const h = fs.readFileSync(f, "utf8"); (h.match(/<img\b[^>]*>/g) || []).forEach(t => { if (!/\balt=/.test(t)) malos.push(urlDe(f)); }); }
    F(r, malos.length, "Imágenes sin alt en: " + lista([...new Set(malos)])); });
  await esc("Lector de pantalla en botones", "ningún botón ni enlace queda sin nombre", async r => {
    const p = await page(DESK); await go(p, "/cuadro/leon-fuerza/"); const s = await p.$$eval("button, a[href]", es => es.filter(e => e.offsetParent && e.checkVisibility({ visibilityProperty: true }) && !(e.innerText.trim() || e.getAttribute("aria-label") || e.getAttribute("title") || e.querySelector("img[alt]:not([alt=''])"))).map(e => e.id || e.className));
    F(r, s.length, "Sin nombre: " + lista(s)); await p.ctx.close(); });
  await esc("Lector de pantalla en formularios", "cada campo tiene su etiqueta", async r => {
    const p = await page(DESK, { storage: { cf_bag: [{ s: "leon-fuerza", f: null, qty: 1 }] } }); await go(p, "/cuadro/nuestra-fecha/"); await p.click("#openBag"); await p.waitForTimeout(300);
    const s = await p.$$eval("input:not([type=hidden]), select, textarea", es => es.filter(e => !(e.labels && e.labels.length) && !e.getAttribute("aria-label") && !e.getAttribute("aria-labelledby")).map(e => e.id || e.name || e.type));
    F(r, s.length, "Campos sin etiqueta: " + lista(s)); await p.ctx.close(); });
  await esc("Agrega a la selección con lector", "se anuncia (aria-live)", async r => {
    const h = leer("index.html"); F(r, !/id="toast"[^>]*aria-live|aria-live[^>]*id="toast"|id="toast"[^>]*role="status"|role="status"[^>]*id="toast"/.test(h), "El aviso no se anuncia al lector"); });
  await esc("Contraste del texto gris", "texto secundario con contraste ≥ 4.5", async r => {
    const p = await page(DESK); await go(p, "/"); const bajos = await p.evaluate(() => {
      const lum = c => { const m = c.match(/[\d.]+/g).map(Number); const [R, G, B] = m.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * R + .7152 * G + .0722 * B; };
      const bg = e => { while (e) { const c = getComputedStyle(e).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c) && !/, 0\)$/.test(c)) return c; e = e.parentElement; } return "rgb(255,255,255)"; };
      const out = []; document.querySelectorAll("p, span, small, li, a, label").forEach(e => { if (!e.offsetParent || !e.childNodes[0] || e.childNodes[0].nodeType !== 3 || !e.textContent.trim()) return; if (e.closest("[aria-hidden=true], .hero")) return;
        const c = getComputedStyle(e); if (/rgba\(.*, 0\)/.test(c.color)) return; const a = lum(c.color), b = lum(bg(e)); const k = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); if (k < 4.5) out.push(e.textContent.trim().slice(0, 25) + ` (${k.toFixed(1)})`); });
      return [...new Set(out)]; });
    F(r, bajos.length, "Poco contraste: " + lista(bajos)); await p.ctx.close(); });
  await esc("Usuario con «reducir movimiento»", "el carrusel de portada no se mueve solo", async r => {
    const ctx = await browser.newContext({ ...DESK, reducedMotion: "reduce" }); const p = await ctx.newPage(); await p.goto(BASE + "/"); await p.waitForTimeout(300);
    const a = await p.$$eval(".hero__slide", l => l.findIndex(e => e.classList.contains("is-on")));
    await p.waitForTimeout(7000); const b = await p.$$eval(".hero__slide", l => l.findIndex(e => e.classList.contains("is-on")));
    F(r, a !== b, "El carrusel se movió igual"); await ctx.close(); });
  await esc("Letra grande del sistema (200 %)", "nada se sale de la pantalla", async r => {
    const p = await page(); await go(p, "/"); await p.addStyleTag({ content: "html{font-size:200%!important}" }); await p.waitForTimeout(300);
    const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); F(r, w > 2, `La página se desborda ${w}px a lo ancho`); await p.ctx.close(); });
  await esc("Pantalla de 320 px (celular chico)", "sin desbordes en portada, ficha y selección", async r => {
    const p = await page({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true }, { storage: { cf_bag: [{ s: "leon-fuerza", f: null, qty: 2 }] } });
    for (const u of ["/", "/cuadro/triptico-fuerza-vision-lealtad/", "/cuadros-religiosos/"]) { await go(p, u); const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); F(r, w > 2, `${u} se desborda ${w}px`); }
    await p.ctx.close(); });
  await esc("Lee los títulos con lector", "jerarquía sin saltos (h1 → h2 → h3)", async r => {
    const malos = []; for (const f of PAGINAS) { const hs = (fs.readFileSync(f, "utf8").match(/<h[1-6]\b/g) || []).map(t => +t[2]); for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) { malos.push(urlDe(f) + ` h${hs[i - 1]}→h${hs[i]}`); break; } }
    F(r, malos.length, "Saltos: " + lista(malos)); });
  await esc("Idioma de la página", "todas declaran lang=\"es\"", async r => {
    const malos = PAGINAS.filter(f => !/<html[^>]+lang="es/.test(fs.readFileSync(f, "utf8"))).map(urlDe); F(r, malos.length, "Sin lang: " + lista(malos)); });
  await esc("Toca botones con el dedo", "botones de al menos 24 × 24 px (WCAG 2.2)", async r => {
    const p = await page(); await go(p, "/cuadro/leon-fuerza/"); const chicos = await p.$$eval("button, a[href]", es => es.filter(e => { const b = e.getBoundingClientRect(); return e.offsetParent && b.width && b.top < innerHeight * 3 && (b.width < 24 || b.height < 24) && !e.closest("p, footer, nav .links, .crumbs"); }).map(e => (e.id || e.getAttribute("aria-label") || e.innerText).trim().slice(0, 20) + ` ${e.getBoundingClientRect().width | 0}×${e.getBoundingClientRect().height | 0}`));
    F(r, chicos.length, "Chicos: " + lista([...new Set(chicos)], 6)); await p.ctx.close(); });

  /* ================= E. Rendimiento y peso (15) ================= */
  grupo("Rendimiento y peso");
  await esc("Portada en 4G", "pesa menos de 1 MB al cargar", async r => {
    const p = await page(); let b = 0; p.on("response", async x => { try { b += (await x.body()).length; } catch {} }); await go(p, "/"); await p.waitForTimeout(1500);
    r.metricas.kb = b / 1024 | 0; F(r, b > 1024 * 1024, `Pesa ${b / 1024 | 0} KB`); await p.ctx.close(); });
  await esc("Ficha en 4G", "pesa menos de 700 KB al cargar", async r => {
    const p = await page(); let b = 0; p.on("response", async x => { try { b += (await x.body()).length; } catch {} }); await go(p, "/cuadro/leon-fuerza/"); await p.waitForTimeout(1500);
    r.metricas.kb = b / 1024 | 0; F(r, b > 700 * 1024, `Pesa ${b / 1024 | 0} KB`); await p.ctx.close(); });
  await esc("La portada no salta mientras carga", "CLS menor a 0,1", async r => {
    const p = await page(); await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true }); });
    await go(p, "/"); await p.waitForTimeout(2000); const c = await p.evaluate(() => window.__cls); r.metricas.cls = +c.toFixed(3); F(r, c > .1, `CLS ${c.toFixed(3)}`); await p.ctx.close(); });
  await esc("La ficha no salta mientras carga", "CLS menor a 0,1", async r => {
    const p = await page(); await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true }); });
    await go(p, "/cuadro/leon-fuerza/"); await p.waitForTimeout(2000); const c = await p.evaluate(() => window.__cls); r.metricas.cls = +c.toFixed(3); F(r, c > .1, `CLS ${c.toFixed(3)}`); await p.ctx.close(); });
  await esc("Colección con muchas fotos", "no salta mientras cargan (CLS < 0,1)", async r => {
    const p = await page(); await p.addInitScript(() => { window.__cls = 0; new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: "layout-shift", buffered: true }); });
    await go(p, "/cuadros-religiosos/"); await p.evaluate(() => scrollTo(0, 3000)); await p.waitForTimeout(1500); const c = await p.evaluate(() => window.__cls); r.metricas.cls = +c.toFixed(3); F(r, c > .1, `CLS ${c.toFixed(3)}`); await p.ctx.close(); });
  await esc("Imágenes fuera de pantalla", "cargan solo al acercarse (lazy)", async r => {
    const h = leer("index.html"); const imgs = h.match(/<img\b[^>]*>/g) || []; const sin = imgs.slice(4).filter(t => !/loading="lazy"/.test(t)).length; F(r, sin > 2, `${sin} imágenes bajo el pliegue sin lazy`); });
  await esc("Imagen principal de la ficha", "se pide con prioridad alta (no lazy)", async r => {
    const h = leer("cuadro/leon-fuerza/index.html"); const t = (h.match(/<img\b[^>]*id="pPhotoImg"[^>]*>|<img\b[^>]*leon-fuerza[^>]*>/) || [""])[0];
    F(r, /loading="lazy"/.test(t), "La foto principal es lazy"); F(r, !/fetchpriority="high"/.test(t) && !/rel="preload"[^>]*leon-fuerza/.test(h), "Sin prioridad alta"); });
  await esc("Fotos de cuadros", "ninguna pasa de 200 KB", async r => {
    const d = path.join(ROOT, "img/cuadros"); const pes = fs.readdirSync(d).filter(f => /\.(webp|jpg|png)$/.test(f)).map(f => [f, kb("img/cuadros/" + f)]).filter(([, k]) => k > 200).map(([f, k]) => `${f} ${k | 0}KB`);
    F(r, pes.length, "Pesadas: " + lista(pes)); });
  await esc("Fotos de ambientes", "ninguna pasa de 250 KB", async r => {
    const d = path.join(ROOT, "img/ambiente"); const all = []; (function w(x) { for (const f of fs.readdirSync(x)) { const q = path.join(x, f); fs.statSync(q).isDirectory() ? w(q) : all.push(q); } })(d);
    const pes = all.filter(f => fs.statSync(f).size > 250 * 1024).map(f => path.basename(f) + " " + (fs.statSync(f).size / 1024 | 0) + "KB"); F(r, pes.length, "Pesadas: " + lista(pes)); });
  await esc("Código de la web", "app.js + styles.css + data.js menos de 300 KB", async r => {
    const t = ["app.js", "styles.css", "data.js", "personaliza.js"].reduce((a, f) => a + kb(f), 0); r.metricas.kb = t | 0; F(r, t > 300, `Pesan ${t | 0} KB`); });
  await esc("Fuentes", "no bloquean (font-display: swap o sistema)", async r => {
    const c = leer("styles.css"); const ff = c.match(/@font-face\s*{[^}]*}/g) || []; const sin = ff.filter(f => !/font-display:\s*(swap|optional|fallback)/.test(f)).length; F(r, sin, `${sin} fuentes sin font-display`); });
  await esc("Abre la portada", "no hay scripts que bloqueen el dibujo", async r => {
    const h = leer("index.html"); const bl = (h.match(/<script\b(?![^>]*\b(defer|async|type="module"))[^>]*\bsrc=[^>]*>/g) || []); F(r, bl.length, "Scripts que bloquean: " + bl.map(s => (s.match(/src="([^"]+)"/) || [])[1]).join(", ")); });
  await esc("Visita repetida", "los archivos con nombre fijo no se cachean un año sin versión", async r => {
    const h = leer("index.html"); const ref = ["app.js", "styles.css", "personaliza.js", "medicion.js"].filter(f => new RegExp(`["/]${f.replace(".", "\\.")}"`).test(h));
    F(r, ref.length, "Se cachean un año (immutable) pero se piden sin ?v=: " + ref.join(", ") + " — tras un cambio, quien ya visitó vería la versión vieja"); });
  await esc("Carga la portada en 4G lento", "el botón principal aparece antes de 3 s", async r => {
    const p = await page(); const cdp = await p.ctx.newCDPSession(p); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 1.6e6 / 8, uploadThroughput: 7.5e5 / 8 });
    const t = Date.now(); await p.goto(BASE + "/", { waitUntil: "commit" }); await p.waitForSelector("[data-open-quiz], .hero a, .hero .btn", { state: "visible", timeout: 10000 }).catch(() => {});
    const ms = Date.now() - t; r.metricas.ms_boton = ms; F(r, ms > 3000, `Tardó ${ms} ms`); await p.ctx.close(); });
  await esc("Escribe en la búsqueda", "los resultados responden en menos de 100 ms", async r => {
    const p = await page(DESK); await go(p, "/"); await p.click("#openSearch"); const ms = await p.evaluate(async () => { const i = document.getElementById("sq"); const t = performance.now(); i.value = "cristo"; i.dispatchEvent(new Event("input", { bubbles: true })); await new Promise(r => requestAnimationFrame(() => r())); return performance.now() - t; });
    r.metricas.ms = ms | 0; F(r, ms > 100, `${ms | 0} ms`); await p.ctx.close(); });

  /* ================= F. Servidor, seguridad y app (15) ================= */
  grupo("Servidor, seguridad y app");
  await esc("Instala la web como app", "el manifiesto tiene iconos que existen e icono «maskable»", async r => {
    const m = JSON.parse(leer("manifest.webmanifest")); const no = m.icons.filter(i => !existe(i.src)).map(i => i.src); F(r, no.length, "Iconos faltantes: " + no.join(", "));
    F(r, !m.icons.some(i => /maskable/.test(i.purpose || "")), "Sin icono maskable (Android lo recorta feo)"); });
  await esc("Todas las páginas", "enlazan el manifiesto e icono de iPhone", async r => {
    const s1 = PAGINAS.filter(f => !/rel="manifest"/.test(fs.readFileSync(f, "utf8"))).map(urlDe); const s2 = PAGINAS.filter(f => !/apple-touch-icon/.test(fs.readFileSync(f, "utf8"))).map(urlDe);
    F(r, s1.length, "Sin manifiesto: " + lista(s1)); F(r, s2.length, "Sin icono de iPhone: " + lista(s2)); });
  await esc("Abre un enlace externo", "abre en otra pestaña con rel=noopener", async r => {
    const malos = []; for (const f of PAGINAS) (fs.readFileSync(f, "utf8").match(/<a\b[^>]*target="_blank"[^>]*>/g) || []).forEach(t => { if (!/noopener|noreferrer/.test(t)) malos.push(urlDe(f)); });
    F(r, malos.length, "Sin noopener: " + lista([...new Set(malos)])); });
  await esc("Cabeceras de seguridad", "hay HSTS (siempre https)", async r => {
    const h = leer("_headers"); F(r, !/Strict-Transport-Security/.test(h), "Sin HSTS"); });
  await esc("Permisos del navegador", "la realidad aumentada no está bloqueada para «Ver en mi pared»", async r => {
    const h = leer("_headers"); F(r, /xr-spatial-tracking=\(\)/.test(h), "Permissions-Policy bloquea la realidad aumentada (WebXR)"); });
  await esc("Envía un pedido falso desde otro sitio", "el servidor lo rechaza (mismo origen)", async r => {
    F(r, !/mismoOrigen\(request\)/.test(leer("functions/api/pedido.js")), "El pedido no valida el origen"); });
  await esc("Envía 1000 eventos seguidos", "la medición limita tamaño y cantidad", async r => {
    const s = leer("functions/api/ev.js"); F(r, !/slice|txt\(|length\s*>/.test(s), "La medición no limita lo que recibe"); F(r, !/mismoOrigen/.test(s), "La medición no valida el origen"); });
  await esc("Pide el mapa de un lugar raro", "el servidor responde rápido con error claro (no se cuelga)", async r => {
    const s = leer("mapa.js"); F(r, !/AbortController|signal|timeout/i.test(s), "El servidor de mapas no corta las esperas largas"); });
  await esc("Alguien llena /api/mapa de pedidos", "hay caché y límite de largo", async r => {
    const s = leer("functions/api/mapa.js"); F(r, !/slice\(0, *\d+\)/.test(s), "Sin límite de largo"); F(r, !/caches\.default/.test(s), "Sin caché"); });
  await esc("Panel de administración", "pide clave y no aparece en Google", async r => {
    const h = leer("admin/index.html"); F(r, !/noindex/.test(h), "El panel no tiene noindex"); F(r, !/password|clave|contraseña/i.test(h + leer("admin/panel.js")), "El panel no pide clave");
    F(r, !/Disallow:\s*\/admin/.test(leer("robots.txt")), "robots.txt no excluye /admin"); });
  await esc("Revisa el código público", "no hay claves ni tokens a la vista", async r => {
    const fs_ = ["app.js", "data.js", "medicion.js", "personaliza.js", "admin/panel.js", "index.html"]; const malos = fs_.filter(f => /(sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|"(api_?key|secret|token)"\s*:\s*"[^"]{12,})/i.test(leer(f)));
    F(r, malos.length, "Posibles claves en: " + malos.join(", ")); });
  await esc("Panel: ve la lista de pedidos", "los textos del cliente se muestran escapados", async r => {
    const s = leer("admin/panel.js"); const raw = ["p.lugar", "p.cliente", "p.pago"].filter(k => new RegExp("\\$\\{" + k.replace(".", "\\.") + "\\}").test(s.replace(/resumenTxt[^\n]*|PLANTILLAS[\s\S]*?\];/g, "")));
    F(r, !/esc\s*=|function esc/.test(s), "El panel no tiene función para escapar texto"); F(r, raw.length, `${raw.length} lugares meten texto del cliente sin escapar`); });
  await esc("Sin conexión abre la web otra vez", "hay algo útil (service worker o aviso)", async r => {
    const p = await page(); await go(p, "/"); const sw = await p.evaluate(() => navigator.serviceWorker && navigator.serviceWorker.getRegistrations().then(l => l.length)).catch(() => 0);
    F(r, !sw, "Sin service worker: sin internet sale la página de error del navegador"); await p.ctx.close(); });
  await esc("Abre la web dentro de un iframe ajeno", "está bloqueado (X-Frame-Options)", async r => { F(r, !/X-Frame-Options:\s*(SAMEORIGIN|DENY)/.test(leer("_headers")), "Se puede incrustar"); });
  await esc("Escribe un HTML en «distrito»", "el mensaje y el panel no ejecutan nada", async r => {
    const p = await page(DESK, { storage: { cf_bag: [{ s: "leon-fuerza", f: null, qty: 1 }] } }); await go(p, "/"); await p.click("#openBag"); await p.waitForTimeout(300); await p.evaluate(() => { const i = document.getElementById("bagLugar"); i.value = '<img src=x onerror="window.__x=1">'; i.dispatchEvent(new Event("input", { bubbles: true })); });
    await p.waitForTimeout(200); const m = msgOf(await p.getAttribute("#bagWa", "href")); F(r, !m.includes("<img src=x"), "El mensaje no conserva lo escrito como texto");
    F(r, await p.evaluate(() => window.__x === 1), "Se ejecutó código"); await p.ctx.close(); });

  /* ================= G. Datos, feeds y para IA (10) ================= */
  grupo("Datos, feeds y para IA");
  await esc("Google Shopping", "un ítem por cada cuadro con precio", async r => {
    const x = leer("feeds/google.xml"); const n = (x.match(/<item>/g) || []).length; const conPrecio = PRODS.filter(p => !p.q).length; F(r, n < conPrecio, `Feed con ${n} ítems; hay ${conPrecio} cuadros con precio`); });
  await esc("Catálogo de Meta (Facebook/Instagram)", "un ítem por cada cuadro y fotos que existen", async r => {
    const c = leer("feeds/meta.csv").trim().split("\n"); F(r, c.length - 1 < PRODS.filter(p => !p.q).length, `CSV con ${c.length - 1} filas`);
    const imgs = (leer("feeds/meta.csv").match(/https?:\/\/[^,"]+\.(webp|jpg|png)/g) || []).map(u => new URL(u).pathname).filter(u => !existe(u)); F(r, imgs.length, "Fotos inexistentes: " + lista(imgs)); });
  await esc("Meta Ads con fotos WebP", "el feed usa JPG/PNG (Meta no siempre acepta WebP)", async r => {
    const m = leer("feeds/meta.csv"), g = leer("feeds/google.xml"); F(r, /\.webp/.test(m), "El CSV de Meta usa WebP"); F(r, /<g:image_link>[^<]*\.webp/.test(g), "El feed de Google usa WebP en image_link"); });
  await esc("Asistente de IA lee llms.txt", "nombra todos los cuadros y precios", async r => {
    const t = leer("llms-full.txt"); const no = PRODS.filter(x => !t.includes(x.n) && !t.includes("/cuadro/" + x.s)).map(x => x.s); F(r, no.length, "No aparecen: " + lista(no)); });
  await esc("Asistente de IA", "llms.txt dice cómo pedir y el WhatsApp", async r => { const t = leer("llms.txt"); F(r, !/whatsapp|wa\.me/i.test(t), "No dice cómo pedir"); F(r, !/S\/\s*\d/.test(t), "No dice precios"); });
  await esc("Sitemap", "cada URL tiene fecha de cambio (lastmod)", async r => { const s = leer("sitemap.xml"); const u = (s.match(/<url>/g) || []).length, l = (s.match(/<lastmod>/g) || []).length; F(r, l < u, `${u - l} URLs sin lastmod`); });
  await esc("Sitemap de imágenes", "Google Imágenes conoce las fotos de cada ficha", async r => { F(r, !/image:image/.test(leer("sitemap.xml")), "El sitemap no lista imágenes (tráfico de Google Imágenes)"); });
  await esc("Catálogo", "ningún cuadro sin ambiente, categoría o frase", async r => {
    const m = PRODS.filter(x => !x.a || !x.a.length || !x.c || !x.f).map(x => x.s); F(r, m.length, "Incompletos: " + lista(m)); });
  await esc("Catálogo", "ningún nombre ni slug repetido", async r => {
    const d = (a) => a.filter((v, i) => a.indexOf(v) !== i); F(r, d(PRODS.map(x => x.s)).length, "Slugs repetidos"); F(r, d(PRODS.map(x => x.n)).length, "Nombres repetidos: " + d(PRODS.map(x => x.n)).join(", ")); });
  await esc("Reseñas de Google", "las fichas tienen valoración solo si hay reseñas reales", async r => {
    const malos = FICHAS.filter(f => /aggregateRating/.test(fs.readFileSync(f, "utf8")) && !(CAT.config.resenas || CAT.resenas || []).length).map(urlDe);
    F(r, malos.length, "Valoración sin reseñas (Google penaliza): " + lista(malos)); });

  await browser.close();
  const mal = R.filter(r => r.friccion.length);
  console.log(`\n${R.length} escenarios · ${R.length - mal.length} sin fricción · ${mal.length} con fricción`);
  const j = process.argv.indexOf("--json"); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify(R, null, 1));
})();
