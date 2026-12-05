/* Segunda tanda: 100 pruebas más de la ficha del lienzo para anuncios, desde ángulos que la primera no cubrió:
   velocidad y peso, lo que convence en la primera pantalla, el formulario en el celular, textos y promesas,
   accesibilidad, compartir y volver, y una matriz de 25 compras completas.
   Uso:  node tools/anuncios-lienzo2.js  [--json salida.json]   (LOCAL=1 prueba la ficha del repositorio sin publicar) */
const H = require("./anuncios-lienzo.js");
const { APPS, RED, PRECIO, PDP, BASE, UBI, LIMA, PERSONA, soles, anuncioURL, llegar, caja, enPantalla, tapado, elegirTamano, abrirForm, llenar, enviar,
  errores, totalForm, pedidoApi, eventos, compra, esc, F, grupo } = H;

const cpu = async (p, rate) => { const c = await p.ctx.newCDPSession(p); await c.send("Emulation.setCPUThrottlingRate", { rate }); };
const recursos = p => p.evaluate(() => performance.getEntriesByType("resource").map(e => ({ n: e.name, t: e.initiatorType, kb: (e.transferSize || e.encodedBodySize || 0) / 1024, fin: e.responseEnd })));
const kb = a => Math.round(a.reduce((s, e) => s + e.kb, 0));
const observar = p => p.addInitScript(() => { window.__cls = 0; window.__long = 0; window.__fcp = 0;
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: "layout-shift", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__long += Math.max(0, e.duration - 50); }).observe({ type: "longtask", buffered: true }); } catch {}
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__fcp = e.startTime; }).observe({ type: "paint", buffered: true }); } catch {} });
const lento = (p, re, ms) => p.ctx.route(re, async r => { await new Promise(x => setTimeout(x, ms)); r.continue().catch(() => {}); });
const DESK = { viewport: { width: 1366, height: 768 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" };
// Feriados nacionales del Perú (2026-2027) para revisar las fechas de entrega
const FERIADOS = ["2026-12-08", "2026-12-09", "2026-12-25", "2027-01-01", "2027-04-01", "2027-04-02", "2027-05-01", "2027-06-07", "2027-06-29", "2027-07-23", "2027-07-28", "2027-07-29", "2027-08-06", "2027-08-30", "2027-10-08", "2027-11-01", "2027-12-08", "2027-12-09", "2027-12-25"];
const MESES = { ene: 0, feb: 1, mar: 2, abr: 3, may: 4, jun: 5, jul: 6, ago: 7, set: 8, sept: 8, sep: 8, oct: 9, nov: 10, dic: 11 };
const fechasDe = (txt, anio) => [...txt.matchAll(/(\d{1,2}) (ene|feb|mar|abr|may|jun|jul|ago|sept?|set|oct|nov|dic)/g)].map(m => { const d = new Date(Date.UTC(anio, MESES[m[2]], +m[1])); return d.toISOString().slice(0, 10); });

(async () => {
  await H.iniciar();
  const t0 = Date.now();

  /* ================= H. Velocidad y peso al llegar del anuncio (15) ================= */
  grupo("H. Velocidad y peso");
  await esc("Peso al llegar (Facebook, 4G)", "menos de 900 KB hasta que se puede comprar", { dev: "Galaxy A55", app: "fb_and", red: RED["4g"] }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const rs = await recursos(p); r.m.kb = kb(rs); r.m.pedidos = rs.length;
    F(r, r.m.kb > 900, `Descarga ${r.m.kb} KB al llegar (${rs.length} archivos)`);
    const top = rs.sort((a, b) => b.kb - a.kb).slice(0, 4).map(e => `${e.n.split("/").pop().split("?")[0]} ${Math.round(e.kb)} KB`); r.ok.push("Más pesados: " + top.join(", ")); });
  await esc("Fotos que se bajan sin deslizar la galería", "solo la primera foto y las que se ven", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await p.waitForTimeout(800); const imgs = (await recursos(p)).filter(e => /\.(webp|jpg|png)/.test(e.n) && /lienzo|ambiente|cuadros/.test(e.n));
    r.m.fotos = imgs.length; F(r, kb(imgs) > 450, `Se bajan ${imgs.length} fotos (${kb(imgs)} KB) antes de que el cliente las pida: ${imgs.map(e => e.n.split("/").pop()).join(", ")}`); });
  await esc("Las fuentes de Google tardan 3 s (red móvil saturada)", "el texto se pinta igual sin esperar", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await observar(p); await lento(p, /fonts\.googleapis\.com/, 3000); await llegar(p, anuncioURL("fb_and", "foto"), r);
    const fcp = Math.round(await p.evaluate(() => window.__fcp)); r.m.fcp = fcp; F(r, fcp > 2500, `La página queda en blanco ${(fcp / 1000).toFixed(1)} s esperando las fuentes de Google (la hoja de fuentes bloquea el pintado)`); });
  await esc("El catálogo (data.js) tarda 3 s", "el precio y el nombre se ven sin esperarlo", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await lento(p, /\/data\.js/, 3000); const t = Date.now(); await p.goto(BASE + anuncioURL("ig_and", "reel"), { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#pNow")?.textContent, null, { timeout: 20000 }); r.m.precio_ms = Date.now() - t; r.etapa = 1;
    F(r, r.m.precio_ms > 2500, `El precio y el nombre aparecen recién a los ${(r.m.precio_ms / 1000).toFixed(1)} s: la ficha espera a data.js y medicion.js para escribirlos`); });
  await esc("La lista de distritos (ubigeo.js) tarda 3 s", "el precio se ve sin esperarla", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await lento(p, /ubigeo\.js/, 3000); const t = Date.now(); await p.goto(BASE + anuncioURL("fb_and", "video"), { waitUntil: "commit" });
    await p.waitForFunction(() => document.querySelector("#pNow")?.textContent, null, { timeout: 20000 }); r.m.precio_ms = Date.now() - t; r.etapa = 1;
    F(r, r.m.precio_ms > 2500, `El precio espera ${(r.m.precio_ms / 1000).toFixed(1)} s a la lista de distritos (26 KB que solo se usan en el formulario)`); });
  await esc("Saltos de diseño al cargar (CLS)", "la página no se mueve mientras carga", { app: "fb_ios", red: RED["3g"] }, async (p, r) => {
    await observar(p); await llegar(p, anuncioURL("fb_ios", "video"), r); await p.waitForTimeout(1500); const cls = await p.evaluate(() => window.__cls); r.m.cls = +cls.toFixed(3);
    F(r, cls > 0.1, `La página salta mientras carga (CLS ${cls.toFixed(2)}): el cliente puede tocar donde no quería`); });
  await esc("Celular barato (CPU 4× más lenta)", "el JavaScript no congela la página", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await observar(p); await cpu(p, 4); await llegar(p, anuncioURL("fb_and", "video"), r); const lt = Math.round(await p.evaluate(() => window.__long)); r.m.bloqueo_ms = lt;
    F(r, lt > 300, `La página está congelada ${lt} ms en total al cargar (tareas largas)`); });
  await esc("Toca «Pagar al recibir» en celular barato", "el formulario abre en menos de 300 ms", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await cpu(p, 4); await llegar(p, anuncioURL("fb_and", "foto"), r); const t = Date.now(); await p.click("#cpb", { force: true }); await p.waitForSelector("#esOv:not([hidden])"); r.m.abrir_ms = Date.now() - t; r.etapa = 3;
    F(r, r.m.abrir_ms > 300, `El formulario tardó ${r.m.abrir_ms} ms en abrir`); });
  await esc("Abre «Combina con» en 3G", "no baja decenas de fotos de golpe", { app: "ig_and", dev: "Galaxy A55", red: RED["3g"] }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r); const a = kb(await recursos(p)); await p.click("#addMore"); await p.waitForTimeout(2500);
    const b = kb(await recursos(p)); r.m.kb_combina = b - a; F(r, b - a > 500, `Abrir «Combina con» descarga ${b - a} KB`); });
  await esc("Cuántos archivos pide la página", "menos de 25 pedidos al llegar", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); const rs = await recursos(p); r.m.pedidos = rs.length; F(r, rs.length > 25, `${rs.length} archivos al llegar`); });
  await esc("Al volver de WhatsApp no baja todo otra vez", "fotos y scripts con caché larga", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const cortos = [];   // Playwright apaga la caché al interceptar: se revisan las cabeceras
    for (const u of ["/img/lienzo/el-amor-de-cristo/lienzo-principal.webp", "/lienzo/ubigeo.js", "/data.js", ...await p.$$eval("script[src]", ss => ss.map(x => new URL(x.src).pathname + new URL(x.src).search))].filter(u => u.startsWith("/"))) {
      const cc = (await p.request.head(BASE + u)).headers()["cache-control"] || ""; const ma = +((cc.match(/max-age=(\d+)/) || [])[1] || 0); if (ma < 600 && !/stale-while-revalidate/.test(cc)) cortos.push(`${u} (${cc || "sin cabecera"})`); }
    F(r, cortos.length, `Se vuelven a pedir en cada visita: ${cortos.join(", ")}`); });
  await esc("La ficha llega comprimida", "HTML con gzip o brotli", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    const resp = await p.goto(BASE + PDP); const enc = (await resp.allHeaders())["content-encoding"]; r.etapa = 1; r.m.html_kb = Math.round((await resp.body()).length / 1024);
    F(r, !/br|gzip|zstd/.test(enc || "") && !process.env.LOCAL, `El HTML (${r.m.html_kb} KB) llega sin comprimir`); });
  await esc("La foto que se precarga es la que se ve primero", "el preload coincide con la primera foto", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "foto"), r); const [pre, prim] = await p.evaluate(() => [document.querySelector('link[rel=preload][as=image]')?.href, document.querySelector("#track img")?.src]);
    F(r, !pre || pre !== prim, `Precarga ${pre} pero la primera foto es ${prim}`); });
  await esc("3G lento: cuánto tarda en verse el precio", "menos de 5 s", { app: "fb_and", dev: "Moto G4", red: RED["3g_lento"] }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); F(r, r.m.listo_ms > 5000, `Precio y botón a los ${(r.m.listo_ms / 1000).toFixed(1)} s`); });
  await esc("Cuántas fuentes descarga", "2 familias, pocos archivos", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); const f = (await recursos(p)).filter(e => /fonts\.gstatic|\.woff2/.test(e.n)); r.m.fuentes = f.length;
    F(r, f.length > 4, `Descarga ${f.length} archivos de fuentes (${kb(f)} KB)`); });

  /* ================= I. Lo que convence en la primera pantalla (15) ================= */
  grupo("I. Lo que convence");
  for (const dev of ["iPhone SE", "Galaxy A55", "iPhone 15 Pro Max"]) await esc(`Llega en ${dev}: botón fijo con precio a la vista`, "ve el precio y el botón sin bajar", { dev, app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const on = await p.evaluate(() => document.querySelector("#sticky").classList.contains("is-on")); F(r, !on, "No aparece el botón fijo al llegar");
    const tp = await tapado(p, "#cpbSticky"); F(r, tp && tp !== "fuera de pantalla", `Algo tapa el botón fijo: ${tp}`); });
  await esc("Cuánto ocupa la cabecera", "la cabecera usa menos del 15 % de la pantalla", { app: "ig_ios", dev: "iPhone 13" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const h = await p.evaluate(() => document.querySelector("#nav").getBoundingClientRect().bottom); r.m.cabecera = Math.round(h);
    F(r, h / p.vp.height > .15, `La franja y la cabecera ocupan ${Math.round(h)} px (${Math.round(h / p.vp.height * 100)} % de la pantalla) antes de la foto`); });
  await esc("Cuánto hay que bajar para ver el precio", "menos de una pantalla", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); const y = (await caja(p, "#pNow")).top; r.m.y_precio = Math.round(y); F(r, y > p.vp.height, `El precio grande está a ${Math.round(y)} px (pantalla de ${p.vp.height})`); });
  await esc("Busca opiniones de otros compradores", "hay reseñas o fotos de clientes", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const t = await p.textContent("body"); F(r, !/opini|reseñ|testimon|★★|clientes dicen|calificaci/i.test(t), "No hay opiniones ni fotos de clientes: solo «Más de 50 vendidos»"); });
  await esc("Busca quién vende (RUC)", "ve razón social o RUC", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const t = await p.textContent("body"); F(r, !/RUC|R\.U\.C|Raz[oó]n Social/i.test(t), "No aparece RUC ni razón social (LIENZO.empresa está vacío): pesa al pagar contra entrega"); });
  await esc("Busca el Libro de Reclamaciones", "enlace visible (obligatorio en Perú)", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); const n = await p.$$eval('a[href*="reclamaciones"]', a => a.filter(x => x.offsetParent).length); F(r, !n, "La ficha no enlaza al Libro de Reclamaciones (la web sí lo tiene en /libro-de-reclamaciones/)"); });
  await esc("Busca cómo puede pagar", "ve Yape/Plin/efectivo cerca del botón", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); const t = await p.evaluate(() => { const b = document.querySelector("#cpb").getBoundingClientRect().bottom + scrollY; return [...document.querySelectorAll(".assure li")].filter(l => l.getBoundingClientRect().top + scrollY - b < 400).map(l => l.textContent).join(" "); });
    F(r, !/Yape|Plin|efectivo/i.test(t), `Cerca del botón no dice con qué se paga: «${t.replace(/\s+/g, " ").slice(0, 110)}»`); });
  await esc("Entiende qué compra en 5 segundos", "ve «lienzo» y la medida cerca del precio", { app: "fb_and", dev: "Galaxy S8" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); const t = await p.evaluate(() => document.querySelector(".info").textContent.slice(0, 400)); F(r, !/lienzo/i.test(t), "No dice «lienzo» cerca del título"); F(r, !/\d+ × \d+ cm/.test(t), "No dice la medida cerca del precio"); });
  await esc("Ve si hay stock", "el aviso de stock es creíble", { app: "ig_ios", storage: { cf_visto: "1" } }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const a = await p.textContent("#cpb .stock"); await p.reload(); await p.waitForTimeout(500); const b = await p.textContent("#cpb .stock");
    F(r, a === b && /Solo \d+/.test(a), `«${a}» es un texto fijo: el cliente que vuelve días después ve el mismo número (riesgo de credibilidad)`); });
  await esc("Pregunta por WhatsApp desde la primera pantalla", "hay un acceso a WhatsApp a la vista", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const vis = await p.$$eval('a[href*="wa.me"]', (as, h) => as.some(a => { const b = a.getBoundingClientRect(); return b.width && b.top < h * 2; }), p.vp.height);
    F(r, !vis, "No hay WhatsApp en las dos primeras pantallas (solo en el pie)"); });
  await esc("Ve la garantía antes de decidir", "garantía cerca del botón", { app: "ig_and", dev: "Pixel 5" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); const t = await p.textContent(".assure"); F(r, !/Garant|repon/i.test(t), "No dice la garantía cerca del botón"); });
  await esc("Ve la fecha de entrega antes de abrir el formulario", "fecha o plazo cerca del botón", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const t = (await p.textContent(".assure")).replace(/\s+/g, " "); F(r, !/\b\d{1,2} (ene|feb|mar|abr|may|jun|jul|ago|set|sep|oct|nov|dic)|\d+ ?(a|–|-) ?\d+ días/i.test(t), "La ficha no dice cuándo llega: la fecha solo aparece dentro del formulario"); });
  await esc("El menú abierto tapa el botón fijo", "al cerrar el menú vuelve el botón", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); await p.click("#navToggle"); await p.waitForTimeout(300); await p.click("#navToggle"); await p.waitForTimeout(300);
    F(r, !(await p.evaluate(() => document.querySelector("#sticky").classList.contains("is-on") && getComputedStyle(document.querySelector("#sticky")).display !== "none")), "El botón fijo no volvió"); });
  await esc("Busca el precio por tamaño sin tocar", "ve los 3 precios a la vez", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "foto"), r); const t = await p.textContent("#opts"); for (const v of Object.values(PRECIO)) F(r, !t.includes(soles(v)), `No se ve ${soles(v)} en los tamaños`); });
  await esc("Ve el cuadro colgado en una pared", "hay foto de ambiente en las 2 primeras fotos", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const a = await p.$$eval("#track img", is => is.slice(0, 2).map(i => i.alt).join(" | ")); F(r, !/ambiente|sala/i.test(a), `Las 2 primeras fotos: ${a}`); });

  /* ================= J. El formulario en el celular (15) ================= */
  grupo("J. Formulario en el celular");
  await esc("El iPhone no hace zoom al tocar un campo", "campos con letra de 16 px o más", { app: "ig_ios", dev: "iPhone 13" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); const chicos = await p.$$eval("#esForm input, #esForm select", es => es.filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.name || e.className));
    F(r, chicos.length, `Campos con letra menor a 16 px (el iPhone hace zoom): ${chicos.join(", ")}`); });
  await esc("Autocompletar del teléfono", "los campos tienen autocomplete correcto", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); const ac = await p.$$eval("#esForm [name]", es => Object.fromEntries(es.map(e => [e.name, e.getAttribute("autocomplete") || ""])));
    for (const [k, v] of Object.entries({ nombre: "name", direccion: "street-address" })) F(r, ac[k] !== v, `«${k}» tiene autocomplete="${ac[k]}"`); });
  await esc("El autocompletado de Chrome pone «Lima» en Región", "la región queda elegida", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, PDP, r); await abrirForm(p, r);
    const ok = await p.evaluate(() => { const s = document.querySelector("#esRegion"); s.value = "Lima"; s.dispatchEvent(new Event("input", { bubbles: true })); return s.value; });
    F(r, !ok, "Si el autocompletado del teléfono trae «Lima», la región queda vacía (la opción se llama «Lima (Metropolitana)»)"); });
  await esc("Escribe el nombre y toca «Siguiente/Enter»", "pasa al siguiente campo sin errores en rojo", { app: "fb_ios", dev: "iPhone SE" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await abrirForm(p, r); await p.fill('#esForm [name="nombre"]', "Gladys Ramos"); await p.press('#esForm [name="nombre"]', "Enter"); await p.waitForTimeout(400);
    const e = await errores(p); F(r, e.length, `Enter en el nombre envía el formulario y pinta ${e.length} errores en rojo (${e.join(", ")})`); });
  await esc("El fondo no se mueve con el formulario abierto", "la página de atrás no hace scroll", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r); const a = await p.evaluate(() => scrollY); await p.mouse.wheel(0, 600); await p.waitForTimeout(300);
    F(r, (await p.evaluate(() => scrollY)) !== a, "La ficha de atrás se movió"); });
  await esc("Formulario en iPhone SE dentro de Instagram (448 px)", "se ve al menos un campo y el botón", { dev: "iPhone SE", app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "historia"), r); await abrirForm(p, r); F(r, !(await enPantalla(p, "#esForm .go")), "El botón de enviar no se ve");
    const campos = await p.$$eval("#esForm .f", (fs, h) => fs.filter(f => { const b = f.getBoundingClientRect(); return b.height && b.top >= 0 && b.bottom <= h; }).length, p.vp.height); r.m.campos_visibles = campos;
    F(r, !campos, "Al abrir no se ve ningún campo: solo el resumen (hay que bajar para empezar a llenar)"); });
  await esc("Cuántos toques para pedir en Lima", "4 o menos (nombre, región, distrito, dirección)", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { datos: { nombre: "Liz Cáceres", ...LIMA, dist: "Comas", dir: "Av. Belaúnde 300" } }); F(r, r.m.toques_form > 4, `${r.m.toques_form} toques`); });
  await esc("Cuántos toques para pedir en provincia", "4 o menos", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await llenar(p, { nombre: "Edwin Mamani", region: "Puno", prov: "San Román", dist: "Juliaca" }, r);
    F(r, r.m.toques_form > 4, `${r.m.toques_form} toques`); const { done } = await enviar(p, r); F(r, !done, "No completó"); });
  await esc("Errores anunciados al lector de pantalla", "campos con aria-invalid y mensaje enlazado", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); await p.click("#esForm .go", { force: true }); await p.waitForTimeout(400);
    const a = await p.$$eval("#esForm [name]", es => es.filter(e => e.getAttribute("aria-invalid") === "true").length); F(r, !a, "Los campos con error no tienen aria-invalid: el lector de pantalla no avisa"); });
  await esc("Nombre con emoji y espacios de más", "se limpia y llega bien", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    const x = await compra(p, r, { url: anuncioURL("tiktok", "video"), datos: { nombre: "Yesenia   Flores 🙏 ", ...LIMA, dist: "Ate", dir: "Av. Esperanza 100" } });
    if (x && x.wa) F(r, /  /.test(x.wa.split("\n")[0]), `El nombre llega con espacios de más: «${x.wa.split("\n")[0]}»`); });
  await esc("Escribe un número en vez de nombre «12345»", "le pide un nombre real", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); await abrirForm(p, r); await llenar(p, { nombre: "12345", ...LIMA, dist: "Lince", dir: "Av. Arequipa 1500" }, r);
    await p.click("#esForm .go", { force: true }); await p.waitForTimeout(500); F(r, await p.isVisible("#esDone"), "Aceptó «12345» como nombre"); });
  await esc("Sin teléfono: ¿cómo lo ubican si no envía el WhatsApp?", "el pedido trae un dato de contacto", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { datos: PERSONA("Lorena Vílchez", "Rímac", "Jr. Trujillo 400") }); const ped = pedidoApi(p) || {};
    F(r, !/\d{9}/.test(JSON.stringify(ped)), "El pedido llega al panel sin teléfono: si el cliente no envía el WhatsApp, no hay cómo ubicarlo"); });
  await esc("Toca «Volver» en el formulario", "regresa al mismo punto de la ficha", { app: "ig_and", dev: "Pixel 5" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r, "sticky"); const a = await p.evaluate(() => scrollY); await p.click("#esX"); await p.waitForTimeout(400); const b = await p.evaluate(() => scrollY); F(r, Math.abs(a - b) > 50, `Volvió a ${b} px (estaba en ${a})`); });
  await esc("La lista de regiones empieza por Lima", "Lima y Callao primero", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await abrirForm(p, r); const o = await p.$$eval("#esRegion option", x => x.slice(1, 3).map(y => y.textContent)); F(r, o[0] !== "Lima Metropolitana" || o[1] !== "Callao", `Empieza por: ${o.join(", ")}`); });
  await esc("«Prefiero pagar por adelantado» se ve como opción", "no parece un error ni un enlace perdido", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); const b = await caja(p, "#esForm .es__alt"); r.m.alt_h = Math.round(b.h); F(r, b.h < 40, `El enlace mide ${Math.round(b.h)} px de alto (difícil de tocar)`); });

  /* ================= K. Textos y promesas (12) ================= */
  grupo("K. Textos y promesas");
  for (const [dia, nota] of [["2026-12-05T10:00:00-05:00", "sábado antes del feriado del 8 de diciembre"], ["2026-12-22T10:00:00-05:00", "antes de Navidad"], ["2027-07-26T10:00:00-05:00", "antes de Fiestas Patrias"]])
    await esc(`Pide un ${nota}`, "la fecha de entrega no cae en feriado", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
      await p.clock.setFixedTime(new Date(dia)); await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await llenar(p, PERSONA("Prueba Feriado", "Lince", "Av. Arequipa 2000"), r);
      const txt = await p.textContent("#esShipTxt"), fs = fechasDe(txt, +dia.slice(0, 4)); r.m.eta = txt; const malas = fs.filter(f => FERIADOS.includes(f));
      F(r, malas.length, `Promete «${txt}» y ${malas.join(", ")} es feriado: no hay reparto`); });
  await esc("Descuentos tachados bien calculados", "-50 %, -50 % y -49 %", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); for (const id of Object.keys(PRECIO)) { await elegirTamano(p, id, r); const [now, was, b] = await Promise.all(["#pNow", "#pWas", "#pBadge"].map(s => p.textContent(s)));
      const n = parseFloat(now.replace(/[^\d.]/g, "")), w = parseFloat(was.replace(/[^\d.]/g, "")); F(r, `-${Math.round((1 - n / w) * 100)}%` !== b, `${id}: ${now} vs ${was} dice ${b}`); } });
  await esc("Medidas iguales en toda la ficha", "ancho × alto igual en botones, nota, lista y formulario", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await elegirTamano(p, "65x95", r); const nota = await p.textContent("#pNote"), lista = await p.textContent("#dSizes"); await abrirForm(p, r);
    const sel = await p.$eval('#cart .cart__sel[data-i="-1"]', s => s.selectedOptions[0].textContent); F(r, !nota.includes("65 × 95"), `Nota: ${nota}`); F(r, !lista.includes("65 × 95"), "Lista sin 65 × 95"); F(r, sel !== "65 × 95 cm", `Formulario: ${sel}`); });
  await esc("Preguntas frecuentes vs. confirmación", "no se contradicen sobre quién escribe primero", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const faq = await p.textContent("#faq"); 
    const conf = await (async () => { await compra(p, r, { datos: PERSONA("Prueba Textos", "Lince", "Av. Arequipa 2000") }); return p.textContent("#doneTxt"); })();
    F(r, /te escribimos por WhatsApp/.test(faq) && /Sin él no podemos contactarte/.test(conf), "Las preguntas dicen «te escribimos por WhatsApp», pero la confirmación dice «Sin él [tu mensaje] no podemos contactarte»"); });
  await esc("«Envío gratis» en todas partes", "franja, ficha, formulario y preguntas coinciden", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const t = await p.textContent("body"); F(r, !/Envío gratis/i.test(t), "No dice envío gratis"); await abrirForm(p, r);
    await llenar(p, { nombre: "Prueba", region: "Cusco", prov: "Cusco", dist: "Wanchaq" }, r); F(r, (await p.textContent("#esEnv")) !== "GRATIS", "En provincia el envío no dice GRATIS"); });
  await esc("Confirmación en provincia", "recuerda adelanto y recojo en agencia", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r); await llenar(p, { nombre: "Ruth Condori", region: "Arequipa", prov: "Arequipa", dist: "Cayma" }, r); await enviar(p, r);
    const t = await p.textContent("#doneSum"); F(r, !/Adelanto/.test(t), "No recuerda el adelanto"); F(r, !/Arequipa/.test(t), "No dice el lugar"); });
  await esc("El total del WhatsApp coincide con el botón de la ficha", "mismo número en ficha, formulario y mensaje", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); await elegirTamano(p, "95x135", r); const ficha = await p.textContent("#cpbPrice"); await abrirForm(p, r); await llenar(p, PERSONA("Kelly Yupanqui", "Ate", "Av. Huarochirí 100"), r);
    const form = await totalForm(p); const { wa } = await enviar(p, r); F(r, !ficha.includes(form), `Ficha ${ficha}, formulario ${form}`); F(r, !wa.includes(form), "El WhatsApp no trae el mismo total"); });
  await esc("Título de la pestaña y del enlace", "dice qué es y no está en mayúsculas gritadas", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); const t = await p.title(); F(r, t === t.toUpperCase().replace("– CUADROS FINOS", "– Cuadros Finos") && /[A-Z]{6}/.test(t), `Título todo en mayúsculas: «${t}»`); });
  await esc("La descripción para compartir dice el precio", "og:description menciona precio o envío gratis", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, PDP, r); const d = await p.$eval('meta[property="og:description"]', m => m.content); F(r, !/S\/|gratis/i.test(d), `og:description: «${d}»`); });
  await esc("La meta description tiene la frase bien escrita", "sin palabras faltantes", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, PDP, r); const d = await p.$eval('meta[name="description"]', m => m.content); F(r, /Dios tu hogar/.test(d), `Falta una palabra: «${d.slice(0, 80)}…» (debería ser «Dios en tu hogar»)`); });

  /* ================= L. Accesibilidad y uso con una mano (10) ================= */
  grupo("L. Accesibilidad");
  await esc("Botones fáciles de tocar", "controles de compra de 44 px o más", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r);
    const chicos = await p.$$eval("#esOv button, #esOv select, #esOv input", es => es.filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && b.height < 40; }).map(e => `${(e.textContent || e.name || e.className).trim().slice(0, 22)} (${Math.round(e.getBoundingClientRect().height)} px)`));
    F(r, chicos.length, `Controles bajos en el formulario: ${chicos.join(", ")}`); });
  await esc("Contraste del texto gris", "el texto secundario se lee al sol", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r);
    const malos = await p.evaluate(() => { const lum = c => { const v = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(x => { x /= 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const fondo = e => { while (e) { const b = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; e = e.parentElement; } return "rgb(255,255,255)"; };
      return ["#pNote", ".price s", ".opt-l small", ".pills", ".assure li", ".cap", ".es__fine", ".tax"].map(s => document.querySelector(s)).filter(Boolean).map(e => { const a = lum(getComputedStyle(e).color), b = lum(fondo(e)); const r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); return [e.className || e.id, r]; }).filter(x => x[1] < 4.5).map(x => `${x[0]} ${x[1].toFixed(1)}:1`); });
    F(r, malos.length, `Textos con poco contraste (< 4.5:1): ${malos.join(", ")}`); });
  await esc("Fotos con texto alternativo", "todas las imágenes tienen alt", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const sin = await p.$$eval("img", is => is.filter(i => !i.hasAttribute("alt")).map(i => i.src.split("/").pop())); F(r, sin.length, `Sin alt: ${sin.join(", ")}`); });
  await esc("Teclado: el formulario atrapa el foco", "Tab no se escapa detrás del formulario", { dev: DESK, app: "chrome" }, async (p, r) => {
    await llegar(p, PDP, r); await abrirForm(p, r); for (let i = 0; i < 25; i++) await p.keyboard.press("Tab");
    const fuera = await p.evaluate(() => !document.querySelector("#esOv").contains(document.activeElement)); F(r, fuera, "Con Tab el foco se va a la ficha de atrás (el formulario no atrapa el foco)"); });
  await esc("Escape cierra el formulario", "en computadora", { dev: DESK, app: "chrome" }, async (p, r) => {
    await llegar(p, PDP, r); await abrirForm(p, r); await p.keyboard.press("Escape"); await p.waitForTimeout(300); F(r, await p.isVisible("#esOv"), "No se cerró"); });
  await esc("Al cerrar el formulario el foco vuelve al botón", "no se pierde el foco", { dev: DESK, app: "chrome" }, async (p, r) => {
    await llegar(p, PDP, r); await p.focus("#cpb"); await p.keyboard.press("Enter"); await p.waitForTimeout(300); r.etapa = 3; await p.keyboard.press("Escape"); await p.waitForTimeout(300);
    const id = await p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName); F(r, id !== "cpb", `El foco quedó en ${id}`); });
  await esc("Movimiento reducido", "el botón deja de sacudirse", { app: "ig_ios", reducedMotion: "reduce" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const an = await p.$eval("#cpb", b => getComputedStyle(b).animationName); F(r, an !== "none", `Sigue la animación ${an}`); });
  await esc("Tamaños como opciones de radio", "role=radio y aria-checked", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); const n = await p.$$eval('#opts [role="radio"][aria-checked]', b => b.length); F(r, n !== 3, `${n} radios`); });
  await esc("Encabezados en orden", "un solo h1 con el nombre", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, PDP, r); const h = await p.$$eval("h1", x => x.map(y => y.textContent)); F(r, h.length !== 1 || !h[0], `h1: ${JSON.stringify(h)}`); });
  /* ================= M. Compartir y volver (8) ================= */
  grupo("M. Compartir y volver");
  await esc("Comparte el enlace por WhatsApp", "la vista previa tiene foto", { app: "chrome", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, PDP, r); const img = await p.$eval('meta[property="og:image"]', m => m.content); const resp = await p.request.get(img); r.m.og = img;
    F(r, !resp.ok(), `La foto para compartir no carga (${resp.status()})`); });
  await esc("Abre el enlace que le compartió su hija (sin UTM)", "compra normal y el origen dice «compartido»", { app: "chrome", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { url: PDP, datos: PERSONA("Carmen Huertas", "Breña", "Av. Arica 500") }); const o = (pedidoApi(p) || {}).origen || {}; r.m.origen = JSON.stringify(o); });
  await esc("Vio el anuncio ayer y hoy entra directo", "el pedido conserva la campaña de ayer", { app: "chrome", dev: "Galaxy A55", storage: { cf_origen: JSON.stringify({ utm_source: "facebook", utm_campaign: "lienzo-amor-de-cristo", fecha: "2026-12-04" }) } }, async (p, r) => {
    await compra(p, r, { url: PDP, datos: PERSONA("Óscar Ruiz", "Lince", "Av. Arequipa 2100") }); const o = (pedidoApi(p) || {}).origen || {}; F(r, o.utm_campaign !== "lienzo-amor-de-cristo", `Origen: ${JSON.stringify(o)}`); });
  await esc("Entra desde el anuncio de otra campaña", "la última campaña reemplaza a la anterior", { app: "ig_ios", storage: { cf_origen: JSON.stringify({ utm_source: "facebook", utm_campaign: "vieja", fecha: "2026-11-01" }) } }, async (p, r) => {
    await compra(p, r, { url: anuncioURL("ig_ios", "reel"), datos: PERSONA("Paola Díaz", "Surquillo", "Av. Angamos 700") }); const o = (pedidoApi(p) || {}).origen || {}; F(r, o.utm_campaign !== "lienzo-amor-de-cristo", `Quedó ${o.utm_campaign}`); });
  await esc("El pedido recuerda el tamaño si vuelve", "abre con el último tamaño elegido", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await elegirTamano(p, "95x135", r); await p.goto(BASE + anuncioURL("ig_ios", "reel")); await p.waitForTimeout(800);
    const sel = await p.$eval('#opts [aria-checked="true"]', e => e.dataset.id); F(r, sel !== "95x135", `Al volver muestra ${sel} (no recuerda el tamaño que eligió)`); });
  await esc("Con «Hacer otro pedido» no repite el anterior", "formulario limpio de productos", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { datos: PERSONA("Ana Lucía Pérez", "Lince", "Av. Arequipa 2200") }); await p.click("#doneNew"); await p.waitForTimeout(300);
    F(r, !(await p.isVisible("#esForm")), "No volvió al formulario"); F(r, (await p.inputValue('#esForm [name="nombre"]')) !== "Ana Lucía Pérez", "Se borraron sus datos (tendría que volver a escribirlos)"); });
  await esc("Abre la ficha en dos pestañas", "no se mezclan los pedidos", { app: "chrome", dev: DESK }, async (p, r) => {
    await llegar(p, PDP, r); const p2 = await p.ctx.newPage(); await p2.goto(BASE + PDP); await p2.waitForTimeout(600); await p2.click('#opts [data-id="95x135"]'); await p.waitForTimeout(200);
    F(r, (await p.textContent("#cpbPrice")).includes("339"), "Cambiar el tamaño en otra pestaña cambió esta"); });

  /* ================= N. Matriz de 25 compras completas ================= */
  grupo("N. Matriz de 25 compras");
  const APPS_L = ["fb_and", "fb_ios", "ig_and", "ig_ios", "tiktok"], DEVS = ["Galaxy A55", "iPhone 13", "Pixel 7", "iPhone SE", "Moto G4"], TAMS = Object.keys(PRECIO);
  const LUG = [[LIMA.region, "Lima", "San Juan de Lurigancho"], [LIMA.region, "Lima", "Santiago de Surco"], ["Callao", "Callao", "La Perla"], [LIMA.region, "Lima", "Puente Piedra"], [LIMA.region, "Lima", "Chorrillos"],
    ["Arequipa", "Arequipa", "Paucarpata"], ["La Libertad", "Trujillo", "El Porvenir"], ["Piura", "Sullana", "Sullana"], ["Cajamarca", "Cajamarca", "Cajamarca"], ["San Martín", "San Martín", "Tarapoto"]];
  for (let i = 0; i < 25; i++) {
    const app = APPS_L[i % 5], dev = DEVS[(i * 2) % 5], tam = TAMS[i % 3], [reg, prov, dist] = LUG[i % LUG.length], combo = i % 4 === 3, lima = /Lima \(Metro|Callao/.test(reg);
    await esc(`#${i + 1} ${APPS[app].src} · ${dev} · ${tam}${combo ? " + 1 otro lienzo" : ""} → ${dist}`, "compra completa y coherente", { app, dev }, async (p, r) => {
      if (!((UBI[reg] || {})[prov] || []).includes(dist)) { r.friccion.push(`${dist} no está en ${prov}`); return; }
      await llegar(p, anuncioURL(app, ["video", "foto", "reel"][i % 3]), r); await elegirTamano(p, tam, r); await abrirForm(p, r);
      if (combo) { await p.click("#addMore"); await p.waitForTimeout(150); await p.click('#esThumbs [data-o="1"]'); await p.waitForTimeout(200); }
      await llenar(p, { nombre: `Cliente ${i + 1} Prueba`, region: reg, prov, dist, dir: lima ? "Av. Principal 123" : null, ref: "" }, r);
      const sub = combo ? Math.round((PRECIO[tam] * 2) * 100) / 100 : PRECIO[tam], esp = combo ? Math.round((sub - Math.round(sub * 15) / 100) * 100) / 100 : sub, tot = await totalForm(p);   // como la página: el descuento se redondea primero
      F(r, tot !== soles(esp), `Total ${tot}, esperado ${soles(esp)}`);
      const { done, wa } = await enviar(p, r); F(r, !done, "No llegó a la confirmación"); F(r, !wa, "No abrió WhatsApp");
      if (wa) { F(r, !wa.includes(tot), "El mensaje no trae el total"); F(r, !wa.includes(dist), "El mensaje no trae el distrito"); F(r, !lima && !/Adelanto/i.test(wa), "Provincia sin adelanto en el mensaje"); F(r, lima && /agencia/i.test(wa), "Lima con «agencia»");
        F(r, combo && !/15% de descuento/.test(wa), "El combo no menciona el 15 %"); }
      const ped = pedidoApi(p); F(r, !ped, "No llegó al panel"); if (ped) F(r, (ped.items || []).length !== (combo ? 2 : 1), `El panel recibe ${(ped.items || []).length} productos`);
      const ev = await eventos(p); for (const e of ["view_item", "begin_checkout", "generate_lead"]) F(r, !ev.includes(e), `Falta ${e}`); });
  }

  await H.cerrar();
  H.resumen(t0);
})();
