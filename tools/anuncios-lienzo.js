/* 100 visitas simuladas que llegan desde un anuncio (video o foto en Facebook, Instagram o TikTok)
   a la ficha del lienzo El Amor de Cristo, y dónde se traba la compra.
   Corre contra producción, pero /api/* se intercepta: no crea pedidos ni eventos reales en el panel.
   LOCAL=1 prueba la ficha del repositorio (sin publicar) con el resto de producción.
   CONSENT=no simula a quien ya contestó el aviso de cookies (para ver lo que viene después).
   Uso:  node tools/anuncios-lienzo.js  [--json salida.json]   (BASE=http://localhost:8765 para probar en local) */
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const BASE = process.env.BASE || "https://cuadrosfinos.plantify.pe";
const PDP = process.env.PDP || "/cuadro/el-amor-de-cristo/";   // PDP=/cuadro/<otro>/ para probar otra ficha
const ROOT = path.join(__dirname, "..");
const UBI = (() => { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "lienzo/ubigeo.js"), "utf8"))(w); return w.UBIGEO; })();
const PRECIO = { "45x65": 120, "65x95": 190, "95x135": 320 };
const soles = n => `S/ ${Number(n).toFixed(2)}`;

/* ---------- Origen del anuncio: navegador dentro de la app + parámetros que pone Meta/TikTok ---------- */
const APPS = {
  fb_ios: { ua: " [FBAN/FBIOS;FBAV/482.0.0.40.104;FBBV/650000000;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/es_LA;FBOP/5]", recorte: 120, src: "facebook" },
  fb_and: { ua: " [FB_IAB/FB4A;FBAV/482.0.0.40.104;]", recorte: 96, src: "facebook" },
  ig_ios: { ua: " Instagram 360.0.0.30.109 (iPhone14,5; iOS 18_1; es_PE; es; scale=3.00; 1170x2532; 650000000)", recorte: 110, src: "instagram" },
  ig_and: { ua: " Instagram 360.0.0.30.109 Android (33/13; 420dpi; 1080x2400; samsung; SM-A546E; a54x; s5e8835; es_PE; 650000000)", recorte: 90, src: "instagram" },
  tiktok: { ua: " musical_ly_37.0.0 JsSdk/1.0 NetType/4G Channel/googleplay AppName/musical_ly app_version/37.0.0 ByteLocale/es BytedanceWebview/d8a21c6", recorte: 100, src: "tiktok" },
  chrome: { ua: "", recorte: 0, src: "" },
};
const D = n => devices[n];
const PHONES = ["iPhone 13", "iPhone SE", "iPhone 15 Pro Max", "Pixel 5", "Pixel 7", "Galaxy S9+", "Galaxy S8", "Moto G4", "Galaxy A55"];
const anuncioURL = (app, formato, extra = "") => {
  const a = APPS[app]; if (!a.src) return PDP + (extra ? "?" + extra : "");
  const q = new URLSearchParams({ utm_source: a.src, utm_medium: "paid", utm_campaign: "lienzo-amor-de-cristo", utm_content: formato,
    ...(a.src === "tiktok" ? { ttclid: "E.C.P.sim" + Math.random().toString(36).slice(2, 8) } : { fbclid: "IwAR" + Math.random().toString(36).slice(2, 14) }) });
  return PDP + "?" + q + (extra ? "&" + extra : "");
};

let browser;
async function visita({ dev = "iPhone 13", app = "fb_ios", red, popup = true, storage, bloquear, colorScheme, reducedMotion, zoomTexto, landscape } = {}) {
  const d = typeof dev === "string" ? D(dev) : dev, a = APPS[app];
  let vp = { ...d.viewport };
  if (landscape) vp = { width: vp.height, height: vp.width };
  vp.height -= a.recorte;   // barras del navegador dentro de la app
  const ctx = await browser.newContext({ ...d, viewport: vp, userAgent: d.userAgent + a.ua, locale: "es-PE", timezoneId: "America/Lima", colorScheme, reducedMotion, deviceScaleFactor: 1 });
  const api = [], waAbiertos = [];
  await ctx.route(/\/api\//, async r => { const u = new URL(r.request().url()); let body = r.request().postData() || ""; try { body = JSON.parse(body); } catch {}
    api.push({ ruta: u.pathname, body }); await r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  await ctx.route(/wa\.me|api\.whatsapp\.com/, r => { waAbiertos.push(r.request().url()); r.fulfill({ status: 200, contentType: "text/html", body: "<title>WhatsApp</title><p>WhatsApp</p>" }); });
  await ctx.route(/googletagmanager|google-analytics|facebook\.net|clarity\.ms/, r => r.abort());
  if (bloquear) await ctx.route(bloquear, r => r.abort());
  // LOCAL=1: la ficha sale del archivo del repositorio (para probar cambios antes de publicarlos); lo demás, de producción
  if (process.env.LOCAL) await ctx.route(u => u.origin === BASE && !u.pathname.startsWith("/api/") && fs.existsSync(path.join(ROOT, decodeURIComponent(u.pathname), u.pathname.endsWith("/") ? "index.html" : "")), r => {
    const u = new URL(r.request().url()), f = path.join(ROOT, decodeURIComponent(u.pathname), u.pathname.endsWith("/") ? "index.html" : "");
    const tipo = { html: "text/html; charset=utf-8", js: "text/javascript", css: "text/css", webp: "image/webp", svg: "image/svg+xml", json: "application/json", jpg: "image/jpeg", png: "image/png", txt: "text/plain", xml: "application/xml" }[f.split(".").pop()] || "application/octet-stream";
    r.fulfill({ status: 200, contentType: tipo, body: fs.readFileSync(f) });
  });
  await ctx.addInitScript(({ popup, zoomTexto, consent }) => {
    if (consent) try { localStorage.getItem("cf_consent") || localStorage.setItem("cf_consent", consent); } catch {}
    window.__wa = []; window.__lcp = 0;
    window.open = (u) => { window.__wa.push(String(u)); return popup ? { closed: false, focus() {} } : null; };
    try { new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
    if (zoomTexto) document.addEventListener("DOMContentLoaded", () => { document.documentElement.style.fontSize = zoomTexto; document.body.style.zoom = zoomTexto; });
  }, { popup, zoomTexto, consent: process.env.CONSENT || "" });
  const p = await ctx.newPage(); p.errs = []; p.api = api; p.waAbiertos = waAbiertos; p.vp = vp;
  p.on("pageerror", e => p.errs.push(e.message));
  p.on("console", m => { if (m.type() === "error" && !/net::|Failed to load|ERR_|status of 4|status of 5/.test(m.text())) p.errs.push("consola: " + m.text().slice(0, 120)); });
  if (storage) { await p.goto(BASE + "/robots.txt"); await p.evaluate(s => Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v))), storage); }
  if (red) { const cdp = await ctx.newCDPSession(p); await cdp.send("Network.enable"); await cdp.send("Network.emulateNetworkConditions", { offline: false, ...red }); p.cdp = cdp; }
  p.ctx = ctx; p.app = app; return p;
}
const RED = { "3g_lento": { latency: 400, downloadThroughput: 400 * 1024 / 8, uploadThroughput: 400 * 1024 / 8 }, "3g": { latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 }, "4g": { latency: 60, downloadThroughput: 9 * 1024 * 1024 / 8, uploadThroughput: 3 * 1024 * 1024 / 8 } };

async function llegar(p, url, r) {
  const t0 = Date.now();
  await p.goto(BASE + url, { waitUntil: "domcontentloaded", timeout: 60000 });
  // listo para comprar = título, precio y botón con su precio pintados
  await p.waitForFunction(() => document.querySelector("#cpbPrice")?.textContent.includes("S/") && document.querySelector("#pNow")?.textContent, null, { timeout: 45000 });
  r.m.listo_ms = Date.now() - t0;
  await p.waitForLoadState("load", { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(250);
  r.m.lcp_ms = Math.round(await p.evaluate(() => window.__lcp || 0));
  r.etapa = Math.max(r.etapa, 1);
}
const caja = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right, h: b.height, w: b.width, vis: !!(b.width && b.height) && getComputedStyle(e).visibility !== "hidden" }; }, sel);
const enPantalla = async (p, sel) => { const b = await caja(p, sel); return b && b.vis && b.top >= 0 && b.bottom <= p.vp.height; };
const tapado = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return "no existe"; const b = e.getBoundingClientRect(); const x = b.left + b.width / 2, y = b.top + b.height / 2;
  if (y < 0 || y > innerHeight) return "fuera de pantalla"; const top = document.elementFromPoint(x, y); return top && (top === e || e.contains(top)) ? "" : (top ? (top.className || top.tagName) + "" : "nada"); }, sel);

/* ---------- Pasos del embudo ---------- */
async function elegirTamano(p, id, r) { await p.click(`#opts [data-id="${id}"]`); await p.waitForTimeout(150); r.etapa = Math.max(r.etapa, 2); }
async function abrirForm(p, r, via = "#cpb") {
  if (via === "sticky") { await p.evaluate(() => scrollTo(0, document.body.scrollHeight * .5)); await p.waitForTimeout(500);
    const on = await p.evaluate(() => document.querySelector("#sticky").classList.contains("is-on")); F(r, !on, "El botón fijo no aparece al bajar"); if (!on) return false;
    const tp = await tapado(p, "#cpbSticky"); F(r, tp, `Algo tapa el botón fijo (${tp})`); await p.click("#cpbSticky", { force: !!tp }); }
  else { await p.locator(via).scrollIntoViewIfNeeded(); const tp = await tapado(p, via); F(r, tp, `Algo tapa «Pagar al recibir» (${tp})`); await p.click(via, { force: !!tp }); }
  await p.waitForSelector("#esOv:not([hidden])", { timeout: 5000 }); await p.waitForTimeout(300);
  r.etapa = Math.max(r.etapa, 3); return true;
}
async function llenar(p, d, r) {
  const t0 = Date.now(); let toques = 0;
  if (d.nombre != null) { await p.fill('#esForm [name="nombre"]', d.nombre); toques++; }
  if (d.nombre != null || d.celular != null) { await p.fill('#esForm [name="celular"]', d.celular ?? "987654321"); toques++; }
  if (d.region) { await p.selectOption("#esRegion", d.region); toques++; await p.waitForTimeout(80); }
  if (d.prov) { const dis = await p.$eval("#esProv", e => e.disabled || e.options.length === 2 && e.value); if (dis !== true && !(dis && dis === d.prov)) { await p.selectOption("#esProv", d.prov); toques++; } }
  if (d.dist) { await p.selectOption("#esDist", d.dist); toques++; }
  if (d.dir != null && await p.isVisible('#esForm [name="direccion"]')) { await p.fill('#esForm [name="direccion"]', d.dir); toques++; }
  if (d.ref && await p.isVisible('#esForm [name="referencia"]')) { await p.fill('#esForm [name="referencia"]', d.ref); toques++; }
  r.m.toques_form = toques; r.m.llenar_ms = Date.now() - t0;
  r.etapa = Math.max(r.etapa, 4);
}
async function enviar(p, r, { alt = false } = {}) {
  const btn = alt ? "#esForm .es__alt" : "#esForm .go";
  const vis = await enPantalla(p, btn); F(r, !vis, "El botón de enviar no se ve sin bajar dentro del formulario");
  const tp = await tapado(p, btn); F(r, tp, `Algo tapa el botón de enviar (${tp})`);
  await p.click(btn, { force: true });   // el botón late sin parar (animación «pulse»): una persona lo toca igual await p.waitForTimeout(700);
  const done = await p.isVisible("#esDone");
  if (done) r.etapa = Math.max(r.etapa, 5);
  const wa = (await p.evaluate(() => window.__wa))[0] || p.waAbiertos[0] || "";
  if (wa) r.etapa = Math.max(r.etapa, 6);
  r.wa = wa ? (new URL(wa).searchParams.get("text") || "") : "";
  return { done, wa: r.wa };
}
const errores = p => p.$$eval("#esForm .err-msg", es => es.map(e => e.textContent));
const totalForm = p => p.$eval("#esTot", e => e.textContent);
const pedidoApi = p => (p.api.find(a => a.ruta === "/api/pedido") || {}).body;
const eventos = p => p.evaluate(() => (window.CFTrack && CFTrack.log || []).map(e => e.name));
const LIMA = { region: "Lima (Metropolitana)", prov: "Lima" };
const PERSONA = (n, dist, dir = "Av. Los Próceres 123, dpto 302", ref = "Frente al parque") => ({ nombre: n, ...LIMA, dist, dir, ref });

/* ---------- Registro de escenarios ---------- */
const R = []; let N = 1, GRUPO = "";
const ETAPAS = ["no cargó", "llegó y vio precio", "eligió tamaño", "abrió el formulario", "llenó datos", "pedido registrado", "abrió WhatsApp"];
async function esc(quien, objetivo, opts, fn) {
  const r = { id: N++, grupo: GRUPO, quien, objetivo, etapa: 0, friccion: [], ok: [], m: {} };
  const t0 = Date.now(); let p;
  try { p = await visita(opts); await fn(p, r); F(r, p.errs.length, "Errores en la página: " + p.errs.slice(0, 2).join(" | ")); }
  catch (e) { r.friccion.push("SE TRABÓ: " + String(e.message).split("\n")[0].slice(0, 170)); }
  finally { if (p) await p.ctx.close().catch(() => {}); }
  r.m.ms = Date.now() - t0; R.push(r);
  process.stdout.write(`${r.friccion.length ? "✗" : "✓"} ${String(r.id).padStart(3)} [${ETAPAS[r.etapa]}] ${quien} — ${objetivo}${r.friccion.length ? "\n      · " + r.friccion.join("\n      · ") : ""}\n`);
}
const F = (r, cond, msg) => { if (cond) r.friccion.push(msg); else r.ok.push(msg); };
const grupo = g => { GRUPO = g; console.log(`\n── ${g} ──`); };

/* Compra completa estándar, con todas las comprobaciones de cada paso */
async function compra(p, r, { url = anuncioURL(p.app, "video"), tam, datos, via, alt, esperado } = {}) {
  await llegar(p, url, r);
  if (tam) await elegirTamano(p, tam, r); else r.etapa = Math.max(r.etapa, 2);
  if (!await abrirForm(p, r, via)) return;
  await llenar(p, datos, r);
  const tot = await totalForm(p);
  if (esperado != null) F(r, tot !== soles(esperado), `Total del formulario ${tot}, se esperaba ${soles(esperado)}`);
  const { done, wa } = await enviar(p, r, { alt });
  const errs = await errores(p);
  F(r, !done, "No llegó a «¡Listo, tu pedido está tomado!»" + (errs.length ? ` (errores: ${errs.join(", ")})` : ""));
  F(r, done && !wa, "Se registró el pedido pero no se abrió WhatsApp");
  if (wa) { F(r, !wa.includes(datos.nombre), "El mensaje de WhatsApp no trae el nombre"); F(r, !/CF-[A-Z0-9]{4}/.test(wa), "El mensaje no trae el número de pedido"); F(r, !wa.includes(tot), `El mensaje no trae el total ${tot}`); }
  return { tot, wa, done };
}

async function main() {
  browser = await chromium.launch();
  const t0 = Date.now();

  /* ================= A. Llegada desde el anuncio: ¿qué ve en la primera pantalla? (16) ================= */
  grupo("A. Llegada desde el anuncio");
  const primeraPantalla = async (p, r) => {
    for (const [sel, nom] of [["#pNow", "el precio"], ["#cpb", "el botón «Pagar al recibir»"], ["#title", "el nombre del cuadro"], ["#opts", "los tamaños"]]) {
      const b = await caja(p, sel); r.m["y_" + sel.slice(1)] = b && Math.round(b.bottom);
      F(r, !(b && b.bottom <= p.vp.height), `No se ve ${nom} en la primera pantalla (termina en ${b && Math.round(b.bottom)} px; pantalla ${p.vp.height} px)`);
    }
    const ancho = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); F(r, ancho > 1, `La página se mueve de lado (${ancho} px de más)`);
    const banner = await p.$(".consent"); if (banner) { const tp = await tapado(p, "#cpb"); r.m.banner_cookies = true; F(r, (await caja(p, ".consent")).top < p.vp.height, "El aviso de cookies ocupa la parte baja de la primera pantalla"); if (tp && tp !== "fuera de pantalla") F(r, true, `El aviso de cookies tapa el botón (${tp})`); }
  };
  for (const [app, dev, fmt] of [["fb_ios", "iPhone 13", "video"], ["fb_ios", "iPhone SE", "foto"], ["fb_and", "Galaxy A55", "video"], ["fb_and", "Moto G4", "foto"],
    ["ig_ios", "iPhone 15 Pro Max", "reel"], ["ig_ios", "iPhone SE", "historia"], ["ig_and", "Pixel 7", "reel"], ["ig_and", "Galaxy S8", "foto"],
    ["tiktok", "Pixel 5", "video"], ["tiktok", "iPhone 13", "video"]]) {
    await esc(`Llega de ${APPS[app].src} (${fmt}) en ${dev}`, "ver precio y botón sin bajar", { dev, app }, async (p, r) => { await llegar(p, anuncioURL(app, fmt), r); await primeraPantalla(p, r);
      F(r, r.m.listo_ms > 3000, `Tardó ${(r.m.listo_ms / 1000).toFixed(1)} s en estar listo para comprar`); });
  }
  await esc("Anuncio de video con ?t=95x135 (gigante)", "abre con el tamaño del anuncio", { dev: "iPhone 13", app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "video", "t=95x135"), r); const sel = await p.$eval('#opts [aria-checked="true"]', e => e.dataset.id); F(r, sel !== "95x135", `Abrió con ${sel}`);
    F(r, !(await p.textContent("#cpbPrice")).includes("339"), "El botón no muestra el precio del gigante"); });
  await esc("Anuncio con ?t=mal-escrito", "cae al tamaño más elegido sin romperse", { dev: "Pixel 5", app: "fb_and" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto", "t=95X65"), r); const sel = await p.$eval('#opts [aria-checked="true"]', e => e.dataset.id); F(r, sel !== "65x95", `Abrió con ${sel}`); });
  await esc("Facebook en 3G lento (provincia)", "listo para comprar en < 6 s", { dev: "Moto G4", app: "fb_and", red: RED["3g_lento"] }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); F(r, r.m.listo_ms > 6000, `Tardó ${(r.m.listo_ms / 1000).toFixed(1)} s en mostrar precio y botón`); F(r, r.m.lcp_ms > 4000, `La foto principal tardó ${(r.m.lcp_ms / 1000).toFixed(1)} s (LCP)`); });
  await esc("Instagram en 3G", "foto principal en < 2,5 s", { dev: "Galaxy A55", app: "ig_and", red: RED["3g"] }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); F(r, r.m.lcp_ms > 2500, `LCP ${(r.m.lcp_ms / 1000).toFixed(1)} s`); });
  await esc("TikTok en 4G", "foto principal en < 2,5 s", { dev: "Pixel 7", app: "tiktok", red: RED["4g"] }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); F(r, r.m.lcp_ms > 2500, `LCP ${(r.m.lcp_ms / 1000).toFixed(1)} s`);
    const kb = await p.evaluate(() => Math.round(performance.getEntriesByType("resource").reduce((a, e) => a + (e.transferSize || 0), 0) / 1024)); r.m.kb = kb; F(r, kb > 1500, `La página pesa ${kb} KB al llegar`); });
  await esc("Facebook en computadora (anuncio en el feed)", "precio y botón arriba en 1366×768", { dev: { viewport: { width: 1366, height: 768 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36" }, app: "chrome" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto").replace("utm_source=facebook", "utm_source=facebook_desktop"), r); await primeraPantalla(p, r); });

  /* ================= B. Mira la ficha antes de decidir (16) ================= */
  grupo("B. Mira la ficha");
  await esc("Desliza las 6 fotos", "pasa por todas y vuelve a la 1", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); for (let i = 0; i < 6; i++) { await p.click("#next"); await p.waitForTimeout(450); } await p.waitForTimeout(1200);
    F(r, (await p.textContent("#count")) !== "1/6", `Contador quedó en ${await p.textContent("#count")}`); });
  await esc("Toca la foto para verla grande", "abre y cierra el zoom", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); await p.click("#track"); await p.waitForTimeout(200);
    F(r, !(await p.isVisible("#zoom")), "No se abrió la foto grande"); const nat = await p.$eval("#zoomImg", i => i.naturalWidth); F(r, !nat, "La foto grande no cargó");
    await p.click("#zoomX"); F(r, await p.isVisible("#zoom"), "No se cierra la foto grande"); });
  await esc("Desliza con el dedo la galería", "la foto cambia y el contador también", { dev: "Pixel 7", app: "fb_and" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await p.$eval("#track", t => t.scrollTo({ left: t.clientWidth * 2 })); await p.waitForTimeout(400);
    F(r, (await p.textContent("#count")) !== "3/6", `Contador ${await p.textContent("#count")}`); });
  await esc("Busca la foto de medidas", "llega a la foto con la persona", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "foto"), r); await p.click("#prev"); await p.waitForTimeout(500);
    const alt = await p.$eval("#track", t => { const i = Math.round(t.scrollLeft / t.clientWidth); return t.children[i].querySelector("img")?.alt || ""; }); F(r, !/Medidas/.test(alt), `Con «anterior» desde la 1 no llegó a medidas (${alt})`); });
  for (const [id, pr] of Object.entries(PRECIO)) await esc(`Compara precios: toca ${id}`, "precio, tachado, % y botón coinciden", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await elegirTamano(p, id, r);
    const [now, cpb, sel] = await Promise.all([p.textContent("#pNow"), p.textContent("#cpbPrice"), p.textContent("#optSel")]);
    F(r, now !== soles(pr).replace(".00", ""), `Precio ${now}`); F(r, !cpb.includes(soles(pr)), `Botón dice ${cpb}`);
    F(r, !/x/.test(sel), "No muestra el tamaño elegido"); });
  await esc("Lee las preguntas frecuentes", "abre «¿Cuándo pago?» y «¿Cuánto demora?»", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); const n = await p.$$eval("#faq details", d => d.length); F(r, n < 4, `Solo ${n} preguntas`);
    await p.click("#faq details:nth-child(2) summary"); const t = await p.textContent("#faq details:nth-child(2) p"); F(r, !/días hábiles/.test(t), "La respuesta de plazos no dice días");
    const scroll = await p.$eval("#faq", e => e.getBoundingClientRect().top + scrollY); r.m.faq_y = Math.round(scroll); F(r, scroll > 6000, `Las preguntas están a ${Math.round(scroll)} px de profundidad (muy abajo)`); });
  await esc("Quiere saber si es lienzo real", "encuentra «Materiales» con bastidor", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); const t = await p.textContent(".desc"); F(r, !/bastidor/i.test(t), "No dice bastidor"); F(r, !/canvas|lienzo/i.test(t), "No dice lienzo"); });
  await esc("Busca cuánto demora a su casa antes de abrir el formulario", "ve una fecha o plazo en la ficha", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const t = await p.textContent(".assure"); F(r, !/\d\s*(a|–|-)\s*\d\s*días|llega|lun|mar|mié|jue|vie|sáb/i.test(t), `La ficha no dice cuándo llega cerca del botón («${t.replace(/\s+/g, " ").slice(0, 90)}…»)`); });
  await esc("Pregunta por WhatsApp antes de comprar", "encuentra un botón de WhatsApp sin bajar al final", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); const links = await p.$$eval('a[href*="wa.me"]', as => as.map(a => Math.round(a.getBoundingClientRect().top + scrollY)));
    r.m.wa_y = links[0]; F(r, !links.length || links[0] > 3000, links.length ? `El único WhatsApp está en el pie, a ${links[0]} px` : "No hay WhatsApp en la página"); });
  await esc("Baja hasta el final", "aparece el botón fijo y no tapa nada", { app: "fb_and", dev: "Galaxy S9+" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await p.evaluate(() => scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(500);
    F(r, !(await p.evaluate(() => document.querySelector("#sticky").classList.contains("is-on"))), "No aparece el botón fijo"); F(r, await tapado(p, "#cpbSticky"), `Algo tapa el botón fijo: ${await tapado(p, "#cpbSticky")}`); });
  await esc("Toca el logo o el menú (se va de la ficha)", "cuenta las salidas a otras páginas", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); const n = await p.$$eval('header a[href^="/"], .nav a[href^="/"]', a => a.length); r.m.salidas = n; F(r, n > 5, `La cabecera tiene ${n} enlaces que sacan de la ficha del anuncio`); });
  await esc("Teléfono girado (horizontal)", "el botón se alcanza", { dev: "iPhone 13", app: "ig_ios", landscape: true }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "video"), r); await p.evaluate(() => scrollTo(0, 300)); await p.waitForTimeout(400);
    const on = await p.evaluate(() => document.querySelector("#sticky").classList.contains("is-on")) || await enPantalla(p, "#cpb"); F(r, !on, "Ni el botón ni el botón fijo están a la vista"); });
  await esc("Letra grande del sistema (130 %)", "el botón y los precios no se cortan", { dev: "Galaxy A55", app: "fb_and", zoomTexto: "1.3" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const corta = await p.$eval("#cpb", b => b.scrollWidth > b.clientWidth + 2); F(r, corta, "El texto del botón se sale");
    const ancho = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); F(r, ancho > 1, `La página se mueve de lado (${ancho} px)`); });
    /* ================= C. Compra en Lima y Callao (22) ================= */
  grupo("C. Compra en Lima y Callao");
  const LIMEÑOS = [
    ["Rosa (55, SJL) desde video de Facebook", "fb_and", "Galaxy A55", "45x65", PERSONA("Rosa Quispe Huamán", "San Juan de Lurigancho", "Jr. Los Amautas 456, Canto Grande", "A una cuadra del mercado")],
    ["Carlos (40, Surco) desde reel de Instagram", "ig_ios", "iPhone 15 Pro Max", "65x95", PERSONA("Carlos Mendoza", "Santiago de Surco", "Calle Monte Rosa 255")],
    ["María (62, Comas) desde foto de Facebook", "fb_and", "Moto G4", "45x65", PERSONA("María Elena Torres", "Comas", "Av. Túpac Amaru km 11, Mz B lote 4")],
    ["Jorge (35, Callao) desde TikTok", "tiktok", "Pixel 7", "95x135", { nombre: "Jorge Ramírez", region: "Callao", prov: "Callao", dist: "Bellavista", dir: "Av. Colonial 2345", ref: "" }],
    ["Lucía (28, Miraflores) desde historia de Instagram", "ig_ios", "iPhone SE", "65x95", PERSONA("Lucía Paredes", "Miraflores", "Av. Larco 1150 dpto 801")],
    ["Pedro (70, Breña) desde video de Facebook", "fb_ios", "iPhone 13", "45x65", PERSONA("Pedro Castillo Flores", "Breña", "Jr. Huaraz 1020")],
    ["Ana (45, Los Olivos) desde foto de Facebook", "fb_and", "Galaxy S8", "65x95", PERSONA("Ana Gutiérrez", "Los Olivos", "Av. Carlos Izaguirre 300")],
    ["Rubén (33, VES) desde TikTok", "tiktok", "Galaxy A55", "45x65", PERSONA("Rubén Ccama", "Villa El Salvador", "Sector 2 grupo 15 Mz H lote 9")],
    ["Silvia (50, Ate) desde reel", "ig_and", "Pixel 5", "95x135", PERSONA("Silvia Rojas", "Ate", "Av. Nicolás Ayllón 4500")],
    ["Hugo (58, Ventanilla) desde Facebook", "fb_and", "Moto G4", "45x65", { nombre: "Hugo Salazar", region: "Callao", prov: "Callao", dist: "Ventanilla", dir: "Mi Perú Mz F lote 12", ref: "Cerca al colegio" }],
  ];
  for (const [quien, app, dev, tam, datos] of LIMEÑOS)
    await esc(quien, `compra ${tam} y confirma por WhatsApp`, { dev, app }, async (p, r) => {
      const x = await compra(p, r, { url: anuncioURL(app, "video"), tam, datos, esperado: PRECIO[tam] });
      if (x && x.wa) { F(r, !/Ref\.|Av\.|Jr\.|Calle|Mz|Sector/.test(x.wa), "El mensaje no trae la dirección"); F(r, /agencia/i.test(x.wa), "A Lima le dice «agencia»"); }
      const ped = pedidoApi(p); F(r, !ped, "No se registró el pedido en el panel (/api/pedido)"); if (ped) F(r, !ped.origen || !ped.origen.utm_source, "El pedido no guarda de qué anuncio vino");
      const ship = await p.textContent("#esShipTxt").catch(() => ""); r.m.envio = ship; });
  await esc("Llena todo desde el botón fijo (bajó a leer primero)", "compra 45x65", { dev: "Pixel 7", app: "fb_and" }, async (p, r) => {
    await compra(p, r, { via: "sticky", datos: PERSONA("Gloria Vega", "La Victoria", "Jr. Gamarra 700"), tam: "45x65", esperado: 120 }); });
  await esc("Cambia de tamaño dentro del formulario", "el total se actualiza", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); await p.selectOption('#cart .cart__sel[data-i="-1"]', "95x135"); await p.waitForTimeout(200);
    F(r, (await totalForm(p)) !== soles(339), `Total ${await totalForm(p)}`); F(r, !(await p.textContent("#cpbPrice")).includes("339"), "El botón de la ficha no se actualizó"); });
  await esc("Nombre de una sola palabra «Rosa»", "lo acepta", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { datos: PERSONA("Rosa", "Comas", "Av. Universitaria 9000") }); });
  await esc("Escribe «Al» como nombre (apurado)", "mensaje claro y llega al campo", { app: "fb_ios", dev: "iPhone SE" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await abrirForm(p, r); await llenar(p, PERSONA("Al", "Lince", "Av. Arequipa 2000"), r); await p.click("#esForm .go", { force: true }); await p.waitForTimeout(500);
    const e = await errores(p); F(r, !e.some(x => /nombre/i.test(x)), `Errores: ${e.join(", ")}`); F(r, !(await enPantalla(p, '[data-f="nombre"] .err-msg')), "El error del nombre queda fuera de la vista"); });
  await esc("Toca enviar sin llenar nada", "ve qué falta, sin perder el resumen", { app: "ig_and", dev: "Galaxy S8" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "foto"), r); await abrirForm(p, r); await p.click("#esForm .go", { force: true }); await p.waitForTimeout(500);
    const e = await errores(p); r.m.errores = e; F(r, e.length < 4, `Solo marcó ${e.length} errores`); F(r, e.some(x => /primero/i.test(x)), "Un error dice «primero…»");
    const ev = await eventos(p); F(r, !ev.includes("formulario_error"), "No se mide el error del formulario"); });
  await esc("Dirección muy corta «Av 1»", "pide dirección completa", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await llenar(p, PERSONA("Teresa Huamán", "Rímac", "Av 1"), r); await p.click("#esForm .go", { force: true }); await p.waitForTimeout(400);
    F(r, !(await errores(p)).some(x => /dirección/i.test(x)), "No avisó de la dirección"); });
  await esc("Busca «Surco» en la lista de distritos", "lo encuentra por su nombre común", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "video"), r); await abrirForm(p, r); await p.selectOption("#esRegion", LIMA.region); await p.waitForTimeout(100);
    const ops = await p.$$eval("#esDist option", o => o.map(x => x.textContent)); r.m.distritos = ops.length;
    for (const comun of ["Surco", "SJL", "SMP", "Chosica", "Jesús María", "Magdalena"]) F(r, !ops.some(o => o.toLowerCase().includes(comun.toLowerCase())), `No aparece «${comun}» tal como la gente lo busca`); });
  await esc("Doble toque en enviar (señal lenta)", "un solo pedido", { app: "fb_and", dev: "Galaxy A55", red: RED["3g"] }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await llenar(p, PERSONA("Julio Chávez", "Surquillo", "Av. Angamos 500"), r);
    await p.dblclick("#esForm .go", { force: true }); await p.waitForTimeout(1200); const n = p.api.filter(a => a.ruta === "/api/pedido").length, w = (await p.evaluate(() => window.__wa)).length;
    r.etapa = n ? 6 : r.etapa; F(r, n !== 1, `Se registraron ${n} pedidos`); F(r, w > 1, `Se abrió WhatsApp ${w} veces`); });
  await esc("Facebook bloquea la ventana nueva", "igual llega a WhatsApp", { dev: "iPhone 13", app: "fb_ios", popup: false }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); r.etapa = 2; await abrirForm(p, r); await llenar(p, PERSONA("Martha Ríos", "San Miguel", "Av. La Marina 2000"), r);
    await p.click("#esForm .go", { force: true }); await p.waitForTimeout(1500); r.etapa = 5; const fue = p.waAbiertos.length || /wa\.me/.test(p.url()); if (fue) r.etapa = 6; F(r, !fue, "No llegó a WhatsApp"); });
  await esc("Prefiere pagar por adelantado (Yape)", "el mensaje dice la forma de pago", { app: "ig_ios", dev: "iPhone 15 Pro Max" }, async (p, r) => {
    const x = await compra(p, r, { datos: PERSONA("Daniela Soto", "San Borja", "Av. Aviación 3000"), alt: true }); if (x && x.wa) F(r, !/adelantado/i.test(x.wa), "El mensaje no dice que paga adelantado"); });
  await esc("Pide al compás de un video (tamaño Grande, el popular)", "sin tocar tamaños: el que viene marcado", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await compra(p, r, { url: anuncioURL("tiktok", "video"), datos: PERSONA("Kevin Huerta", "Independencia", "Av. Túpac Amaru 3000"), esperado: 190 }); });
  await esc("Pedido con referencia muy larga", "no se rompe el mensaje", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    const x = await compra(p, r, { datos: PERSONA("Norma Llanos", "Chorrillos", "Av. Huaylas 1500", "Edificio azul de 5 pisos, al costado de la botica Inkafarma, tocar el timbre 3 veces porque no funciona bien & preguntar por la Sra. \"Norma\"") });
    if (x && x.wa) F(r, !x.wa.includes('"Norma"'), "Se perdieron caracteres de la referencia"); });
  await esc("Escribe con tildes y ñ", "llegan bien al WhatsApp", { app: "ig_and", dev: "Pixel 5" }, async (p, r) => {
    const x = await compra(p, r, { datos: PERSONA("Begoña Núñez Peña", "Magdalena del Mar", "Av. Brasil 3333 dpto 1°B") }); if (x && x.wa) F(r, !x.wa.includes("Begoña Núñez"), "Se dañaron tildes o ñ"); });

  /* ================= D. Provincias (16) ================= */
  grupo("D. Provincias");
  const PROV = [
    ["Arequipa", "Arequipa", "Cayma", "fb_and", "Galaxy A55", "65x95"], ["Cusco", "Cusco", "Wanchaq", "ig_ios", "iPhone 13", "45x65"], ["Piura", "Piura", "Castilla", "tiktok", "Pixel 5", "45x65"],
    ["La Libertad", "Trujillo", "Victor Larco Herrera", "fb_and", "Moto G4", "95x135"], ["Junín", "Huancayo", "El Tambo", "fb_and", "Galaxy S8", "45x65"], ["Lambayeque", "Chiclayo", "La Victoria", "ig_and", "Galaxy A55", "65x95"],
    ["Loreto", "Maynas", "Iquitos", "fb_and", "Moto G4", "45x65"], ["Puno", "San Román", "Juliaca", "tiktok", "Galaxy A55", "45x65"], ["Ica", "Ica", "Ica", "fb_ios", "iPhone SE", "65x95"],
    ["Lima (Provincias)", "Huaral", "Huaral", "fb_and", "Pixel 7", "45x65"], ["Áncash", "Santa", "Chimbote", "ig_and", "Galaxy S9+", "45x65"], ["Tacna", "Tacna", "Tacna", "ig_ios", "iPhone 13", "95x135"],
  ];
  for (const [reg, prov, dist, app, dev, tam] of PROV)
    await esc(`Cliente de ${dist} (${reg}) desde ${APPS[app].src}`, `pide ${tam} a agencia`, { dev, app, red: /Loreto|Puno/.test(reg) ? RED["3g"] : undefined }, async (p, r) => {
      const dists = (UBI[reg] || {})[prov] || []; if (!dists.includes(dist)) { r.friccion.push(`«${dist}» no está en la lista de ${prov} (${reg})`); return; }
      await llegar(p, anuncioURL(app, "video"), r); await elegirTamano(p, tam, r); await abrirForm(p, r);
      await llenar(p, { nombre: "Cliente de " + dist, region: reg, prov, dist }, r);
      F(r, await p.isVisible('#esForm [name="direccion"]'), "Pide dirección a provincia (va a agencia)");
      const [ade, cta, fine] = await Promise.all([p.textContent("#esAde"), p.textContent("#esCta"), p.textContent("#esFine")]);
      F(r, ade !== soles(20), `Adelanto ${ade}`);
      F(r, /PAGAR AL RECIBIR/.test(cta), `El botón dice «${cta}» pero en provincia se adelanta S/ 20 y se paga el resto antes de recoger`);
      const { done, wa } = await enviar(p, r); F(r, !done, "No llegó a «¡Listo, tu pedido está tomado!»");
      if (wa) { F(r, !/agencia/i.test(wa), "El mensaje no dice que es recojo en agencia"); F(r, !wa.includes(dist), "El mensaje no trae el distrito"); F(r, /S\/ 20|adelanto/i.test(wa) === false, "El mensaje de WhatsApp no menciona el adelanto de S/ 20"); }
      const done_txt = await p.textContent("#doneSum").catch(() => ""); F(r, done && !/Adelanto/.test(done_txt), "La confirmación no recuerda el adelanto"); });
  await esc("Provincia: busca en la ficha si llega a su ciudad", "la ficha dice que hay envío a provincia y cuánto adelanta", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); const t = await p.textContent(".assure"); F(r, !/provincia/i.test(t), "No menciona provincias"); F(r, !/20/.test(t), "No dice el adelanto"); });
  await esc("Empieza en Arequipa y cambia a Lima", "aparece la dirección y desaparece el adelanto", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "video"), r); await abrirForm(p, r); await llenar(p, { nombre: "Jimena Ortiz", region: "Arequipa", prov: "Arequipa", dist: "Cayma" }, r);
    await p.selectOption("#esRegion", LIMA.region); await p.waitForTimeout(150);
    F(r, !(await p.isVisible('#esForm [name="direccion"]')), "No apareció el campo dirección"); F(r, await p.isVisible("#esAdeR"), "Sigue mostrando el adelanto");
    F(r, (await p.$eval("#esDist", s => s.value)) !== "", "Quedó un distrito de Arequipa elegido"); });
  await esc("Selva con 3G lento (Ucayali)", "el formulario con listas carga y funciona", { app: "fb_and", dev: "Moto G4", red: RED["3g_lento"] }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "foto"), r); await abrirForm(p, r); await llenar(p, { nombre: "Wilder Panduro", region: "Ucayali", prov: "Coronel Portillo", dist: "Yarinacocha" }, r);
    const { done } = await enviar(p, r); F(r, !done, "No llegó a la confirmación"); });
  await esc("Busca su provincia sin saber a qué región pertenece (Juliaca)", "la encuentra", { app: "tiktok", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); await abrirForm(p, r); const regs = await p.$$eval("#esRegion option", o => o.map(x => x.textContent));
    r.ok.push(`Hay ${regs.length - 1} regiones; Juliaca está en Puno → San Román (el cliente debe saberlo)`); r.friccion.push("Para ciudades conocidas (Juliaca, Chimbote, Iquitos) hay que saber región y provincia: 3 listas seguidas"); });

  /* ================= E. Más de un cuadro (12) ================= */
  grupo("E. Más de un cuadro");
  await esc("Agrega un segundo lienzo (otro tamaño)", "aplica -15 %", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await elegirTamano(p, "45x65", r); await abrirForm(p, r); await p.click("#addMore"); await p.waitForTimeout(250);
    F(r, !(await p.isVisible("#juego")), "No se abre «Combina con»"); await p.click('#esThumbs [data-o="0"]'); await p.waitForTimeout(300);
    const esp = 120 * 2 - Math.round(120 * 2 * 0.15); F(r, (await totalForm(p)) !== soles(esp), `Total ${await totalForm(p)} (se esperaba ${soles(esp)})`);
    F(r, !(await p.isVisible("#esDescR")), "No muestra la línea de descuento"); });
  await esc("Arma 3 cuadros (lienzo + 2 más)", "aplica -25 % y el mensaje lista los 3", { app: "ig_ios", dev: "iPhone 15 Pro Max" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r);
    for (const i of [1, 2]) { await p.click("#addMore"); await p.waitForTimeout(200); await p.click(`#esThumbs [data-o="${i}"]`); await p.waitForTimeout(250); }
    const filas = await p.$$eval("#cart .cart__row", f => f.length); F(r, filas !== 3, `El pedido tiene ${filas} filas`);
    await llenar(p, PERSONA("Patricia León", "Pueblo Libre", "Av. Bolívar 800"), r); const { wa } = await enviar(p, r);
    F(r, (wa.match(/\*CUADRO/g) || []).length !== 3, `El mensaje lista ${(wa.match(/\*CUADRO/g) || []).length} cuadros`); F(r, !/25%/.test(wa), "El mensaje no menciona el 25 %"); });
  await esc("Quita un cuadro agregado", "el descuento se recalcula", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await p.click("#addMore"); await p.click('#esThumbs [data-o="1"]'); await p.waitForTimeout(200);
    await p.click("#cart [data-rm]"); await p.waitForTimeout(200); F(r, await p.isVisible("#esDescR"), "Sigue el descuento con 1 cuadro"); F(r, (await totalForm(p)) !== soles(229.9), `Total ${await totalForm(p)}`); });
  await esc("Intenta pasar de 10 cuadros", "se detiene en 10 con aviso", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r);
    for (let i = 0; i < 11; i++) { if (!(await p.isVisible("#addMore"))) break; await p.click("#addMore"); await p.waitForTimeout(120); await p.click('#esThumbs [data-o="0"]'); await p.waitForTimeout(120); }
    const n = await p.$$eval("#cart .cart__row", f => f.length); F(r, n > 10, `Quedaron ${n} cuadros`); F(r, !/Máximo|10/.test(await p.textContent("#juegoMsg")), "No avisa del máximo"); });
  await esc("Toca «+ Agregar al pedido» en «También te puede gustar»", "abre el formulario con los 2 cuadros", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const b = await p.$("#relGrid [data-rel]"); F(r, !b, "No hay sugerencias"); if (!b) return;
    await b.scrollIntoViewIfNeeded(); await b.click(); await p.waitForTimeout(400); r.etapa = 3; const n = await p.$$eval("#cart .cart__row", f => f.length); F(r, n !== 2, `El pedido tiene ${n} cuadros`); });
  await esc("Ve el precio con descuento antes de abrir el formulario", "la ficha anuncia -15 % / -25 %", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "foto"), r); const t = await p.textContent(".info"); F(r, !/15\s*%|25\s*%|hasta \d+\s*%/.test(t), "La ficha no anuncia el descuento por cantidad (solo se descubre dentro del formulario)"); });
  await esc("Compra 2 tamaños distintos del mismo lienzo", "total correcto con -15 %", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); await elegirTamano(p, "65x95", r); await abrirForm(p, r); await p.click("#addMore"); await p.click('#esThumbs [data-o="0"]'); await p.waitForTimeout(200);
    await p.selectOption('#cart .cart__sel[data-i="0"]', "45x65"); await p.waitForTimeout(200); const esp = (190 + 120) - Math.round((190 + 120) * 0.15);
    F(r, (await totalForm(p)) !== soles(esp), `Total ${await totalForm(p)} (esperado ${soles(esp)})`); });
  await esc("Combo a provincia (3 cuadros, Arequipa)", "adelanto sigue en S/ 20", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); for (const i of [0, 1]) { await p.click("#addMore"); await p.click(`#esThumbs [data-o="${i}"]`); await p.waitForTimeout(200); }
    await llenar(p, { nombre: "Óscar Valdivia", region: "Arequipa", prov: "Arequipa", dist: "Yanahuara" }, r); F(r, (await p.textContent("#esAde")) !== soles(20), `Adelanto ${await p.textContent("#esAde")}`);
    const { done } = await enviar(p, r); F(r, !done, "No llegó a la confirmación"); });
    await esc("Las fotos de «Combina con» cargan", "todas las miniaturas visibles cargan", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await p.click("#addMore"); await p.waitForTimeout(1500);
    const rotas = await p.$$eval("#esThumbs img", is => is.slice(0, 6).filter(i => i.complete && !i.naturalWidth).map(i => i.alt)); F(r, rotas.length, `Miniaturas rotas: ${rotas.join(", ")}`); });
  await esc("El botón de la ficha refleja el combo", "al volver dice el total con descuento", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await abrirForm(p, r); await p.click("#addMore"); await p.click('#esThumbs [data-o="1"]'); await p.waitForTimeout(200);
    const tot = await totalForm(p); await p.click("#esX"); await p.waitForTimeout(300); F(r, !(await p.textContent("#cpbPrice")).includes(tot), `La ficha dice ${await p.textContent("#cpbPrice")}, el formulario ${tot}`); });
  await esc("Ve un tríptico en «Combina con»", "lo identifica como parte de un juego", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); await p.click("#addMore"); await p.waitForTimeout(300);
    const n = await p.$$eval("#esThumbs .jc", e => e.length); r.m.opciones = n; F(r, n > 40, `«Combina con» muestra ${n} opciones (demasiadas para el celular)`); });

  /* ================= F. Interrupciones y casos difíciles (12) ================= */
  grupo("F. Interrupciones");
  await esc("Abre el formulario y toca «atrás» del teléfono", "vuelve a la ficha, no sale al anuncio", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await p.goBack(); await p.waitForTimeout(400);
    F(r, !p.url().includes(PDP), "Salió de la ficha"); F(r, await p.isVisible("#esOv"), "El formulario sigue abierto"); });
  await esc("Cierra el formulario a medias y lo vuelve a abrir", "sus datos siguen ahí", { app: "ig_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await abrirForm(p, r); await llenar(p, PERSONA("Elena Cárdenas", "Lince", "Av. Petit Thouars 2500"), r);
    await p.click("#esX"); await p.waitForTimeout(300); await abrirForm(p, r); F(r, (await p.inputValue('#esForm [name="nombre"]')) !== "Elena Cárdenas", "Se borró el nombre"); F(r, (await p.$eval("#esDist", s => s.value)) !== "Lince", "Se borró el distrito"); });
  await esc("Sale a WhatsApp, vuelve al día siguiente desde el anuncio", "sus datos están guardados", { app: "fb_and", dev: "Galaxy A55", storage: { cf_lienzo_form: { nombre: "Raúl Pinto", region: "Lima (Metropolitana)", provincia: "Lima", distrito: "Surquillo", direccion: "Av. Tomás Marsano 900", referencia: "" } } }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); F(r, (await p.$eval("#esDist", s => s.value)) !== "Surquillo", "No recordó el distrito"); F(r, (await p.inputValue('#esForm [name="direccion"]')) !== "Av. Tomás Marsano 900", "No recordó la dirección"); });
  await esc("Pidió hace 10 min y quiere otro de regalo", "puede hacer un segundo pedido", { app: "ig_ios", storage: { cf_lienzo_ultimo: { code: "CF-AB23", ts: Date.now() - 600000, prod: "45 x 65 cm", total: "S/ 139.90", lugar: "Lince, Lima, Lima Metropolitana", pago: "Al recibir", wa: "https://wa.me/51944136347?text=hola" } } }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); await p.click("#cpb", { force: true }); await p.waitForTimeout(300); r.etapa = 3;
    const done = await p.isVisible("#esDone"); r.ok.push(done ? "Ve «¡Listo, tu pedido está tomado!» del anterior" : "Ve el formulario"); if (done) { const vis = await enPantalla(p, "#doneNew"); F(r, !vis, "«Hacer otro pedido» no se ve sin bajar"); await p.click("#doneNew"); }
    F(r, !(await p.isVisible("#esForm")), "No puede volver al formulario"); });
  await esc("Volvió y no envió el WhatsApp del pedido anterior", "puede reenviarlo desde la confirmación", { app: "fb_ios", storage: { cf_lienzo_ultimo: { code: "CF-ZX45", ts: Date.now() - 120000, prod: "65 x 95 cm", total: "S/ 229.90", lugar: "Comas, Lima, Lima Metropolitana", pago: "Al recibir", wa: "https://wa.me/51944136347?text=hola" } } }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); await p.click("#cpb", { force: true }); await p.waitForTimeout(300); F(r, !(await p.isVisible("#doneWa")), "No ve el botón de WhatsApp"); F(r, !(await enPantalla(p, "#doneWa")), "El botón de WhatsApp queda fuera de la vista"); });
  await esc("Sin internet justo al enviar", "no pierde el pedido", { app: "fb_and", dev: "Moto G4" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await llenar(p, PERSONA("Isabel Huanca", "Carabayllo", "Av. Universitaria Norte 11000"), r);
    await p.ctx.setOffline(true); await p.click("#esForm .go", { force: true }); await p.waitForTimeout(800); const done = await p.isVisible("#esDone"); r.etapa = done ? 5 : 4;
    F(r, !done, "No llega a la confirmación sin internet"); r.friccion.push("Sin internet el pedido queda solo en el teléfono: /api/pedido no se reintenta y depende de que envíe el WhatsApp"); });
  await esc("Falla la lista de distritos (ubigeo.js no carga)", "aún puede pedir", { app: "fb_and", dev: "Galaxy A55", bloquear: /ubigeo\.js/ }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); const n = await p.$$eval("#esRegion option", o => o.length); F(r, n < 2, `Sin regiones (${n} opción): no hay forma de completar el pedido`); });
  await esc("Falla el catálogo (data.js no carga)", "la ficha y el pedido funcionan", { app: "ig_ios", bloquear: /\/data\.js/ }, async (p, r) => {
    await llegar(p, anuncioURL("ig_ios", "reel"), r); r.etapa = 2; await abrirForm(p, r); await llenar(p, PERSONA("Tomás Rivas", "Barranco", "Av. Grau 300"), r); const { done } = await enviar(p, r); F(r, !done, "No completó el pedido"); });
    await esc("Abre la foto grande y toca «atrás»", "cierra la foto, no sale de la ficha", { app: "ig_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await p.click("#zoomBtn"); await p.waitForTimeout(200); await p.goBack().catch(() => {}); await p.waitForTimeout(500);
    F(r, !p.url().includes(PDP), "«Atrás» con la foto abierta lo sacó de la ficha (vuelve al anuncio)"); });
  await esc("Tablet (iPad Mini) desde Facebook", "compra sin problemas", { dev: "iPad Mini", app: "fb_ios" }, async (p, r) => {
    await compra(p, r, { datos: PERSONA("Fernando Aliaga", "La Molina", "Av. La Fontana 500"), tam: "95x135", esperado: 339 }); });
  await esc("Computadora con teclado (Tab y Enter)", "llena y envía sin mouse", { dev: { viewport: { width: 1366, height: 768 }, userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0" }, app: "chrome" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); await p.focus("#cpb"); await p.keyboard.press("Enter"); await p.waitForTimeout(400); r.etapa = 3;
    const foco = await p.evaluate(() => document.activeElement?.name); F(r, foco !== "nombre", `El foco quedó en ${foco}`);
    await p.keyboard.type("Andrea Salas"); await p.keyboard.press("Tab"); await p.selectOption("#esRegion", LIMA.region); await p.selectOption("#esDist", "Lince"); await p.fill('#esForm [name="direccion"]', "Av. Arenales 1500");
    await p.focus('#esForm [name="referencia"]'); await p.keyboard.press("Enter"); await p.waitForTimeout(600); r.etapa = (await p.isVisible("#esDone")) ? 6 : 4; F(r, r.etapa < 6, "Enter no envió el pedido"); });

  /* ================= G. Medición del anuncio (8) ================= */
  grupo("G. Medición del anuncio");
  await esc("Compra completa desde Facebook", "se miden view_item → add_to_cart → begin_checkout → generate_lead", { app: "fb_and", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { datos: PERSONA("Mónica Prado", "San Isidro", "Av. Camino Real 400") }); const ev = await eventos(p); r.m.eventos = ev.join(" → ");
    for (const e of ["page_view", "view_item", "add_to_cart", "begin_checkout", "add_shipping_info", "generate_lead"]) F(r, !ev.includes(e), `No se mide ${e}`); });
  await esc("¿Recibe Meta los eventos del anuncio?", "Píxel de Meta configurado", { app: "fb_ios" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "video"), r); const cfg = await p.evaluate(() => (window.CATALOGO && CATALOGO.config.medicion) || {});
    F(r, !cfg.metaPixel, "El Píxel de Meta está vacío (data.js → config.medicion.metaPixel): Facebook/Instagram no saben quién compró y no pueden optimizar el anuncio"); });
  await esc("¿Recibe TikTok los eventos?", "Píxel de TikTok configurado", { app: "tiktok", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("tiktok", "video"), r); const has = await p.evaluate(() => !!window.ttq || [...document.scripts].some(s => /tiktok/.test(s.src))); F(r, !has, "No hay Píxel de TikTok en la ficha"); });
  await esc("El pedido guarda el anuncio de origen", "utm_campaign y utm_content llegan al panel", { app: "ig_ios" }, async (p, r) => {
    await compra(p, r, { url: anuncioURL("ig_ios", "reel"), datos: PERSONA("Valeria Chu", "Jesus Maria", "Av. Salaverry 1500") }); const o = (pedidoApi(p) || {}).origen || {};
    F(r, o.utm_campaign !== "lienzo-amor-de-cristo", `utm_campaign: ${o.utm_campaign}`); F(r, o.utm_content !== "reel", `utm_content: ${o.utm_content}`); F(r, !o.fbclid, "No guarda fbclid"); });
  await esc("El pedido desde TikTok guarda ttclid", "se puede atribuir a TikTok", { app: "tiktok", dev: "Galaxy A55" }, async (p, r) => {
    await compra(p, r, { url: anuncioURL("tiktok", "video"), datos: PERSONA("Bryan Lozano", "Comas", "Av. Belaúnde 500") }); const o = (pedidoApi(p) || {}).origen || {};
    F(r, o.utm_source !== "tiktok", `utm_source ${o.utm_source}`); F(r, !o.ttclid, "No guarda ttclid (el id del clic de TikTok se pierde)"); });
  await esc("Eventos llegan al panel propio", "/api/ev recibe view_item y begin_checkout con la campaña", { app: "fb_and", dev: "Pixel 7" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_and", "video"), r); await abrirForm(p, r); await p.waitForTimeout(400);
    const evs = p.api.filter(a => a.ruta === "/api/ev").flatMap(a => a.body || []); const n = evs.map(e => e.n);
    F(r, !n.includes("view_item"), "No llegó view_item"); F(r, !n.includes("begin_checkout"), "No llegó begin_checkout"); F(r, !evs.some(e => e.ca === "lienzo-amor-de-cristo"), "Los eventos no traen la campaña"); });
  await esc("Aviso de cookies en la llegada", "no aparece encima del botón de compra", { app: "fb_ios", dev: "iPhone SE" }, async (p, r) => {
    await llegar(p, anuncioURL("fb_ios", "foto"), r); const b = await p.$(".consent"); r.m.banner = !!b; if (b) { F(r, true, "Aparece el aviso de cookies al llegar del anuncio"); F(r, await tapado(p, "#cpb"), "Tapa el botón"); } });
  await esc("Abandona en el formulario", "queda medido dónde se fue", { app: "ig_and", dev: "Galaxy A55" }, async (p, r) => {
    await llegar(p, anuncioURL("ig_and", "reel"), r); await abrirForm(p, r); await p.fill('#esForm [name="nombre"]', "Abandono Prueba"); await p.selectOption("#esRegion", "Piura"); await p.click("#esX"); await p.waitForTimeout(300);
    const ev = await eventos(p); F(r, !ev.some(e => /cerrar|abandon|form_cerr/.test(e)), "No se mide el cierre del formulario ni el último campo tocado: no se sabe en qué campo abandonan"); });

  await browser.close();
  resumen(t0);
}

/* ---------- Resumen ---------- */
function resumen(t0) {
  const total = R.length, emb = ETAPAS.map((_, i) => R.filter(r => r.etapa >= i).length);
  console.log(`\n================ RESUMEN (${total} visitas, ${((Date.now() - t0) / 1000).toFixed(0)} s) ================`);
  console.log("Embudo (cuántas visitas llegaron al menos a cada etapa):");
  ETAPAS.slice(1).forEach((e, i) => console.log(`  ${e.padEnd(22)} ${String(emb[i + 1]).padStart(3)}`));
  const cuenta = {}; R.forEach(r => r.friccion.forEach(f => { const k = f.replace(/\d+([.,]\d+)?/g, "#").slice(0, 120); (cuenta[k] = cuenta[k] || { n: 0, ej: f, ids: [] }).n++; cuenta[k].ids.push(r.id); }));
  console.log("\nFricciones más repetidas:");
  Object.values(cuenta).sort((a, b) => b.n - a.n).forEach(c => console.log(`  ${String(c.n).padStart(3)} × ${c.ej}  [#${c.ids.slice(0, 8).join(", #")}${c.ids.length > 8 ? "…" : ""}]`));
  const pr = k => { const v = R.map(r => r.m[k]).filter(x => typeof x === "number").sort((a, b) => a - b); return v.length ? `mediana ${v[v.length >> 1]} · p90 ${v[Math.floor(v.length * .9)]}` : "—"; };
  console.log(`\nListo para comprar (ms): ${pr("listo_ms")}\nLCP (ms): ${pr("lcp_ms")}\nToques en el formulario: ${pr("toques_form")}\nBotón «Pagar al recibir» termina en y (px): ${pr("y_cpb")}`);
  const j = process.argv.indexOf("--json"); if (j > 0) fs.writeFileSync(process.argv[j + 1], JSON.stringify({ fecha: new Date().toISOString(), base: BASE, R, cuenta }, null, 1));
}

// Herramientas compartidas con otras tandas (tools/anuncios-lienzo2.js)
module.exports = { APPS, RED, PRECIO, PDP, BASE, ROOT, UBI, LIMA, PERSONA, ETAPAS, soles, anuncioURL, visita, llegar, caja, enPantalla, tapado, elegirTamano, abrirForm, llenar, enviar,
  errores, totalForm, pedidoApi, eventos, compra, esc, F, grupo, resumen, R, iniciar: async () => { browser = await chromium.launch(); return browser; }, cerrar: () => browser.close() };
if (require.main === module) main();
