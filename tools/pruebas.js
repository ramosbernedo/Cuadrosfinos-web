/* Pruebas de navegación, SEO y accesibilidad de Cuadros Finos.
   Uso: python3 -m http.server 8765  (en la raíz)  y luego  node tools/pruebas.js [http://localhost:8765]
   Requiere Playwright con Chromium. */
const { chromium } = require("playwright");
const BASE = process.argv[2] || "http://localhost:8765";
const results = []; let fails = 0;
const ok = (name, cond, extra = "") => { results.push(`${cond ? "✔" : "✘"} ${name}${extra ? " — " + extra : ""}`); if (!cond) fails++; };

async function newPage(b, vp = { width: 1366, height: 860 }) {
  const p = await b.newPage({ viewport: vp });
  p._errors = [];
  p.on("pageerror", e => p._errors.push(e.message));
  // El servidor local de prueba no tiene /api/ (responde 501) y la red puede bloquear Google, Meta o Clarity: eso no es un error de la web
  const ajeno = t => /fonts\.(googleapis|gstatic)|wa\.me|googletagmanager|google-analytics|facebook\.(net|com)|clarity\.ms|\/api\/|status of 501|ERR_TUNNEL_CONNECTION_FAILED/.test(t);
  p.on("console", m => m.type() === "error" && !ajeno(m.text()) && p._errors.push(m.text()));
  // Al abrir un cuadro se cortan a propósito las descargas pendientes del catálogo (net::ERR_ABORTED)
  p.on("requestfailed", r => !ajeno(r.url()) && !/ERR_ABORTED/.test((r.failure() || {}).errorText || "") && p._errors.push("falló " + r.url()));
  p.on("response", r => r.status() >= 400 && r.url().startsWith(BASE) && !(r.status() === 501 && r.url().includes("/api/")) && p._errors.push(`${r.status()} ${r.url()}`));
  return p;
}

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const ctx = await b.newContext();
  const get = async u => { const r = await ctx.request.get(BASE + u, { failOnStatusCode: false }); return { status: r.status(), text: () => r.text() }; };

  /* 1. Recorrer todo el sitio desde el sitemap */
  const sm = await (await get("/sitemap.xml")).text();
  const urls = [...sm.matchAll(/<loc>https?:\/\/[^/]+(\/[^<]*)<\/loc>/g)].map(m => m[1]).filter(u => !/\.(webp|jpg|png)$/.test(u));
  ok("Sitemap con todas las páginas", urls.length >= 94, `${urls.length} URLs`);
  const titles = new Map(), descs = new Map(); let seoBad = [], overflow = [], errs = [], linkSet = new Set();
  const p = await newPage(b, { width: 390, height: 844 });
  for (const u of urls) {
    p._errors = [];
    const r = await p.goto(BASE + u, { waitUntil: "domcontentloaded" });
    await p.waitForTimeout(60);
    if (!r || r.status() !== 200) { errs.push(`${u} → ${r && r.status()}`); continue; }
    const info = await p.evaluate(() => {
      const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map(s => { try { JSON.parse(s.textContent); return true; } catch { return false; } });
      return {
        title: document.title, desc: document.querySelector('meta[name=description]')?.content || "",
        canon: document.querySelector('link[rel=canonical]')?.href || "", h1: document.querySelectorAll("h1").length,
        ldOk: ld.length > 0 && ld.every(Boolean), og: !!document.querySelector('meta[property="og:image"]'),
        noAlt: [...document.images].filter(i => !i.hasAttribute("alt")).length,
        sw: document.documentElement.scrollWidth, lang: document.documentElement.lang,
        links: [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute("href").split("#")[0].split("?")[0]),
      };
    });
    info.links.forEach(l => linkSet.add(l));
    if (titles.has(info.title)) seoBad.push(`título duplicado ${u}`); titles.set(info.title, u);
    if (descs.has(info.desc)) seoBad.push(`descripción duplicada ${u}`); descs.set(info.desc, u);
    if (info.desc.length < 50 || info.desc.length > 170) seoBad.push(`descripción ${info.desc.length} car. ${u}`);
    if (info.title.length > 75) seoBad.push(`título largo (${info.title.length}) ${u}`);
    if (!info.canon.endsWith(u)) seoBad.push(`canonical ${u}`);
    if (info.h1 !== 1) seoBad.push(`${info.h1} h1 en ${u}`);
    if (!info.ldOk) seoBad.push(`JSON-LD ${u}`);
    if (!info.og) seoBad.push(`og:image ${u}`);
    if (info.noAlt) seoBad.push(`${info.noAlt} imágenes sin alt ${u}`);
    if (info.lang !== "es-PE") seoBad.push(`lang ${u}`);
    if (info.sw > 391) overflow.push(`${u} (${info.sw}px)`);
    if (p._errors.length) errs.push(`${u}: ${p._errors.slice(0, 2).join(" | ")}`);
  }
  ok("Todas las páginas cargan sin errores (celular 390 px)", !errs.length, errs.slice(0, 5).join("; "));
  ok("SEO por página (título, descripción, canonical, 1 h1, JSON-LD, og, alt, idioma)", !seoBad.length, seoBad.slice(0, 6).join("; "));
  ok("Sin desplazamiento horizontal en celular", !overflow.length, overflow.slice(0, 5).join("; "));
  const broken = [];
  for (const l of linkSet) { if (/\.(xml|txt|webmanifest)$/.test(l)) continue; const r = await get(l); if (r.status !== 200) broken.push(`${l} ${r.status}`); }
  ok("Enlaces internos sin romper", !broken.length, `${linkSet.size} enlaces revisados${broken.length ? ": " + broken.join(", ") : ""}`);
  for (const f of ["/robots.txt", "/llms.txt", "/llms-full.txt", "/manifest.webmanifest", "/404.html", "/img/og/inicio.jpg", "/img/icon-512.png"]) {
    const r = await get(f); ok(`Existe ${f}`, r.status === 200);
  }
  await p.close();

  /* 2. Tarjeta → página del cuadro, Atrás conserva el catálogo */
  for (const [name, vp] of [["escritorio", { width: 1366, height: 860 }], ["celular", { width: 390, height: 844 }]]) {
    const q = await newPage(b, vp);
    await q.goto(BASE + "/cuadros/?c=poder", { waitUntil: "networkidle" });
    await q.locator('#grid .card[data-s="gorila-respeto"]').scrollIntoViewIfNeeded();
    const y0 = await q.evaluate(() => scrollY);
    await Promise.all([q.waitForURL("**/cuadro/gorila-respeto/"), q.click('#grid .card[data-s="gorila-respeto"] .card__open')]); await q.waitForLoadState("networkidle");
    ok(`[${name}] Tocar un cuadro abre su página propia`, q.url().endsWith("/cuadro/gorila-respeto/") && (await q.textContent("h1")).includes("Gorila"));
    ok(`[${name}] Ficha: precio visible y tamaños para elegir`, (await q.textContent("#pNow")).includes("S/") && (await q.$$eval("#opts [data-id]", o => o.length)) >= 2);
    ok(`[${name}] Ficha: botón principal de compra visible`, await q.isVisible("#cpb"));
    if (name === "celular") {
      await q.evaluate(() => scrollTo(0, document.getElementById("cpb").getBoundingClientRect().bottom + scrollY + 600)); await q.waitForTimeout(450);
      ok("[celular] Al bajar aparece el botón de compra fijo", await q.evaluate(() => document.getElementById("sticky").classList.contains("is-on")));
      await q.evaluate(() => document.getElementById("cpb").scrollIntoView({ block: "center" })); await q.waitForTimeout(450);
      ok("[celular] El botón fijo se oculta cuando se ve el botón principal", !(await q.evaluate(() => document.getElementById("sticky").classList.contains("is-on"))));
    }
    await q.goBack(); await q.waitForLoadState("networkidle"); await q.waitForTimeout(300);
    ok(`[${name}] Atrás vuelve al catálogo con el filtro`, new URL(q.url()).search.includes("c=poder") && /de \d+ cuadros/.test(await q.textContent("#count")));
    ok(`[${name}] …y en el mismo lugar de la página`, Math.abs((await q.evaluate(() => scrollY)) - y0) < 400, `${y0} → ${await q.evaluate(() => scrollY)}`);
    ok(`[${name}] Sin errores de JavaScript`, !q._errors.length, q._errors.slice(0, 3).join(" | "));
    await q.close();
  }

  /* 3. Teclado */
  {
    const q = await newPage(b);
    await q.goto(BASE + "/", { waitUntil: "networkidle" });
    await q.keyboard.press("Tab");
    ok("Primer Tab: enlace «Saltar al contenido»", (await q.evaluate(() => document.activeElement.className)) === "skip");
    await q.keyboard.press("Enter");
    ok("«Saltar al contenido» lleva al contenido", (await q.evaluate(() => location.hash)) === "#main");
    await q.goto(BASE + "/cuadros/", { waitUntil: "networkidle" });
    const s1 = await q.getAttribute("#grid .card:not([hidden])", "data-s");
    await q.focus(`#grid .card[data-s="${s1}"] .card__open`);
    await Promise.all([q.waitForURL(`**/cuadro/${s1}/`), q.keyboard.press("Enter")]);
    ok("Enter en un cuadro abre su página", q.url().endsWith(`/cuadro/${s1}/`));
    await q.goto(BASE + "/", { waitUntil: "networkidle" });
    await q.keyboard.press("/"); await q.waitForTimeout(200);
    ok("Tecla / abre la búsqueda", await q.evaluate(() => document.querySelector("#search").open));
    await q.keyboard.type("machu"); await q.waitForTimeout(150); await q.keyboard.press("Enter"); await q.waitForTimeout(400);
    ok("Buscar «machu» + Enter abre Machu Picchu", q.url().includes("/cuadro/machu-picchu"), q.url());
    await q.goto(BASE + "/cuadros/", { waitUntil: "networkidle" });
    await q.focus('#colFilters [data-col="fe"]'); await q.keyboard.press("ArrowRight");
    ok("Flechas recorren las pestañas de colección", (await q.evaluate(() => document.activeElement.dataset.col)) === "abstracto");
    await q.close();
  }

  /* 4. Filtros, búsqueda y URLs con parámetros */
  {
    const q = await newPage(b);
    await q.goto(BASE + "/cuadros/?q=leon", { waitUntil: "networkidle" });
    const n = await q.$$eval("#grid .card", c => c.length);
    ok("?q=leon filtra el catálogo (búsqueda sin tildes)", n > 0 && n < 84, `${n} resultados`);
    await q.goto(BASE + "/cuadros/?c=fe&amb=dormitorio", { waitUntil: "networkidle" });
    ok("?c=fe&amb=dormitorio aplica ambos filtros", /de \d+ cuadros/.test(await q.textContent("#count")) && (await q.textContent("#filtersSum")).includes("Dormitorio"));
    await q.click('#colFilters [data-col="poder"]');
    ok("Elegir Poder muestra subcolecciones", (await q.$$eval("#subFilters .chip", c => c.length)) === 4);
    ok("La URL guarda el filtro (se puede compartir)", q.url().includes("c=poder"));
    await q.fill("#q", "zzzz"); await q.waitForTimeout(300);
    ok("Sin resultados muestra mensaje y salida", await q.isVisible("#empty"));
    await q.click("#clearFilters");
    ok("«Ver todos» limpia filtros", /^\d+ cuadros$/.test(await q.textContent("#count")));
    await q.goto(BASE + "/cuadros-religiosos/", { waitUntil: "networkidle" });
    ok("Página de colección llega filtrada", (await q.$eval('#colFilters [data-col="fe"]', e => e.getAttribute("aria-selected"))) === "true" && (await q.textContent("#count")).startsWith((await q.textContent('#colFilters [data-col="fe"] small')) + " de"));
    await q.goto(BASE + "/cuadros-para-sala/", { waitUntil: "networkidle" });
    ok("Página de ambiente llega filtrada (sin filtro visible)", (await q.textContent("#filtersSum")).includes("Sala") && /^\d+ de \d+ cuadros$/.test(await q.textContent("#count")));
    await q.click('#colFilters [data-col="fe"]');
    ok("Sala + Religiosos: el conteo coincide con el chip", (await q.textContent("#count")).startsWith((await q.textContent('#colFilters [data-col="fe"] small')) + " de"));
    ok("«Quitar filtros» aparece y vuelve a la sala", await q.isVisible("#resetFilters") && (await q.click("#resetFilters"), (await q.getAttribute('#colFilters [data-col=""]', "aria-selected")) === "true"));
    await q.goto(BASE + "/cuadros/", { waitUntil: "networkidle" });
    ok("Todos los cuadros: 24 cuadros y «Ver más»", (await q.$$eval("#grid .card:not([hidden])", c => c.length)) === 24 && await q.isVisible("#more"));
    await q.click("#more"); ok("«Ver más» agrega cuadros", (await q.$$eval("#grid .card:not([hidden])", c => c.length)) > 24);
    await q.goto(BASE + "/#catalogo", { waitUntil: "networkidle" });
    ok("El enlace viejo /#catalogo lleva a /cuadros/", new URL(q.url()).pathname === "/cuadros/");
    await q.goto(BASE + "/?q=leon", { waitUntil: "networkidle" });
    ok("La búsqueda vieja /?q=leon llega filtrada a /cuadros/", q.url().includes("/cuadros/?q=leon") && (await q.inputValue("#q")) === "leon");
    await q.goto(BASE + "/cuadros/?q=abogados", { waitUntil: "networkidle" });
    ok("Buscar «abogados» encuentra cuadros (palabras clave y plurales)", (await q.$$eval("#grid .card", c => c.length)) >= 2);
    await q.goto(BASE + "/cuadros/?q=submarino", { waitUntil: "networkidle" });
    ok("Sin resultados sugiere temas", await q.isVisible("#empty .pills a"));
    ok("Menú con los temas a la vista (Sala, Religiosos…)", await q.isVisible('#nav a.nav__top[href="/cuadros-religiosos/"]') && await q.isVisible('#nav a.nav__top[href="/cuadros-para-sala/"]'));
    await q.goto(BASE + "/cuadros/", { waitUntil: "networkidle" }); await q.click('#fmtFilters [data-fmt="3"]'); await q.waitForTimeout(200);
    ok("Formato «3 piezas» deja solo trípticos", (await q.$$eval("#grid .card", c => c.length)) === Number(await q.textContent('#fmtFilters [data-fmt="3"] small')) && Number(await q.textContent('#fmtFilters [data-fmt="3"] small')) >= 2);
    ok("Sin errores en filtros", !q._errors.length, q._errors.join(" | "));
    await q.close();
  }

  /* 5. Un solo camino de compra: todo llega a la ficha del cuadro (sin carrito) */
  {
    const q = await newPage(b, { width: 390, height: 844 });
    await q.goto(BASE + "/cuadros/", { waitUntil: "networkidle" });
    await q.evaluate(() => localStorage.clear()); await q.reload({ waitUntil: "networkidle" });
    ok("Las tarjetas no tienen «+» ni hay carrito", !(await q.$$eval("[data-add], .card__add", c => c.length)) && !(await q.$("#openBag")) && !(await q.$("#bag")));
    await Promise.all([q.waitForURL("**/cuadro/gorila-respeto/"), q.click('#grid .card[data-s="gorila-respeto"] .card__open')]);
    ok("Tocar el cuadro abre su ficha", q.url().endsWith("/cuadro/gorila-respeto/"));
    // Varios cuadros (desde la guía o un enlace): la ficha del primero con el formulario abierto y los demás en el pedido
    await q.goto(BASE + "/cuadro/gorila-respeto/?con=leon-fuerza,aguila-vision", { waitUntil: "networkidle" }); await q.waitForTimeout(300);
    ok("?con= abre el formulario con los 3 cuadros", !(await q.$eval("#esOv", e => e.hidden)) && (await q.$$eval("#cart .cart__row", r => r.length)) === 3, String(await q.$$eval("#cart .cart__row", r => r.length)));
    ok("?con= aplica el descuento por cantidad y se quita de la dirección", !(await q.$eval("#esDescR", e => e.hidden)) && !q.url().includes("con="));
    await q.goto(BASE + "/?seleccion=leon-fuerza*2,aguila-vision", { waitUntil: "networkidle" }); await q.waitForTimeout(300);
    ok("Enlace viejo de selección compartida va a la ficha con el pedido", q.url().includes("/cuadro/leon-fuerza/") && (await q.$$eval("#cart .cart__row", r => r.length)) === 2, q.url());
    // Quien tenía cuadros en el carrito viejo: salen primero en «Combina con», sin meterse solos al pedido
    await q.evaluate(() => { localStorage.removeItem("cf_lienzo_ultimo"); localStorage.setItem("cf_bag", JSON.stringify([{ s: "aguila-vision", f: null, qty: 1 }])); });
    await q.goto(BASE + "/cuadro/gorila-respeto/", { waitUntil: "networkidle" });
    await q.click("#cpb"); await q.waitForTimeout(300);
    ok("El carrito viejo no cambia el pedido", (await q.$$eval("#cart .cart__row", r => r.length)) === 1);
    await q.click("#addMore"); await q.waitForTimeout(200);
    ok("…y sus cuadros salen primero en «Combina con»", (await q.$$eval("#esThumbs .jc b", b => b.map(x => x.textContent)))[1] === "Águila visión" || (await q.$eval("#esThumbs .jc:nth-child(2)", e => e.innerHTML)).includes("aguila-vision"));
    ok("Sin errores en el camino de compra", !q._errors.length, q._errors.join(" | "));
    await q.close();
  }

  /* 6. Ficha como página, vista en pared, guía y menú */
  {
    const q = await newPage(b, { width: 390, height: 844 });
    await q.goto(BASE + "/cuadro/foco-disciplina-ejecucion/", { waitUntil: "networkidle" });
    ok("Página del cuadro: h1 con el nombre", (await q.textContent("h1")).includes("Foco"));
    ok("Ficha con galería de varias fotos", (await q.$$eval("#track > *", v => v.length)) >= 3);
    const p0 = await q.textContent("#pNow");
    await q.click("#opts [data-id] >> nth=-1"); await q.waitForTimeout(200);
    ok("Elegir otro tamaño cambia el precio", (await q.textContent("#pNow")) !== p0 && (await q.getAttribute("#opts [data-id] >> nth=-1", "aria-checked")) === "true");
    await q.click("#zoomBtn"); await q.waitForTimeout(300);
    ok("Zoom abre la imagen a pantalla completa", await q.isVisible("#zoom") && await q.evaluate(() => document.querySelector("#zoomImg").naturalWidth > 0));
    ok("La imagen no se guarda con clic derecho", await q.evaluate(() => { const ev = new MouseEvent("contextmenu", { bubbles: true, cancelable: true }); document.querySelector("#zoomImg").dispatchEvent(ev); return ev.defaultPrevented; }));
    await q.keyboard.press("Escape"); await q.waitForTimeout(300);
    ok("Escape cierra el zoom", !(await q.isVisible("#zoom")));
    await q.click("#cpb"); await q.waitForTimeout(400);
    ok("El botón de compra abre el pedido contra entrega", await q.isVisible("#esOv") && await q.isVisible("#esForm"));
    await q.keyboard.press("Escape"); await q.waitForTimeout(400);
    ok("Escape cierra el pedido", !(await q.isVisible("#esOv")));
    for (const [slug, txt] of [["familia-apellido", "Quispe Mamani"], ["bendice-este-hogar", "Familia Torres"], ["tu-ciudad", "Trujillo"], ["nuestra-fecha", "Rosa & Juan"], ["tu-cielo", "12/05/2019"]]) {
      await q.goto(BASE + "/cuadro/" + slug + "/", { waitUntil: "networkidle" });
      await q.evaluate(k => localStorage.removeItem("cf_pers_" + k), slug);
      if (slug === "familia-apellido") { await q.reload({ waitUntil: "networkidle" }); await q.click("#cpb"); await q.waitForTimeout(300);
        ok("Personalizado: pide sus datos antes de comprar", !(await q.isVisible("#esOv")) && (await q.getAttribute("#pers input >> nth=0", "aria-invalid")) === "true"); }
      await q.fill("#pers input >> nth=0", txt); await q.waitForTimeout(400);
      // La vista previa se pinta como fondo (variable CSS --art) con el SVG de lo que escribes
      const enArte = await q.evaluate(t => { const v = decodeURIComponent(document.documentElement.style.getPropertyValue("--art") || "").toUpperCase(); const k = t.toUpperCase().replace(/^FAMILIA /, ""); return v.startsWith('URL("DATA:IMAGE/SVG') && (v.includes(k) || v.includes(k.replace("&", "&AMP;"))); }, txt);
      ok(`Personalizado ${slug}: la vista previa muestra lo que escribes`, enArte);
    }
    await q.click("#navToggle"); await q.waitForTimeout(450);
    ok("Menú móvil abre", (await q.getAttribute("#navToggle", "aria-expanded")) === "true" && await q.isVisible("#navLinks a"));
    ok("Menú móvil muestra los temas", await q.isVisible('#ddTem a[href="/cuadros-religiosos/"]'));
    await q.keyboard.press("Escape");
    ok("Escape cierra el menú móvil", (await q.getAttribute("#navToggle", "aria-expanded")) === "false");
    await q.goto(BASE + "/", { waitUntil: "networkidle" });
    const nFotos = await q.$$eval(".hero__slide", s => s.length), k = Math.min(2, nFotos - 1);
    if (k > 0) { await q.locator(".hero__dots button").nth(k).dispatchEvent("click"); await q.waitForTimeout(300); } // en el celular los puntos se ocultan; la lógica sigue
    ok("Portada: la foto y su pie coinciden (y los puntos la cambian si hay varias)", (await q.$eval(".hero__slide.is-on", i => i.dataset.pie)) === (await q.textContent("#heroCapTxt")) && (await q.$$eval(".hero__slide", s => s.findIndex(x => x.classList.contains("is-on")))) === k);
    await q.locator("[data-open-quiz]:visible").first().click();
    await q.click('#qOpts [data-v="mi"]'); await q.click('#qOpts [data-v="sala"]'); await q.click('#qOpts [data-back]');
    ok("Guía: «Volver» regresa al paso anterior", (await q.textContent("#qStep")) === "Paso 2 de 4");
    await q.click('#qOpts [data-v="sala"]'); await q.click('#qOpts [data-v="3"]'); await q.click('#qOpts [data-v="fe"]');
    ok("Guía: arma 3 cuadros a escala en la pared", (await q.$$eval("#qRes .scene__art .pf", c => c.length)) === 3 && (await q.$$eval("#qRes .qset li", c => c.length)) === 3);
    const antes = await q.$$eval("#qRes .qset b", b => b.map(x => x.textContent).join("|"));
    await q.click('#qRes [data-swap="0"]');
    ok("Guía: «Cambiar» reemplaza un cuadro", antes !== (await q.$$eval("#qRes .qset b", b => b.map(x => x.textContent).join("|"))));
    ok("Guía: dice a qué altura colgarlos y sugiere más", (await q.textContent("#qRes .quiz__tips")).includes("sofá") && (await q.$$eval("#qRes .card", c => c.length)) > 0);
    await q.click("#qAgain"); await q.click('#qOpts [data-v="regalo"]'); await q.click('#qOpts [data-v="pareja"]');
    ok("Guía de regalo: recomienda uno con el porqué y dos ideas más", (await q.textContent("#qRes .quiz__pick")).length > 0 && (await q.$$eval("#qRes .qset li", c => c.length)) === 2);
    await q.click("#qAgain"); await q.click('#qOpts [data-v="mi"]'); await q.click('#qOpts [data-v="sala"]'); await q.click('#qOpts [data-v="3"]'); await q.click('#qOpts [data-v="fe"]');
    await Promise.all([q.waitForURL("**/cuadro/**"), q.click("#qRes .card__open >> nth=0")]);
    ok("Guía: tocar una recomendación abre su página", q.url().includes("/cuadro/"));
    await q.goto(BASE + "/", { waitUntil: "networkidle" }); await q.locator("[data-open-quiz]:visible").first().click();
    await q.click('#qOpts [data-v="mi"]'); await q.click('#qOpts [data-v="sala"]'); await q.click('#qOpts [data-v="3"]'); await q.click('#qOpts [data-v="fe"]');
    const precioGuia = (await q.textContent("#qRes .quiz__price b")).trim();
    await Promise.all([q.waitForURL("**/cuadro/**"), q.click("#qAddAll")]); await q.waitForTimeout(400);
    ok("Guía: «Pedir los 3» abre la ficha con el formulario y los 3 cuadros", !(await q.$eval("#esOv", e => e.hidden)) && (await q.$$eval("#cart .cart__row", r => r.length)) === 3);
    ok("Guía: el precio de la guía es el mismo del formulario", precioGuia === (await q.textContent("#esTot")).trim(), `${precioGuia} vs ${await q.textContent("#esTot")}`);
    await q.goto(BASE + "/#cuadro/tigre-en-el-agua", { waitUntil: "networkidle" });
    ok("Enlaces antiguos #cuadro/… redirigen", q.url().endsWith("/cuadro/tigre-en-el-agua/"));
    await q.goto(BASE + "/cuadro/leon-fuerza/", { waitUntil: "networkidle" });
    await q.goto(BASE + "/", { waitUntil: "networkidle" });
    ok("«Vistos recientemente» aparece tras ver varios cuadros", await q.isVisible("#recent") && (await q.$$eval("#recentGrid .card", c => c.length)) >= 2);
    await q.goto(BASE + "/404.html", { waitUntil: "networkidle" });
    ok("Página 404 con salida al catálogo", (await q.textContent("h1")).length > 0 && (await q.$$eval(".card", c => c.length)) > 0);
    ok("Sin errores", !q._errors.length, q._errors.join(" | "));
    await q.close();
  }

  /* 7. Medición: el embudo completo deja sus eventos */
  {
    const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
    const q = await ctx2.newPage(); const ev = []; const ext = [];
    q.on("console", m => { const t = m.text(); const mm = t.match(/\[medición\] (\S+)/); if (mm) ev.push(mm[1]); });
    ctx2.on("request", r => { if (/googletagmanager|facebook\.net|clarity\.ms/.test(r.url())) ext.push(r.url()); });
    ctx2.on("page", np => np.close().catch(() => {}));
    await q.goto(BASE + "/?medir=debug", { waitUntil: "networkidle" });
    await q.goto(BASE + "/cuadros/?c=poder", { waitUntil: "networkidle" });
    await Promise.all([q.waitForURL("**/cuadro/gorila-respeto/"), q.click('#grid .card[data-s="gorila-respeto"] .card__open')]);
    await q.waitForLoadState("networkidle");
    await q.click("#opts [data-id] >> nth=0"); await q.waitForTimeout(200);
    await q.click("#cpb"); await q.waitForTimeout(400);
    await q.fill("#esForm [name=nombre]", "Prueba Medición");
    await q.fill("#esForm [name=celular]", "987654321");
    await q.selectOption("#esForm [name=region]", "Lima (Metropolitana)"); await q.waitForTimeout(200);
    const provM = await q.$$eval("#esForm [name=provincia] option", o => o.map(x => x.value).filter(Boolean));
    if (provM.length) await q.selectOption("#esForm [name=provincia]", provM[0]);
    const dist = await q.$$eval("#esForm [name=distrito] option", o => o.map(x => x.value).filter(Boolean));
    await q.selectOption("#esForm [name=distrito]", dist[0]);
    await q.fill("#esForm [name=direccion]", "Av. Siempre Viva 123");
    await q.click('#esForm button[data-pago="Contra entrega"]', { force: true }); await q.waitForTimeout(600);
    const codigo = (await q.textContent("#doneCode")) || "";
    const need = ["view_item_list", "select_item", "view_item", "add_to_cart", "begin_checkout", "add_shipping_info", "add_payment_info", "generate_lead"];
    const miss = need.filter(n => !ev.includes(n));
    ok("Medición: el embudo completo registra sus 8 pasos", !miss.length, miss.length ? "faltan: " + miss.join(", ") : ev.join(" → "));
    ok("Medición: el pedido contra entrega lleva un código para identificarlo", /^CF-[2-9A-Z]{4}$/.test(codigo.trim()) && decodeURIComponent(await q.getAttribute("#doneWa", "href")).includes(codigo.trim()), codigo);
    const ids = await q.evaluate(() => { const m = (window.CATALOGO && CATALOGO.config.medicion) || {}; return !!(m.ga4 || m.metaPixel || m.clarity); });
    if (!ids) ok("Medición: sin IDs configurados no se carga nada de terceros ni aviso de cookies", !ext.length && !(await q.$(".consent")));
    else {
      // Con IDs: hay aviso de cookies, el Píxel carga al entrar (se puede rechazar) y el aviso no tapa la barra de compra
      await q.goto(BASE + "/cuadro/leon-fuerza/", { waitUntil: "networkidle" }); await q.waitForTimeout(1600);
      const tapa = await q.evaluate(() => { const c = document.querySelector(".consent");
        if (!c) return "sin aviso"; if (!c.closest("footer")) return "no está en el pie de página";
        return ["fixed", "sticky"].includes(getComputedStyle(c).position) ? "es flotante" : ""; });
      const pixel = await q.evaluate(() => typeof fbq === "function");
      ok("Medición: con IDs hay aviso de cookies, el Píxel carga al entrar y el aviso va en el pie de página (no flota)", !tapa && pixel, tapa || (pixel ? "" : "sin fbq"));
      // «No acepto»: se guarda el rechazo y al recargar no hay Píxel ni aviso (click por evaluate: el formulario de compra puede tapar el aviso)
      await q.evaluate(() => document.querySelector('.consent [data-c="no"]').click());
      const guardado = await q.evaluate(() => localStorage.getItem("cf_consent"));
      await q.reload({ waitUntil: "networkidle" }); await q.waitForTimeout(400);
      const tras = await q.evaluate(() => ({ fbq: typeof fbq, aviso: !!document.querySelector(".consent") }));
      ok("Medición: «No acepto» guarda el rechazo y al recargar no carga el Píxel ni el aviso", guardado === "no" && tras.fbq === "undefined" && !tras.aviso, `cf_consent=${guardado} fbq=${tras.fbq} aviso=${tras.aviso}`);
      await q.goto(BASE + "/privacidad/", { waitUntil: "networkidle" });
      const priv = await q.evaluate(() => ({ estado: document.querySelector("[data-cookies-estado]")?.textContent, boton: !!document.querySelector('[data-cookies="no"]') }));
      ok("Medición: /privacidad/ muestra «Desactivadas» y tiene el botón para desactivar cookies", priv.estado === "Desactivadas" && priv.boton, JSON.stringify(priv));
      await q.evaluate(() => localStorage.removeItem("cf_consent"));
    }
    await q.goto(BASE + "/cuadro/leon-fuerza/?utm_source=instagram&utm_campaign=prueba", { waitUntil: "networkidle" });
    ok("Medición: guarda el origen de la visita (UTM) para atribuir el pedido", (await q.evaluate(() => CFTrack.origen().utm_source)) === "instagram");
    await q.evaluate(() => localStorage.removeItem("cf_medir_debug"));
    await ctx2.close();
  }

  await b.close();
  console.log(results.join("\n"));
  console.log(`\n${results.length - fails} de ${results.length} pruebas OK`);
  process.exit(fails ? 1 : 0);
})();
