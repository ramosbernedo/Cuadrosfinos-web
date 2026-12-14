/* 100 pruebas del circuito completo de compra desde el anuncio de Meta (reel «El Amor de Cristo»):
   llega desde Instagram o Facebook → ve la ficha → elige tamaño → (agrega cuadros) → llena el formulario
   → pedido registrado → confirmación → WhatsApp con el mensaje del pedido.
   En cada paso revisa: errores de JavaScript, imágenes rotas, textos encimados o cortados, desbordes,
   precios y totales, el pedido que llega al panel y que el mensaje de WhatsApp sea claro.
   /api/* se intercepta: no crea pedidos reales.
   Uso:  python3 -m http.server 8765 &   BASE=http://localhost:8765 node tools/circuito-anuncio.js [--solo 12] [--capturas carpeta]  */
const { chromium, devices } = require("playwright");
const fs = require("fs"), path = require("path");
const BASE = process.env.BASE || "http://localhost:8765";
const PDP = "/cuadro/el-amor-de-cristo/";
const args = process.argv.slice(2), arg = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const SOLO = arg("--solo") ? Number(arg("--solo")) : null, CAPS = arg("--capturas");
const ROOT = path.join(__dirname, "..");
const CAT = JSON.parse(fs.readFileSync(path.join(ROOT, "data/catalogo.json"), "utf8")).config.lienzo;
const PRECIO = { "45x65": CAT.tamanos[0].precio, "65x95": CAT.tamanos[1].precio, "95x135": CAT.tamanos[2].precio };
const soles = n => `S/ ${Number.isInteger(n) ? n : n.toFixed(2)}`;
const pctDe = n => (CAT.oferta || []).filter(x => n >= x.desde).reduce((a, x) => x.pct, 0);

const APPS = {
  ig_ios: { ua: " Instagram 360.0.0.30.109 (iPhone14,5; iOS 18_1; es_PE; es; scale=3.00; 1170x2532; 650000000)", barra: 110, src: "instagram" },
  ig_and: { ua: " Instagram 360.0.0.30.109 Android (33/13; 420dpi; 1080x2400; samsung; SM-A546E; a54x; s5e8835; es_PE; 650000000)", barra: 90, src: "instagram" },
  fb_ios: { ua: " [FBAN/FBIOS;FBAV/482.0.0.40.104;FBDV/iPhone14,5;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBLC/es_LA]", barra: 120, src: "facebook" },
  fb_and: { ua: " [FB_IAB/FB4A;FBAV/482.0.0.40.104;]", barra: 96, src: "facebook" },
};
const CELUS = ["iPhone 13", "Pixel 7", "iPhone SE", "Galaxy S9+", "iPhone 15 Pro Max", "Pixel 5", "Galaxy S8", "Moto G4"];
const ANDROID = d => !/iPhone|iPad/.test(d);
const LUGARES = [   // [región, provincia, distrito, lima?]
  ["Lima (Metropolitana)", "Lima", "Miraflores", 1], ["Lima (Metropolitana)", "Lima", "San Juan de Lurigancho", 1], ["Lima (Metropolitana)", "Lima", "Comas", 1],
  ["Lima (Metropolitana)", "Lima", "Santiago de Surco", 1], ["Lima (Metropolitana)", "Lima", "Villa El Salvador", 1], ["Callao", "Callao", "Ventanilla", 1],
  ["Arequipa", "Arequipa", "Cayma", 0], ["Cusco", "Cusco", "Wanchaq", 0], ["Piura", "Piura", "Castilla", 0], ["La Libertad", "Trujillo", "Víctor Larco Herrera", 0],
  ["Loreto", "Maynas", "Iquitos", 0], ["Puno", "San Román", "Juliaca", 0], ["Junín", "Huancayo", "El Tambo", 0], ["Lambayeque", "Chiclayo", "Chiclayo", 0],
  ["Ica", "Ica", "Ica", 0], ["Lima (Provincias)", "Huaura", "Huacho", null],
];
const NOMBRES = ["María Fernanda Quispe", "José Luis Ccori", "Ñusta Huamán", "Rosa Elena Pérez de la Cruz", "Juan Carlos Mamani", "Lucía Ángeles", "Pedro", "Ana María Rodríguez Vásquez", "Jhon Smith", "Milagros Ruíz"];
const TAM = ["65x95", "45x65", "95x135"];

/* ---------- Revisiones de pantalla ---------- */
async function revisarPantalla(p, donde, sel = "body") {
  return p.evaluate(([donde, sel]) => {
    const out = [], raiz = document.querySelector(sel) || document.body;
    const vis = el => { if (el.closest("details:not([open])") && !el.closest("summary")) return false; const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05 && !el.closest("[hidden]"); };
    const enVista = r => r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
    // desborde horizontal
    if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`${donde}: la página se mueve de costado (${document.documentElement.scrollWidth}px > ${innerWidth}px)`);
    // textos: hojas con texto propio
    const hojas = [...raiz.querySelectorAll("h1,h2,h3,h4,p,span,b,strong,small,em,label,button,a,li,summary,div,del,s,i")].filter(el => vis(el) &&
      [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1));
    const cajas = hojas.map(el => {
      const rg = document.createRange(); rg.selectNodeContents(el); const rs = [...rg.getClientRects()].filter(r => r.width > 2 && r.height > 2);
      // recorta cada renglón por los contenedores con scroll u overflow oculto (lo tapado por la barra fija no se ve)
      const clips = []; for (let x = el.parentElement; x; x = x.parentElement) { const c = getComputedStyle(x); if (/(auto|scroll|hidden|clip)/.test(c.overflow + c.overflowY + c.overflowX) && x !== document.documentElement && x !== document.body) clips.push(x.getBoundingClientRect()); }
      const cl = r => clips.reduce((a, k) => ({ left: Math.max(a.left, k.left), right: Math.min(a.right, k.right), top: Math.max(a.top, k.top), bottom: Math.min(a.bottom, k.bottom) }), { left: r.left, right: r.right, top: r.top, bottom: r.bottom });
      return { el, rs: rs.map(cl).filter(r => r.right - r.left > 2 && r.bottom - r.top > 2) };
    }).filter(x => x.rs.length && x.rs.some(enVista));
    for (const { el } of cajas) {   // texto cortado
      const cs = getComputedStyle(el);
      if ((cs.overflow === "hidden" || cs.overflowX === "hidden" || cs.textOverflow === "ellipsis") && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0)
        out.push(`${donde}: texto cortado «${el.textContent.trim().slice(0, 50)}»`);
      const r = el.getBoundingClientRect();
      if (r.right > innerWidth + 1 && cs.position !== "fixed" && !el.closest("[class*=scroll],[class*=rail],[class*=track],[class*=slides],[class*=thumbs],[class*=marquee],.rel__grid,#relGrid")) out.push(`${donde}: texto sale de la pantalla «${el.textContent.trim().slice(0, 50)}»`);
    }
    for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) {   // textos encimados
      const A = cajas[i], B = cajas[j];
      if (A.el.contains(B.el) || B.el.contains(A.el)) continue;
      const btn = e => e.closest("button,a,label"); if (btn(A.el) && btn(A.el) === btn(B.el)) continue;   // renglones del mismo botón
      for (const a of A.rs) for (const b of B.rs) {
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > 4 && h > 5 && enVista(a) && enVista(b)) {
          // el de arriba tapa al de abajo: solo es problema si ninguno es una capa fija que el cliente puede cerrar (cookies) o la barra fija
          const fijo = e => { for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.position === "fixed" || c.position === "sticky") return true; } return false; };
          if (fijo(A.el) !== fijo(B.el)) continue;
          out.push(`${donde}: textos encimados «${A.el.textContent.trim().slice(0, 35)}» y «${B.el.textContent.trim().slice(0, 35)}»`); i = j = 1e9; break;
        }
      }
    }
    // imágenes rotas (cargadas o en vista)
    for (const im of raiz.querySelectorAll("img")) {
      if (!vis(im)) continue;
      const r = im.getBoundingClientRect(), pend = im.dataset.src || im.dataset.tarde;
      if (pend) { const cx = r.left + r.width / 2, cy = r.top + r.height / 2, arriba = cx >= 0 && cx < innerWidth && cy >= 0 && cy < innerHeight && document.elementFromPoint(cx, cy); if (arriba && (arriba === im || im.contains(arriba) || arriba.contains(im)) && !im.closest("[hidden]")) out.push(`${donde}: imagen a la vista que no cargó ${pend}`); continue; }
      if (im.complete && im.naturalWidth === 0 && im.getAttribute("src")) out.push(`${donde}: imagen rota ${im.currentSrc || im.src}`);
    }
    // fondos con imagen rota no se pueden medir aquí; el registro de red lo cubre
    // palabras que delatan datos rotos
    const txt = raiz.innerText;
    for (const malo of ["undefined", "NaN", "[object", "null ", "S/ null", "{{", "}}"]) if (txt.includes(malo)) out.push(`${donde}: aparece «${malo}» en el texto`);
    return [...new Set(out)];
  }, [donde, sel]);
}

function revisarMensaje(msg, c, total) {
  const f = [];
  if (!msg) return ["No se generó el mensaje de WhatsApp"];
  for (const malo of ["undefined", "NaN", "null", "[object", " ,", " :", "  "]) if (msg.replace(/\n {3}/g, "\n").includes(malo)) f.push(`Mensaje: contiene «${malo.replace(/ /g, "␣")}»`);
  if (!msg.includes(c.nombre)) f.push("Mensaje: falta el nombre");
  if (!msg.includes(soles(total))) f.push(`Mensaje: falta el total ${soles(total)}`);
  if (!/\*N\.° de pedido:\* CF-[A-Z0-9]{3,}/.test(msg)) f.push("Mensaje: falta el número de pedido");
  if (!msg.includes(c.lugar[2])) f.push("Mensaje: falta el distrito");
  if (c.lugar[3] === 1 && !msg.includes(c.dir)) f.push("Mensaje: falta la dirección");
  if (c.lugar[3] !== 1 && !/agencia Shalom u Olva/.test(msg)) f.push("Mensaje: falta la agencia de recojo");
  if (!msg.includes("El Amor de Cristo")) f.push("Mensaje: falta el nombre del cuadro");
  const cel = c.cel.replace(/\D/g, "").replace(/^51/, "").replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
  if (!msg.includes(cel)) f.push("Mensaje: falta el celular");
  if (c.pago === "adelantado" ? !/por adelantado/.test(msg) : c.lugar[3] === 1 ? !/al recibir/.test(msg) : !/adelanto de S\/ 20/.test(msg)) f.push("Mensaje: la forma de pago no coincide");
  if (msg.length > 900) f.push(`Mensaje muy largo (${msg.length} letras)`);
  return f;
}

/* ---------- Un cliente ---------- */
let browser;
async function cliente(c) {
  const desk = c.dev === "desktop";
  const d = desk ? { viewport: { width: 1366, height: 800 }, userAgent: devices["Desktop Chrome"].userAgent } : devices[c.dev];
  const a = desk ? { ua: "", barra: 0, src: "facebook" } : APPS[c.app];
  let vp = { ...d.viewport }; if (c.horizontal) vp = { width: vp.height, height: vp.width }; vp.height -= a.barra;
  const ctx = await browser.newContext({ ...d, viewport: vp, userAgent: d.userAgent + a.ua, locale: "es-PE", timezoneId: "America/Lima", deviceScaleFactor: 1, colorScheme: c.oscuro ? "dark" : "light" });
  const p = await ctx.newPage();
  const F = [], R = { pedidos: [], popups: [], rotas: [] };
  p.on("pageerror", e => F.push("Error de JavaScript: " + String(e).slice(0, 120)));
  p.on("response", r => { const u = r.url(); if (u.startsWith(BASE) && r.status() >= 400 && !/\/api\//.test(u)) R.rotas.push(`${r.status()} ${u.replace(BASE, "")}`); });
  await ctx.route(/googletagmanager|connect\.facebook|clarity\.ms|google-analytics|analytics\.tiktok/, r => r.fulfill({ status: 200, body: "" }));
  await ctx.route("**/api/**", r => { if (/\/api\/pedido/.test(r.request().url())) R.pedidos.push(JSON.parse(r.request().postData() || "{}")); r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  ctx.on("page", np => R.popups.push(np));
  await ctx.route(/wa\.me|whatsapp\.com/, r => r.fulfill({ status: 200, contentType: "text/html", body: "<h1>WhatsApp</h1>" }));
  const q = new URLSearchParams({ utm_source: a.src, utm_medium: "paid", utm_campaign: "navidad2026_amor_de_cristo", fbclid: "IwAR" + Math.random().toString(36).slice(2, 12) });
  if (c.t) q.set("t", c.t);
  let n = 0; const cap = async t => { if (CAPS) await p.screenshot({ path: `${CAPS}/${String(c.id).padStart(3, "0")}-${++n}-${t}.png` }); };
  try {
    await p.goto(BASE + PDP + "?" + q, { waitUntil: "networkidle" });
    await p.waitForTimeout(1500);
    F.push(...await revisarPantalla(p, "Llegada")); await cap("llegada");
    {   // abre con el tamaño más barato, salvo que el anuncio pida otro con ?t=
      const ini = c.t || "45x65", sel = await p.getAttribute('#opts [aria-checked="true"]', "data-id"), cpb = await p.locator("#cpb").innerText();
      if (sel !== ini) F.push(`Al llegar está marcado ${sel}, debía ser ${ini}`);
      if (!cpb.includes(soles(PRECIO[ini]))) F.push(`Al llegar el botón dice «${cpb.replace(/\s+/g, " ")}», debía decir ${soles(PRECIO[ini])}`);
    }
    // cookies
    const ck = p.locator(".consent [data-c=" + (c.cookies || "si") + "]");
    if (c.cookies !== "ignora" && await ck.count()) await ck.click();
    // recorre la ficha entera (carga perezosa) y revisa
    if (c.recorre) {
      const h = await p.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < h; y += Math.round(vp.height * 0.8)) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(900); const fx = await revisarPantalla(p, `Ficha (bajando, ${y}px)`); F.push(...fx); }
      await p.evaluate(() => scrollTo(0, 0));
    }
    // tamaño
    const t = c.tam;
    await p.locator(`#opts [data-id="${t}"]`).click();
    const ctaTxt = await p.locator("#cpb").innerText();
    if (!ctaTxt.includes(soles(PRECIO[t]))) F.push(`El botón dice «${ctaTxt.replace(/\s+/g, " ")}», se esperaba ${soles(PRECIO[t])}`);
    // cuadros extra desde «También te puede gustar»
    if (c.extras) {
      for (let k = 0; k < c.extras; k++) {
        if (k > 0) { await p.locator("#esX").click(); await p.waitForTimeout(250); }
        const b = p.locator(".rel__add").nth(k); await b.scrollIntoViewIfNeeded(); await b.click(); await p.waitForTimeout(350);
      }
    } else {
      await p.locator("#cpb").click();
    }
    await p.waitForSelector("#esOv:not([hidden])");
    await p.waitForTimeout(250);
    F.push(...await revisarPantalla(p, "Formulario", ".es")); await cap("formulario");
    // errores a propósito
    if (c.errores) {
      await p.locator('#esForm button[data-pago="Contra entrega"]').click({ force: true }); await p.waitForTimeout(250);
      const nErr = await p.locator("#esForm .err").count();
      if (nErr < 5) F.push(`Formulario vacío: solo marcó ${nErr} campos en rojo`);
      if (R.pedidos.length) F.push("Formulario vacío: igual registró un pedido");
      F.push(...await revisarPantalla(p, "Formulario con errores", ".es")); await cap("errores");
      await p.fill("input[name=celular]", "98765"); await p.locator('#esForm button[data-pago="Contra entrega"]').click({ force: true }); await p.waitForTimeout(200);
      if (!(await p.locator('[data-f="celular"].err').count())) F.push("Celular de 5 dígitos: no avisó que está mal");
      if (R.pedidos.length) F.push("Celular malo: igual registró un pedido");
    }
    // llena
    await p.fill("input[name=nombre]", c.nombre);
    await p.fill("input[name=celular]", c.cel);
    await p.selectOption("#esRegion", c.lugar[0]);
    const provs = await p.$eval("#esProv", s => [...s.options].map(o => o.value).filter(Boolean));
    const prov = provs.find(v => v.toLowerCase() === c.lugar[1].toLowerCase()) || provs.find(v => v.toLowerCase().includes(c.lugar[1].toLowerCase()));
    if (!prov) { F.push(`No aparece la provincia ${c.lugar[1]} en ${c.lugar[0]}`); throw new Error("sin provincia"); }
    await p.selectOption("#esProv", prov);
    const dists = await p.$eval("#esDist", s => [...s.options].map(o => o.value).filter(Boolean));
    const norm = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    const dist = dists.find(v => norm(v) === norm(c.lugar[2])) || dists.find(v => norm(v).includes(norm(c.lugar[2])));
    if (!dist) { F.push(`No aparece el distrito ${c.lugar[2]}`); throw new Error("sin distrito"); }
    await p.selectOption("#esDist", dist);
    c.lugar = [c.lugar[0], c.lugar[1], dist, c.lugar[3]];
    const lima = await p.evaluate(() => !document.querySelector('[data-f="direccion"]').hidden);
    if (c.lugar[3] !== null && !!c.lugar[3] !== lima) F.push(`${c.lugar[0]}: el formulario ${lima ? "pide dirección" : "no pide dirección"} y no debería`);
    c.lugar[3] = lima ? 1 : 0;
    if (lima) { await p.fill("input[name=direccion]", c.dir); if (c.ref) await p.fill("input[name=referencia]", c.ref); }
    await p.waitForTimeout(150);
    F.push(...await revisarPantalla(p, "Formulario lleno", ".es")); await cap("lleno");
    // totales que ve el cliente
    const totTxt = (await p.locator("#esTot").innerText()).trim();
    const cta = (await p.locator("#esCta").innerText()).trim();
    // envía
    const btn = c.pago === "adelantado" ? '#esForm button[data-pago^="Pago adelantado"]' : '#esForm button[data-pago="Contra entrega"]';
    await p.locator(btn).click({ force: true });
    await p.waitForTimeout(desk ? 800 : 3000);   // en el celular espera el respaldo de 2,5 s
    // pedido registrado
    if (R.pedidos.length !== 1) F.push(`Se registraron ${R.pedidos.length} pedidos (debía ser 1)`);
    const ped = R.pedidos[0] || {};
    const its = ped.items || [];
    const sub = its.reduce((s, i) => s + i.precio * i.qty, 0), nP = its.reduce((s, i) => s + i.qty, 0);
    const total = Math.round((sub - Math.round(sub * pctDe(nP) / 100)) * 100) / 100;
    if (its.length !== 1 + (c.extras || 0)) F.push(`El pedido tiene ${its.length} cuadros (debía ${1 + (c.extras || 0)})`);
    if (its[0] && its[0].precio !== PRECIO[t]) F.push(`Precio del cuadro en el pedido ${its[0].precio}, se esperaba ${PRECIO[t]}`);
    if (totTxt !== soles(total)) F.push(`Total en pantalla ${totTxt}, por cuenta debería ser ${soles(total)}`);
    if (c.pago !== "adelantado" && lima && !cta.includes(soles(total))) F.push(`Botón final «${cta}» no muestra ${soles(total)}`);
    if (!lima && !/ADELANTO/.test(cta)) F.push(`Provincia: el botón final dice «${cta}»`);
    if (ped.telefono && ped.telefono !== c.cel.replace(/\D/g, "").replace(/^51/, "")) F.push(`Celular guardado ${ped.telefono}`);
    // confirmación
    const done = await p.locator("#esDone").isVisible();
    if (!done) F.push("No se ve la pantalla de pedido tomado");
    F.push(...await revisarPantalla(p, "Pedido tomado", ".es")); await cap("tomado");
    const doneTxt = await p.locator("#doneTxt").innerText();
    if ((!lima || c.pago === "adelantado") && /No pagas nada/.test(doneTxt)) F.push("Confirmación: dice «No pagas nada» pero hay que pagar un adelanto");
    if (lima && c.pago !== "adelantado" && !/No pagas nada/.test(doneTxt)) F.push("Confirmación: no aclara que paga al recibir");
    const href = await p.locator("#doneWa").getAttribute("href");
    const msg = href && href.includes("text=") ? decodeURIComponent(href.split("text=")[1]) : "";
    F.push(...revisarMensaje(msg, c, total));
    if (!href || !href.startsWith("https://wa.me/51944136347")) F.push("El botón de WhatsApp no va al número de la tienda");
    if (desk) {
      if (!R.popups.length) F.push("Computadora: no se abrió WhatsApp en otra pestaña");
    } else {
      if (R.popups.length) F.push(`Celular: se abrió otra ventana (${R.popups.length}), eso confunde`);
      if (!p.url().includes(PDP)) F.push(`Celular: la página se fue a ${p.url().slice(0, 60)}`);
      const alt = p.locator("#doneWaAlt");
      if (!(await alt.isVisible())) F.push("Celular: si WhatsApp no abre, no aparece el enlace de respaldo");
      else if (!((await alt.getAttribute("href")) || "").startsWith("https://wa.me/")) F.push("Celular: el enlace de respaldo no va a wa.me");
    }
    c.msg = msg;
    // vuelve a la página después (recarga): debe ver su pedido tomado
    if (c.vuelve) {
      await p.reload({ waitUntil: "networkidle" }); await p.waitForTimeout(400);
      if (!(await p.locator("#esDone").isVisible())) F.push("Al volver a la página no ve su pedido tomado");
      F.push(...await revisarPantalla(p, "Al volver", ".es")); await cap("vuelve");
      if (c.vuelve === "otro") {
        await p.locator("#doneNew").click(); await p.waitForTimeout(200);
        if (!(await p.locator("#esForm").isVisible())) F.push("«Hacer otro pedido» no abre el formulario");
        const nom = await p.inputValue("input[name=nombre]"); if (nom !== c.nombre) F.push("«Hacer otro pedido» no recuerda el nombre");
      }
      if (c.vuelve === "volver") {
        await p.locator("#esX").click(); await p.waitForTimeout(300);
        if (await p.locator("#esOv").isVisible()) F.push("«Volver» no cierra la confirmación");
        if (!p.url().includes(PDP)) F.push("«Volver» sacó al cliente de la ficha");
      }
    }
  } catch (e) { if (!/sin (provincia|distrito)/.test(e.message)) F.push("La prueba se trabó: " + e.message.split("\n")[0].slice(0, 140)); await cap("trabada"); }
  F.push(...R.rotas.map(x => "Archivo que no carga: " + x));
  await ctx.close();
  return [...new Set(F)];
}

/* ---------- Los 100 casos ---------- */
const casos = [];
for (let i = 0; i < 100; i++) {
  const dev = i >= 96 ? "desktop" : CELUS[i % CELUS.length];
  const app = ANDROID(dev) ? (i % 2 ? "ig_and" : "fb_and") : (i % 3 ? "ig_ios" : "fb_ios");
  const lugar = LUGARES[i % LUGARES.length].slice();
  const c = { id: i + 1, dev, app, lugar, tam: TAM[i % 3], nombre: NOMBRES[i % NOMBRES.length],
    cel: ["987654321", "987 654 321", "+51 951 222 333", "945-111-222", "51912345678"][i % 5],
    dir: ["Av. Larco 1234, dpto. 502", "Jr. Los Pinos 456", "Mz. B Lt. 12, AA.HH. Señor de los Milagros", "Calle Las Begonias 789, int. 3, torre B, piso 12 (edificio azul con portón negro)"][i % 4],
    ref: i % 3 ? "frente al parque" : "", cookies: ["si", "no", "ignora"][i % 3], recorre: i % 10 === 0 };
  if (i >= 60 && i < 75) c.extras = i < 68 ? 1 : 2;
  if (i >= 75 && i < 85) c.pago = "adelantado";
  if (i >= 85 && i < 90) c.errores = true;
  if (i >= 90 && i < 96) c.vuelve = i % 2 ? "otro" : "volver";
  if (i === 30 || i === 31) c.horizontal = true;
  if (i === 40 || i === 41 || i === 98) c.oscuro = true;
  if (i === 50) c.t = "95x135";
  casos.push(c);
}

(async () => {
  browser = await chromium.launch();
  if (CAPS) fs.mkdirSync(CAPS, { recursive: true });
  const lista = SOLO ? casos.filter(c => c.id === SOLO) : casos;
  const res = [], cola = [...lista];
  await Promise.all(Array.from({ length: 4 }, async () => { while (cola.length) { const c = cola.shift(); const f = await cliente(c); res.push({ c, f });
    const tag = `${c.dev}${c.app && c.dev !== "desktop" ? " · " + c.app : ""} · ${c.tam} · ${c.lugar[2]}, ${c.lugar[0]}${c.extras ? ` · +${c.extras} cuadros` : ""}${c.pago ? " · pago adelantado" : ""}${c.errores ? " · con errores" : ""}${c.vuelve ? " · vuelve (" + c.vuelve + ")" : ""}${c.horizontal ? " · horizontal" : ""}${c.oscuro ? " · modo oscuro" : ""}`;
    console.log(`${f.length ? "✗" : "✓"} ${String(c.id).padStart(3)} ${tag}${f.map(x => "\n      · " + x).join("")}`); } }));
  res.sort((a, b) => a.c.id - b.c.id);
  const ok = res.filter(r => !r.f.length).length;
  console.log(`\n${ok}/${res.length} pruebas sin problemas`);
  const cuenta = {}; res.forEach(r => r.f.forEach(x => { const k = x.replace(/\d+px/g, "Npx"); cuenta[k] = (cuenta[k] || 0) + 1; }));
  Object.entries(cuenta).sort((a, b) => b[1] - a[1]).slice(0, 25).forEach(([k, v]) => console.log(`  ${String(v).padStart(3)} × ${k}`));
  const ej = res.find(r => r.c.msg && r.c.lugar[3] === 1 && !r.c.extras), ej2 = res.find(r => r.c.msg && r.c.lugar[3] === 0), ej3 = res.find(r => r.c.msg && r.c.extras === 2);
  for (const [t, r] of [["Lima", ej], ["Provincia", ej2], ["Con 3 cuadros", ej3]]) if (r) console.log(`\n--- Mensaje de WhatsApp (${t}, prueba ${r.c.id}) ---\n${r.c.msg}`);
  await browser.close();
  process.exit(ok === res.length ? 0 : 1);
})();
