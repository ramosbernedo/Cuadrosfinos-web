/* Cuadros Finos — ficha de cuadro en lienzo (todas las fichas /cuadro/<slug>/).
   La configuración de cada cuadro (nombre, obra, tamaños y precios) viene en window.PDP, que escribe tools/build.py
   a partir de data/catalogo.json (config.lienzo). */
// Las obras no se guardan con clic derecho, pulsación larga ni arrastrándolas (la captura de pantalla no se puede impedir)
document.addEventListener("contextmenu", e => { if (e.target.closest && e.target.closest("img, picture, svg, #track, #zoom")) e.preventDefault(); });
document.addEventListener("dragstart", e => { if (e.target.tagName === "IMG") e.preventDefault(); });
// Corre después de data.js y medicion.js (diferidos) para tener la configuración y la medición
document.addEventListener("DOMContentLoaded", () => {
"use strict";
if (!window.PDP) return;
// Lo común a todas las fichas; cada cuadro trae lo suyo en window.PDP (nombre, obra, tamaños, precios…)
const LIENZO = Object.assign({
  fotos: [], img: {},
  envioLimaNombre: "Envío a domicilio gratis",
  pagosLima: "efectivo, Yape, Plin o transferencia",
  envioProvNombre: "Envío por Olva o Shalom GRATIS",
  adelantoProvincia: 20,  // S/ que adelanta el cliente de provincia (Yape o Plin); el resto lo paga antes de recoger
  envioProvTexto: "Adelantas S/ 20 y pagas el resto antes de recoger.",
  diasLima: [2, 3], diasProvincia: [3, 4],   // días hábiles
  combo: { max: 10 },
  fabricantes: "", fotoTaller: "",
  empresa: { razonSocial: "", ruc: "", direccion: "" },
}, window.PDP);
const CAT = window.CATALOGO || { config: {}, productos: [] };
const CFG = Object.assign({ whatsapp: "51944136347", whatsappVisible: "944 136 347", correo: "", precio: { pieza: 84 } }, CAT.config || {});
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const T = (n, p) => { try { window.CFTrack && CFTrack.track(n, p); } catch {} };
const soles = n => { n = Number(n); return `S/ ${Number.isInteger(n) ? n : n.toFixed(2)}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const wa = msg => `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`;
// En el celular WhatsApp se abre directo en la app (sin la página intermedia de wa.me, que confundía y hacía retroceder)
const waApp = msg => `whatsapp://send?phone=${CFG.whatsapp}&text=${encodeURIComponent(msg)}`;
const MOVIL = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
const byId = (id, lista = LIENZO.tamanos) => lista.find(t => t.id === id) || lista[{ "67x47": 0, "97x67": 1, "135x97": 2 }[id]];
// Tamaño elegido al abrir: el de la URL (?t=), si no el «más elegido», si no el por defecto
const S = { t: byId(new URLSearchParams(location.search).get("t")) || LIENZO.tamanos.find(x => x.popular) || LIENZO.tamanos[0], qty: 1, i: 0 };
const root = document.documentElement.style;
const OBRAS = LIENZO.obras && LIENZO.obras.length ? LIENZO.obras : [LIENZO.obra];   // tríptico o díptico: una obra por pieza
const NP = OBRAS.length;
const urlCss = u => `url("${String(u).replace(/"/g, "%22")}")`;
const ponerArte = (u = LIENZO.obra) => root.setProperty("--art", urlCss(u));
ponerArte(); root.setProperty("--det", LIENZO.detalle || "40% 30%");
root.setProperty("--ar", `${LIENZO.tamanos[0].ancho}/${LIENZO.tamanos[0].alto}`);
const medida = t => `${t.ancho} x ${t.alto} cm`;   // ancho × alto, como en la foto de medidas
const medidaCorta = t => medida(t);
const tipoTxt = LIENZO.o === "triptico" ? "Tríptico: 3 lienzos de" : LIENZO.o === "diptico" ? "Díptico: 2 lienzos de" : "";
const orientTxt = LIENZO.o === "horizontal" || LIENZO.o === "panoramico" ? "lienzo horizontal" : "lienzo vertical";
// Tamaños de cualquier cuadro del catálogo (misma regla que tools/build.py: config.lienzo)
const LZ = CFG.lienzo || {};
function tamanosDe(x) {
  const h = x.o === "horizontal" || x.o === "panoramico", k = x.o === "triptico" ? "triptico" : x.o === "diptico" ? "diptico" : "precio", extra = x.p ? (LZ.personalizar || 0) : 0;
  return (LZ.tamanos || []).map(z => { const ancho = h ? z.largo : z.corto, alto = h ? z.corto : z.largo, precio = Math.round((z[k] + extra) * 100) / 100;
    return { id: `${ancho}x${alto}`, nombre: z.nombre, ancho, alto, precio, antes: k === "precio" ? z.antes + extra * 2 : Math.round(precio * 2), popular: !!z.popular }; });
}
// Totales con la oferta por cantidad (ej.: desde 2 cuadros, 15 % menos)
const TRAMOS = (LIENZO.oferta || []).slice().sort((a, b) => a.desde - b.desde);
const pctDe = n => TRAMOS.filter(x => n >= x.desde).reduce((a, x) => x.pct, 0);
const siguiente = n => TRAMOS.find(x => x.desde > n);   // próximo tramo de descuento
const tramosTxt = () => TRAMOS.map(x => `${x.desde}${x === TRAMOS[TRAMOS.length - 1] ? "+" : ""}: -${x.pct}%`).join(" · ");
const MAX = (LIENZO.combo && LIENZO.combo.max) || 3;
S.extra = [];   // otros cuadros del combo: { s, n, img, t }
const lineas = () => [{ s: LIENZO.slug, n: LIENZO.titulo || LIENZO.nombre, img: LIENZO.obra, t: S.t, qty: S.qty, o: LIENZO.o, f: camposPers() }, ...S.extra.map(x => ({ ...x, qty: 1 }))];
const piezas = (lin = lineas()) => lin.reduce((a, l) => a + l.qty, 0);
const totales = (lin = lineas()) => { const sub = Math.round(lin.reduce((a, l) => a + l.t.precio * l.qty, 0) * 100) / 100, desc = Math.round(sub * pctDe(piezas(lin)) / 100); return { sub, desc, tot: Math.round((sub - desc) * 100) / 100 }; };
const tipoDe = o => o === "triptico" ? "TRÍPTICO" : o === "diptico" ? "DÍPTICO" : "CUADRO";
const nombreMsg = l => `${l.o === "triptico" ? "Tríptico " : l.o === "diptico" ? "Díptico " : ""}${String(l.n).replace(/^(tríptico|díptico)\s+/i, "")}`;
const nombreLinea = l => `${tipoDe(l.o)} ${String(l.n).replace(/^(tríptico|díptico)\s+/i, "").toUpperCase()} EN LIENZO`;
const itemDe = l => ({ item_id: `${l.s}-${l.t.id}`, item_name: `${nombreLinea(l)} ${medida(l.t)}`, item_category: "Lienzos", item_variant: l.t.id, price: l.t.precio, quantity: l.qty });
// ---------- Personalizados: campos del cliente (nombre, fecha, lugar…) y vista previa en vivo ----------
const PERS = LIENZO.campos && LIENZO.campos.length ? LIENZO.campos : null;
const persInputs = () => [...document.querySelectorAll("#pers input")];
function camposPers() { return PERS ? persInputs().map(i => [i.dataset.label, i.value.trim()]) : null; }
const items = () => lineas().map(itemDe);
const item = () => itemDe(lineas()[0]);
const E = LIENZO.empresa || {};

// ---------- Textos ----------
$("#title").textContent = LIENZO.titulo || LIENZO.nombre;
$("#frase").textContent = LIENZO.frase || "";
$("#dFab").textContent = LIENZO.fabricantes || "Lo fabricamos en nuestro taller de Lima, con impresión profesional.";
$("#dSizes").innerHTML = LIENZO.tamanos.map(t => `<li><span>${t.nombre}</span><b>${NP > 1 ? NP + " × (" : ""}${t.ancho} × ${t.alto} cm${NP > 1 ? ")" : ""}</b></li>`).join("");
$$(".stock").forEach(e => { e.textContent = LIENZO.stock; e.hidden = !LIENZO.stock; });
if (E.ruc) { $("#esVer").hidden = false; $("#esVer").textContent = `✔️ EMPRESA VERIFICADA EN SUNAT-  RUC : ${E.ruc}${E.razonSocial ? " - " + E.razonSocial.toUpperCase() : ""}`; }
$("#ftData").innerHTML = [E.razonSocial && `Razon Social : ${esc(E.razonSocial)}`, E.ruc && `Ruc : ${esc(E.ruc)}`, E.direccion && `Dirección : ${esc(E.direccion)}`,
  CFG.correo && `Correo: ${esc(CFG.correo)}`, `WhatsApp: <a href="${wa("Hola")}" target="_blank" rel="noopener">${esc(CFG.whatsappVisible)}</a>`, CFG.redes && CFG.redes.instagram && `Instagram: <a href="${esc(CFG.redes.instagram)}" target="_blank" rel="noopener">@${esc(CFG.redes.instagram.replace(/\/+$/, "").split("/").pop())}</a>`, `<a href="/libro-de-reclamaciones/">Libro de Reclamaciones</a> · <a href="/privacidad/">Privacidad</a>`].filter(Boolean).join("<br>");
$("#yr").textContent = new Date().getFullYear();
const cb = LIENZO.compradores;
if (LIENZO.vendidos) { $("#ventasLi").hidden = false; $("#ventasTxt").innerHTML = `<b>${esc(LIENZO.vendidos)}</b>`; }
if (LIENZO.fotoTaller) $("#cardTaller").innerHTML = `<img src="${LIENZO.fotoTaller}" alt="Nuestro taller" loading="lazy">`; else $("#cardTaller").hidden = true;

$("#pagosTxt").innerHTML = `Efectivo, Yape o Plin<br>Provincias: adelanto de S/ ${LIENZO.adelantoProvincia}`;
$("#esFine").textContent = "🔒 No pagas nada ahora.";
if (TRAMOS.length) { $("#dto").hidden = false; $("#dto").innerHTML = `Lleva ${TRAMOS[0].desde} o más y ahorra <b>hasta ${TRAMOS[TRAMOS.length - 1].pct} %</b>`; }

// ---------- Galería (7 vistas desde una sola imagen: frontal, 2 ambientes, girada, textura, medidas y bastidor) ----------
// Una pieza usa --art; en trípticos y dípticos cada pieza lleva su propia obra
const unCanvas = (u, cls = "") => `<div class="canvas${cls}"${u ? ` style="--art:${esc(urlCss(u))}"` : ""}><div class="canvas__face"><i class="canvas__luz"></i></div><div class="canvas__edge"></div></div>`;
const canvasHTML = () => NP > 1 ? `<div class="cset">${OBRAS.map(u => unCanvas(u)).join("")}</div>` : unCanvas();
const GAP = 6;   // cm entre piezas colgadas
const anchoTotal = t => t.ancho * NP + GAP * (NP - 1);
// Paredes reales vacías a escala (cm = % del ancho de la foto por cm). sala2: escala tomada de la persona (1,65 m = 51,7 % del alto).
// Base medida en cada foto: el borde inferior del cuadro queda ~6 cm sobre el mueble (aparador o cabecera); ancho: lo que mide el mueble
const MUROS = {
  sala2: { img: "pared-sala-2", luz: 1, nombre: "una sala", cx: 40, cm: 0.313, base: 66.5, ancho: 60 },
  // estudio: escala tomada del monitor (≈60 cm de ancho = 36 % de la foto); el cuadro va sobre el monitor, ~6 cm arriba
  estudio: { img: "pared-estudio", luz: 1, izq: 1, nombre: "un escritorio", cx: 49, cm: 0.59, base: 49, ancho: 74 },
  dormitorio: { img: "pared-dormitorio", nombre: "un dormitorio", cx: 50.35, cm: 0.7633, base: 54.5, ancho: 80 },
};
// Dos ambientes según dónde va el cuadro (catalogo.json → a), sin repetir foto y solo donde entra a escala real
const AMB_MURO = { sala: "sala2", oficina: "estudio", comedor: "sala2", entrada: "sala2", dormitorio: "dormitorio" };
const entra = (W, t) => t.alto * W.cm <= W.base - 3 && anchoTotal(t) * W.cm <= W.ancho;
const AMBS = [...new Set([...(LIENZO.a || []).map(a => AMB_MURO[a]), "sala2", "estudio"])].filter(k => k && entra(MUROS[k], LIENZO.tamanos[0])).slice(0, 2);
function wallHTML(k = AMBS[0] || "sala2") {
  const W = MUROS[k], cabe = t => entra(W, t);
  const t = cabe(S.t) ? S.t : [...LIENZO.tamanos].filter(cabe).pop() || LIENZO.tamanos[0];
  const h = t.alto * W.cm, cy = W.base - h / 2, wt = anchoTotal(t) * W.cm;
  // que el cuadro o el juego de piezas quede dentro de lo que se ve: en el celular la foto cuadrada se recorta ~20 %,
  // repartido a los dos lados, o todo por la derecha (izq: la ventana y sus rayas de luz quedan fuera y no se ven cortadas)
  const [vi, vd] = W.izq ? [5, 74] : [12, 88];
  const cx = Math.max(wt / 2 + vi, Math.min(vd - wt / 2, W.cx));
  return `<div class="wall${W.izq ? " wall--izq" : ""}"${W.luz ? ` data-luz style="--luz:url(/img/ambiente/luz-${W.img}.webp);` : ' style="'}--cx:${cx};--cy:${cy};--cm:${W.cm};--wcm:${anchoTotal(t)};--gap:${(GAP / anchoTotal(t) * 100).toFixed(2)}%"><img src="/img/ambiente/${W.img}.webp" alt="${esc(LIENZO.corto)} de ${medida(t)} en ${W.nombre}" loading="lazy">${canvasHTML()}</div>`;
}
function sizesSVG(uid) {
  // Los tamaños a escala real (1 cm = 1,6 px) colgados a la altura de la vista, con la obra impresa, junto a una persona de 1,60 m
  const k = 1.6, ts = LIENZO.tamanos, gap = 34, piso = 400, ojo = 150, x0 = 132;
  const y = cm => piso - cm * k;
  const J = .858, AR = 2, H0 = piso + 44;   // foto de la pared (2:1): la unión con el piso está al 85,8 % de su alto
  const span = ts.reduce((a, t) => a + t.ancho * k, 0) + gap * (ts.length - 1), W = x0 + span + 46;
  const FH = Math.max(piso / J, 44 / (1 - J), W / AR), FW = FH * AR;
  const P = 54;   // eje de la persona
  // Foto de una chica de 1,60 m (recortada, fondo transparente), a escala con los cuadros
  const PH = 160 * k, PW = PH * 0.2764;
  const persona = `<image href="/img/ambiente/persona-160.webp" x="${P - PW / 2}" y="${y(160) + 6}" width="${PW}" height="${PH}"/>
    <line x1="${P + 30 * k}" y1="${y(160)}" x2="${P + 30 * k}" y2="${piso}" stroke="#9a958d" stroke-width="1"/>
    <path d="M${P + 27 * k} ${y(160)}h${6 * k}M${P + 27 * k} ${piso}h${6 * k}" stroke="#9a958d" stroke-width="1"/>
    <text transform="translate(${P + 34 * k} ${y(80)}) rotate(-90)" text-anchor="middle" fill="#6f6a63" font-size="11">1,60 m</text>`;
  let x = x0, out = `<defs><linearGradient id="szW${uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f4f0"/><stop offset="1" stop-color="#ebe7e0"/></linearGradient>
    <filter id="szS${uid}" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="3" dy="5" stdDeviation="4" flood-opacity=".28"/></filter>
    <filter id="szB${uid}" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="3"/></filter></defs>
    <image href="/img/ambiente/pared-medidas.webp" x="${(W - FW) / 2}" y="${piso - J * FH}" width="${FW}" height="${FH}" preserveAspectRatio="none"/>
    <ellipse cx="${P + 2}" cy="${piso + 6}" rx="${22 * k}" ry="${3.2 * k}" fill="#000" opacity=".18" filter="url(#szB${uid})"/>${persona}`;
  ts.forEach((t, n) => {
    const w = t.ancho * k, h = t.alto * k, top = y(ojo) - h / 2, cy = top + h + 0;
    out += `<clipPath id="szC${uid}${n}"><rect x="${x}" y="${top}" width="${w}" height="${h}"/></clipPath>
      <g filter="url(#szS${uid})"><rect x="${x}" y="${top}" width="${w}" height="${h}" fill="#111"/>
      <image href="${LIENZO.obra}" x="${x}" y="${top}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" clip-path="url(#szC${uid}${n})"/></g>
      <g stroke="#8d877e" stroke-width="1"><line x1="${x}" y1="${top - 12}" x2="${x + w}" y2="${top - 12}"/><path d="M${x} ${top - 16}v8M${x + w} ${top - 16}v8"/>
      <line x1="${x + w + 9}" y1="${top}" x2="${x + w + 9}" y2="${top + h}"/><path d="M${x + w + 5} ${top}h8M${x + w + 5} ${top + h}h8"/></g>
      <text x="${x + w / 2}" y="${top - 18}" text-anchor="middle" fill="#3d3a35" font-size="11">${t.ancho} cm</text>
      <text transform="translate(${x + w + 20} ${top + h / 2}) rotate(90)" text-anchor="middle" fill="#3d3a35" font-size="11">${t.alto} cm</text>
      <text x="${x + w / 2}" y="${cy + 20}" text-anchor="middle" fill="#1a1a1a" font-size="12.5" font-weight="700" letter-spacing=".6">${t.nombre.toUpperCase()}${NP > 1 ? " C/U" : ""}</text>`;
    x += w + gap;
  });
  return `<svg class="sizes-svg" viewBox="0 0 ${W} ${piso + 44}" font-family="Archivo, sans-serif" role="img" aria-label="Las medidas a escala junto a una persona de 1,60 m">${out}</svg>`;
}
// Como la foto «vista lateral / vista trasera» del original: canto del lienzo y bastidor de madera por detrás
function vistasSVG() {
  return `<svg viewBox="0 0 400 400" width="100%" height="100%" role="img" aria-label="Vista lateral y trasera del lienzo" font-family="Archivo, sans-serif">
    <defs><pattern id="vArt" patternUnits="userSpaceOnUse" width="420" height="600"><image href="${LIENZO.obra}" width="420" height="600" preserveAspectRatio="xMidYMid slice"/></pattern>
      <linearGradient id="vWood" x1="0" x2="1"><stop offset="0" stop-color="#d7b98c"/><stop offset="1" stop-color="#b99363"/></linearGradient></defs>
    <rect width="400" height="400" fill="#fff"/>
    <polygon points="20,40 330,10 400,70 400,150 90,190 20,120" fill="url(#vArt)"/>
    <polygon points="20,120 90,190 90,215 20,145" fill="url(#vArt)" style="filter:brightness(.55)"/>
    <polygon points="90,190 400,150 400,175 90,215" fill="url(#vArt)" style="filter:brightness(.7)"/>
    <text transform="translate(282 196) rotate(-8)" font-size="11" font-weight="700" fill="#111">VISTA LATERAL</text>
    <polygon points="10,250 320,215 400,280 400,390 90,400 10,330" fill="#f1ece2"/>
    <polygon points="10,250 320,215 400,280 90,316" fill="url(#vArt)" style="filter:brightness(.6)"/>
    <polygon points="40,262 312,232 372,282 100,312" fill="#f1ece2"/>
    <polygon points="40,262 312,232 322,240 52,270" fill="url(#vWood)"/>
    <polygon points="90,304 362,274 372,282 100,312" fill="url(#vWood)"/>
    <polygon points="40,262 52,270 112,304 100,312" fill="url(#vWood)"/>
    <polygon points="312,232 322,240 372,282 362,274" fill="url(#vWood)"/>
    ${[70, 130, 190, 250].map(x => `<rect x="${x}" y="${262 - (x - 40) * .11}" width="8" height="2.5" fill="#888" transform="rotate(-6 ${x} 262)"/>`).join("")}
    <text transform="translate(262 352) rotate(-8)" font-size="11" font-weight="700" fill="#111">VISTA TRASERA</text></svg>`;
}
const IMG = LIENZO.img || {};
const foto = (src, alt, lazy = true) => `<img src="${src}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ""}>`;
const fotoTarde = (src, alt) => `<img data-tarde="${src}" alt="${esc(alt)}">`;
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.src = e.target.dataset.tarde; e.target.removeAttribute("data-tarde"); io.unobserve(e.target); } }), { rootMargin: "300px 0px" }) : null;
const tarde = () => $$("img[data-tarde]").forEach(i => { if (io) io.observe(i); else { i.src = i.dataset.tarde; i.removeAttribute("data-tarde"); } });
let GAL = false;   // false: las fotos 2 a 6 esperan a que el cliente deslice (ahorra ~700 KB en la llegada)
const galFoto = (src, alt) => GAL ? foto(src, alt) : `<img data-src="${src}" alt="${esc(alt)}">`;
const cargarGaleria = () => { if (GAL) return; GAL = true; $$("#track img[data-src]").forEach(i => { i.src = i.dataset.src; i.removeAttribute("data-src"); }); };
// Con fotos reales la galería es como la del original (lienzo + ambientes + medidas); sin ellas, vistas generadas con la obra
const SLIDES = LIENZO.fotos.length ? [
  { cls: "foto foto--contain", src: IMG.principal || LIENZO.obra, html() { return IMG.principal ? foto(this.src, LIENZO.nombre, false) : canvasHTML(); } },
  ...LIENZO.fotos.map((src, i) => ({ cls: "foto", src, html: () => galFoto(src, `${LIENZO.corto} en un ambiente (${i + 1})`) })),
  { cls: IMG.medidas ? "foto" : "medidas", src: IMG.medidas, html: () => IMG.medidas ? galFoto(IMG.medidas, "Medidas disponibles a escala con una persona") : sizesSVG("g") },
] : [
  // 1 frontal · 2 ambiente · 3 girada con el canto · 4 otro ambiente · 5 textura de cerca · 6 medidas · 7 canto y bastidor por detrás (foto real)
  { cls: "lienzo", html: canvasHTML },
  { cls: "pared", html: () => wallHTML(AMBS[0]) },
  { cls: "canto", html: canvasHTML },   // girada sobre fondo de estudio, con el canto a la vista (como la referencia)
  ...(AMBS[1] ? [{ cls: "pared pared--2", html: () => wallHTML(AMBS[1]) }] : []),
  { cls: "detalle", html: () => "" },
  { cls: "medidas", html: () => sizesSVG("g") },
  ...(LIENZO.trasera ? [{ cls: "foto foto--contain", src: LIENZO.trasera, html: () => galFoto(LIENZO.trasera, "El canto del lienzo y el bastidor de madera por detrás") }] : []),
];
const track = $("#track");
// La luz de sol de la pared también cae en el cuadro: cada cara muestra su pedazo del mapa de luz (tools/luz_paredes.py)
const luzParedes = () => $$(".wall[data-luz]").forEach(w => { const r = w.getBoundingClientRect(); if (!r.width) return;
  w.querySelectorAll(".canvas__luz").forEach(l => { const q = l.parentNode.getBoundingClientRect();
    l.style.backgroundSize = `${r.width}px ${r.height}px`; l.style.backgroundPosition = `${r.left - q.left}px ${r.top - q.top}px`; }); });
addEventListener("resize", () => requestAnimationFrame(luzParedes));
const renderSlides = () => { track.innerHTML = SLIDES.map((s, i) => `<div class="slide ${s.cls.split(" ").map((c, j) => j ? c : "slide--" + c).join(" ")}" role="group" aria-label="${i + 1} de ${SLIDES.length}">${s.html()}</div>`).join(""); track.scrollLeft = S.i * track.clientWidth; requestAnimationFrame(luzParedes); };
const go = i => { S.i = (i + SLIDES.length) % SLIDES.length; track.scrollTo({ left: S.i * track.clientWidth, behavior: "smooth" }); };
let st;
track.addEventListener("scroll", () => { clearTimeout(st); st = setTimeout(() => {
  const i = Math.round(track.scrollLeft / track.clientWidth); $("#count").textContent = `${i + 1}/${SLIDES.length}`;
  if (i !== S.i) { S.i = i; T("ver_foto", { item_id: LIENZO.slug, foto: SLIDES[i].cls }); }
}, 90); }, { passive: true });
$("#count").textContent = `1/${SLIDES.length}`;
$("#prev").onclick = () => { cargarGaleria(); go(S.i - 1); }; $("#next").onclick = () => { cargarGaleria(); go(S.i + 1); };
["touchstart", "pointerdown", "scroll"].forEach(ev => track.addEventListener(ev, cargarGaleria, { passive: true, once: true }));
addEventListener("load", () => setTimeout(cargarGaleria, 3000));
const zoom = () => { $("#zoomImg").src = (SLIDES[S.i] && SLIDES[S.i].src) || LIENZO.obra; $("#zoom").hidden = false; if (!history.state || !history.state.foto) history.pushState({ foto: 1 }, ""); T("zoom", { item_id: LIENZO.slug }); };
$("#zoomBtn").onclick = zoom; track.addEventListener("click", zoom);
$("#zoom").onclick = () => {   // la × está dentro: un solo cierre
  if ($("#zoom").hidden) return; if (history.state && history.state.foto) history.back(); else $("#zoom").hidden = true; };
addEventListener("popstate", () => { $("#zoom").hidden = true; });
// En la descripción va la obra de frente (la galería ya muestra el lienzo de costado)
$("#cardLienzo").innerHTML = fotoTarde(LIENZO.obra, LIENZO.corto);
// Foto real del canto (la imagen envuelve el borde) y del reverso (bastidor de madera y colgador)
$("#cardCanto").innerHTML = IMG.vistas ? fotoTarde(IMG.vistas, "Vista lateral y trasera del lienzo")
  : `<div class="vistas">${fotoTarde("/img/ambiente/lienzo-vistas.webp", "Esquinas del lienzo: de costado, con la imagen envolviendo el borde, y por detrás, con la tela grapada al bastidor")}<span class="vistas__t vistas__t--1">Vista lateral · la imagen envuelve el borde</span><span class="vistas__t vistas__t--2">Vista trasera · tela grapada al bastidor</span></div>`;

// ---------- Fecha estimada de entrega (días hábiles, lunes a viernes) ----------
// Feriados nacionales (no hay reparto): fijos de cada año + Jueves y Viernes Santo
const FERIADOS = ["01-01", "05-01", "06-07", "06-29", "07-23", "07-28", "07-29", "08-06", "08-30", "10-08", "11-01", "12-08", "12-09", "12-25",
  "2027-03-25", "2027-03-26", "2028-04-13", "2028-04-14", "2029-03-29", "2029-03-30"];
const feriado = d => { const md = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); return FERIADOS.includes(md) || FERIADOS.includes(d.getFullYear() + "-" + md); };
const habiles = n => { const d = new Date(); let k = 0; while (k < n) { d.setDate(d.getDate() + 1); if (d.getDay() % 6 && !feriado(d)) k++; } return d; };
const fdia = d => d.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
const LIMA = ["Lima (Metropolitana)", "Callao"];
const esLima = r => LIMA.includes(r);
const dCorto = d => `${d.toLocaleDateString("es-PE", { weekday: "short" }).replace(".", "")} ${d.getDate()} ${d.toLocaleDateString("es-PE", { month: "short" }).replace(".", "").toLowerCase()}`;
const rango = reg => { const [a, b] = reg && !esLima(reg) ? LIENZO.diasProvincia : LIENZO.diasLima, x = habiles(a), y = habiles(b);
  return x.getMonth() === y.getMonth() ? `${dCorto(x).replace(/ [^ ]+$/, "")} – ${dCorto(y)}` : `${dCorto(x)} – ${dCorto(y)}`; };   // «jue 10 – vie 11 dic»
const etaTxt = reg => `Llega ${rango(reg)}`;

// ---------- Tamaño, precio y cantidad ----------
function render() {
  const t = S.t;
  $("#opts").innerHTML = LIENZO.tamanos.map(x => `<button role="radio" aria-checked="${x.id === t.id}" data-id="${x.id}"><span>${esc(medida(x))}</span><small>${soles(x.precio)}</small></button>`).join("");
  $("#optSel").textContent = medida(t);
  const pop = LIENZO.tamanos.find(x => x.popular);
  $("#optPop").textContent = pop && pop !== t ? `Más elegido: ${medidaCorta(pop).replace(/ x /, " × ")}` : pop ? "★ El más elegido" : "";
  $("#pNow").textContent = soles(t.precio).replace(".00", "");
  $("#pNote").textContent = tipoTxt ? `${tipoTxt} ${medida(t).replace(/ x /, " × ")} (ancho × alto). Listos para colgar.` : `${medida(t).replace(/ x /, " × ")} (ancho × alto), ${orientTxt}. Listo para colgar.`;
  $("#pWas").hidden = $("#pBadge").hidden = !t.antes;
  if (t.antes) $("#pWas").textContent = soles(t.antes).replace(".00", "");
  if (t.antes) $("#pBadge").textContent = `-${Math.round((1 - t.precio / t.antes) * 100)}%`;
  $("#stPrice").textContent = "· " + soles(totales().tot);
  $("#cpbPrice").textContent = "· " + soles(totales().tot);
  $("#eta").innerHTML = `<b>Envío gratis</b><span class="bl">Lima: llega ${rango(LIMA[0])}<br>Provincias: a agencia Olva o Shalom</span>`;
  $("#cardPared").innerHTML = IMG.pared ? fotoTarde(IMG.pared, `${LIENZO.corto} en una sala`) : wallHTML("sala2");
  requestAnimationFrame(luzParedes);
  if (IMG.medidas) { $("#cardMedidas").classList.remove("card--auto"); $("#cardMedidas").innerHTML = fotoTarde(IMG.medidas, "Medidas disponibles a escala con una persona"); }
  else $("#cardMedidas").innerHTML = sizesSVG("d");
  tarde();
}
$("#opts").addEventListener("click", e => {
  const b = e.target.closest("[data-id]"); if (!b) return;
  S.t = byId(b.dataset.id); render(); renderSlides();
  T("select_item", { item_list_name: "Tamaño lienzo", items: [item()] });
});

// ---------- Botón fijo: aparece cuando el botón principal sale de la pantalla ----------
const sticky = $("#sticky");
if ("IntersectionObserver" in window) {
  new IntersectionObserver(([e]) => {
    const on = !e.isIntersecting && $("#esOv").hidden;
    sticky.classList.toggle("is-on", on); sticky.setAttribute("aria-hidden", String(!on)); document.body.classList.toggle("sb-on", on);
  }).observe($("#cpb"));
}

// ---------- Formulario contra entrega (simple y rápido) ----------
const CAMPOS = ["nombre", "celular", "region", "provincia", "distrito", "direccion", "referencia"];
const UBI = window.UBIGEO || {};
const ULT = "cf_lienzo_ultimo";
const PRIMERAS = ["Lima (Metropolitana)", "Callao", "Lima (Provincias)"];
const NOMBRE_REG = { "Lima (Metropolitana)": "Lima Metropolitana", "Lima (Provincias)": "Lima Provincias" };
$("#esRegion").innerHTML = `<option value="">Elige tu región</option>` +
  [...PRIMERAS, ...Object.keys(UBI).filter(r => !PRIMERAS.includes(r)).sort(new Intl.Collator("es").compare)].map(r => `<option value="${r}">${NOMBRE_REG[r] || r}</option>`).join("");
const form = $("#esForm");
const ent = store.get("cf_lienzo_form", {});
CAMPOS.forEach(k => ent[k] && k !== "provincia" && k !== "distrito" && (form.elements[k].value = ent[k]));
// Región → provincia → distrito: cada lista se arma según la anterior (Lima Metropolitana y Callao tienen una sola provincia)
// Cómo la gente busca su distrito (el valor que se guarda sigue siendo el oficial)
const ALIAS = { "San Juan de Lurigancho": "San Juan de Lurigancho (SJL)", "San Martín de Porres": "San Martín de Porres (SMP)", "San Juan de Miraflores": "San Juan de Miraflores (SJM)",
  "Villa El Salvador": "Villa El Salvador (VES)", "Villa Maria del Triunfo": "Villa María del Triunfo (VMT)", "Santiago de Surco": "Santiago de Surco (Surco)", "Lurigancho": "Lurigancho (Chosica)",
  "Jesus Maria": "Jesús María", "Santa Maria del Mar": "Santa María del Mar", "Lurin": "Lurín", "Victor Larco Herrera": "Víctor Larco Herrera", "Magdalena del Mar": "Magdalena del Mar (Magdalena)" };
function listas(pp, pd) {
  const reg = form.elements.region.value, provs = Object.keys(UBI[reg] || {}), sp = $("#esProv"), sd = $("#esDist");
  if (sp.dataset.reg !== reg) {
    const prev = pp ?? sp.value;
    sp.innerHTML = `<option value="">${reg ? "Elige tu provincia" : "Elige primero tu región"}</option>` + provs.map(o => `<option>${esc(o)}</option>`).join("");
    sp.disabled = !reg; sp.dataset.reg = reg;
    sp.value = provs.length === 1 ? provs[0] : provs.includes(prev) ? prev : "";
  }
  const pv = sp.value, dists = (UBI[reg] || {})[pv] || [];
  if (sd.dataset.k !== reg + "|" + pv) {
    const prev = pd ?? sd.value;
    sd.innerHTML = `<option value="">${pv ? "Elige tu distrito" : "Elige primero tu provincia"}</option>` + dists.map(o => `<option value="${esc(o)}">${esc(ALIAS[o] || o)}</option>`).join("");
    sd.disabled = !pv; sd.dataset.k = reg + "|" + pv;
    sd.value = dists.includes(prev) ? prev : "";
  }
}
listas(ent.provincia || "", ent.distrito || "");
function renderForm() {
  const t = S.t, { sub, desc, tot } = totales(), reg = form.elements.region.value;
  renderCart();
  $("#esSub").textContent = soles(sub); $("#esTot").textContent = soles(tot);
  const n = piezas();
  $("#esDescR").hidden = !desc; $("#esDescL").textContent = `Descuento ${n} cuadros (-${pctDe(n)}%)`; $("#esDesc").textContent = "- " + soles(desc);
  renderJuego();
  $("#esEnv").textContent = reg ? "GRATIS" : "Elige tu región";
  const prov = reg && !esLima(reg), ade = Math.min(LIENZO.adelantoProvincia, tot);
  $("#esAdeR").hidden = $("#esSalR").hidden = !prov;
  $("#esAde").textContent = soles(ade); $("#esSal").textContent = soles(tot - ade);
  $("#esFine").textContent = prov
    ? "🔒 El adelanto lo pagas cuando te confirmemos."
    : "🔒 No pagas nada ahora.";
  $("#esShip").hidden = !reg;
  $("#esShipName").textContent = esLima(reg) ? LIENZO.envioLimaNombre : LIENZO.envioProvNombre;
  $("#esShipTxt").textContent = esLima(reg) ? etaTxt(reg) : `${LIENZO.envioProvTexto.replace("S/ 20", "S/ " + ade.toFixed(2).replace(/\.00$/, ""))}\n${etaTxt(reg)}`;
  const agencia = reg && !esLima(reg);
  listas();
  form.querySelector('[data-f="direccion"]').hidden = form.querySelector('[data-f="referencia"]').hidden = agencia;
  $("#esCta").textContent = prov ? `PEDIR CON S/ ${ade.toFixed(2).replace(/\.00$/, "")} DE ADELANTO` : `PAGAR AL RECIBIR · ${soles(tot)}`;
}
function showDone(u) {
  form.hidden = !!u; $("#esDone").hidden = !u;
  if (!u) return;
  $("#doneCode").textContent = u.code;
  const tel = u.tel ? u.tel.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3") : "";
  $("#doneSum").innerHTML = [["Cuadro", u.prod], ["Total", u.total], ["Entrega", u.lugar], ["Pago", u.pago], ...(tel ? [["Celular", tel]] : [])].map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("");
  const alRecibir = /^Al recibir/.test(u.pago || "Al recibir"), adelantado = /^Adelantado/.test(u.pago || "");
  $("#doneTxt").innerHTML = tel
    ? `${alRecibir ? "No pagas nada ahora. " : ""}<b>Te escribimos o llamamos al ${tel}</b> ${alRecibir ? "para coordinar el día de entrega." : adelantado ? "para enviarte los datos de pago." : "para enviarte los datos del adelanto y coordinar el envío."}<br><small>¿Quieres que lo preparemos de inmediato? Envíanos el mensaje por WhatsApp.</small>`
    : `<b>Envíanos el mensaje de WhatsApp</b> para coordinar el día de entrega.`;
  $("#doneWa").href = u.wa;
  $("#doneWa").onclick = MOVIL && u.app ? e => { e.preventDefault(); abrirWhatsApp(u); } : null;
  let alt = $("#doneWaAlt");
  if (!alt) { $("#doneWa").insertAdjacentHTML("afterend", `<a class="es__link" id="doneWaAlt" hidden>¿No se abrió WhatsApp? Toca aquí</a>`); alt = $("#doneWaAlt"); }
  alt.href = u.wa; alt.hidden = true;
}
// Abre WhatsApp con el pedido. En el celular va directo a la app y la página se queda en la confirmación
// (así, al volver, el cliente ve su pedido tomado y no una página en blanco ni la ficha de nuevo).
// Si la app no se abre en 2,5 s, aparece un enlace de respaldo; nunca se navega solo a otra página.
function abrirWhatsApp(u) {
  if (!MOVIL || !u.app) { const w = window.open(u.wa, "_blank"); if (!w) location.href = u.wa; return; }
  let salio = false; const marca = () => { salio = true; };
  addEventListener("blur", marca, { once: true }); addEventListener("pagehide", marca, { once: true });
  document.addEventListener("visibilitychange", marca, { once: true });
  location.href = u.app;
  setTimeout(() => { const alt = $("#doneWaAlt"); if (!salio && alt) alt.hidden = false; }, 2500);
}
let antesDelForm = null;
function openForm(origen) {
  antesDelForm = document.activeElement;
  // Contra entrega: el botón siempre abre el formulario (con los datos ya llenos), aunque haya pedido hace poco
  showDone(null);
  renderForm(); $("#esOv").hidden = false; document.body.style.overflow = "hidden"; $(".es").scrollTop = 0; $(".es__scroll").scrollTop = 0;
  if (!history.state || !history.state.pedido) history.pushState({ pedido: 1 }, "");
  sticky.classList.remove("is-on"); document.body.classList.remove("sb-on");
  T("add_to_cart", { currency: "PEN", value: totales().tot, items: items(), via: "lienzo-" + origen });
  T("begin_checkout", { currency: "PEN", value: totales().tot, items: items(), via: "lienzo" });
  // En computadora el cursor va al primer campo vacío; en el celular no, para no tapar el resumen con el teclado
  if (matchMedia("(min-width: 700px)").matches) setTimeout(() => { const f = CAMPOS.map(k => form.elements[k]).find(x => x.focus && !x.disabled && !x.closest("[hidden]") && !x.value && x.name !== "referencia"); f && f.focus(); }, 150);
}
const ocultar = () => { $("#esOv").hidden = true; document.body.style.overflow = ""; if (antesDelForm && antesDelForm.focus && matchMedia("(min-width: 700px)").matches) antesDelForm.focus({ preventScroll: true }); };
// Con el formulario abierto, Tab no se escapa a la ficha de atrás
addEventListener("keydown", e => {
  if (e.key !== "Tab" || $("#esOv").hidden) return;
  const fs = [...$(".es").querySelectorAll("button, select, input, a[href]")].filter(x => !x.disabled && x.offsetParent);
  if (!fs.length) return; const a = fs[0], z = fs[fs.length - 1];
  if (!$(".es").contains(document.activeElement)) { e.preventDefault(); a.focus(); }
  else if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
  else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
let ultimoCampo = "";
const closeForm = () => { if ($("#esOv").hidden) return; if ($("#esDone").hidden) T("formulario_cerrar", { item_id: LIENZO.slug, campo: ultimoCampo || "ninguno", value: totales().tot }); if (history.state && history.state.pedido) history.back(); else ocultar(); };
addEventListener("popstate", () => { if (!$("#esOv").hidden) ocultar(); });
$("#cpb").onclick = () => { if (!PERS || persOk()) openForm("boton"); };
$("#cpbSticky").onclick = () => { if (!PERS || persOk()) openForm("fijo"); };
$("#esX").onclick = closeForm;
$("#esOv").addEventListener("click", e => { if (e.target.id === "esOv") closeForm(); });
$("#doneNew").onclick = () => { store.set(ULT, null); showDone(null); renderForm(); };
// ---------- Combina con: otros cuadros del catálogo en lienzo, por afinidad con este ----------
// Puntaje: otra pieza del mismo tríptico > misma colección y tema > mismos ambientes > más vendidos (pts)
const YO = (CAT.productos || []).find(x => x.s === LIENZO.slug) || { c: LIENZO.c, u: LIENZO.u, a: LIENZO.a || [] };
const SETS = (CAT.productos || []).filter(x => x.set).map(x => ({ n: x.n, piezas: x.set }));
const setDe = s => SETS.find(x => x.piezas.includes(s));
const BASE = (CAT.productos || []).filter(x => x.s !== LIENZO.slug && x.i && !x.set && !x.p && !x.baja && !x.q && (x.o === "vertical" || x.o === "horizontal"));
// Lo que el cliente guardó en el carrito antiguo («Mi selección», ya retirado) sale primero en «Combina con»
const PREVIOS = new Set((store.get("cf_bag", []) || []).map(b => b && b.s).filter(s => s && s !== LIENZO.slug));
function afinidad(x) {
  let p = PREVIOS.has(x.s) ? 2000 : 0;
  const st = setDe(x.s);
  if (st && (st.piezas.includes(LIENZO.slug) || S.extra.some(e => st.piezas.includes(e.s)))) p += 1000;
  if (x.c === YO.c) p += 300 + (x.u && x.u === YO.u ? 80 : 0);
  p += (x.a || []).filter(a => (YO.a || []).includes(a)).length * 15;
  if (x.o !== (YO.o || "vertical")) p -= 40;
  return p + (x.pts || 0) * 3;
}
const imgDe = x => `/img/cuadros/t/${x.s}.webp`;
let OPCIONES = [];
const ordenar = () => {
  OPCIONES = [{ s: LIENZO.slug, n: `${LIENZO.titulo || LIENZO.nombre} (otro tamaño)`, img: IMG.principal || LIENZO.thumb || LIENZO.obra, mismo: true, o: LIENZO.o, tamanos: LIENZO.tamanos },
    ...BASE.slice().sort((a, b) => afinidad(b) - afinidad(a)).slice(0, 24)
      .map(x => ({ s: x.s, n: x.n, img: imgDe(x), o: x.o, set: setDe(x.s), tamanos: tamanosDe(x) }))];
};
ordenar();
// El tamaño equivalente en otro cuadro (mismo puesto: mediano, grande o gigante)
const parecido = lista => lista[Math.max(0, LIENZO.tamanos.indexOf(S.t))] || lista[0];
const enLienzo = (img, alt, o) => `<span class="lz${o === "horizontal" || o === "panoramico" ? " lz--h" : ""}"><img src="${img}" alt="${esc(alt)} en lienzo" loading="lazy"></span>`;
// Tarjetas grandes en carrusel: foto, nombre, precio y botón (se ve completo sin abrir nada)
const tile = (o, i) => { const dentro = !o.mismo && S.extra.some(x => x.s === o.s);
  return `<div class="jc${dentro ? " on" : ""}">
    <div class="jc__ph">${enLienzo(o.img, o.n, o.o)}</div>
    <div class="jc__b"><b>${esc(o.n)}</b><span>Lienzo · ${soles(parecido(o.tamanos).precio)} en ${esc(medida(parecido(o.tamanos)).replace(/ x /, " × "))}</span>
    ${o.set ? `<em>Parte del tríptico ${esc(o.set.n.replace(/^Tríptico\s+/i, ""))}</em>` : ""}
    <button type="button" class="jc__add" data-o="${i}">${dentro ? "✓ Agregado · quitar" : "+ Agregar"}</button></div></div>`; };
// Pedido: una fila por cuadro (foto · nombre y tamaño · precio · quitar)
const selTam = (t, i, lista) => `<select class="cart__sel" data-i="${i}" aria-label="Tamaño">${lista.map(z => `<option value="${z.id}"${z.id === t.id ? " selected" : ""}>${esc(medida(z).replace(/ x /, " × "))}</option>`).join("")}</select>`;
function renderCart() {
  const filas = [{ s: LIENZO.slug, n: LIENZO.titulo || LIENZO.nombre, img: LIENZO.thumb || LIENZO.obra, t: S.t, o: LIENZO.o, tamanos: LIENZO.tamanos, i: -1 }, ...S.extra.map((x, i) => ({ ...x, i }))];
  $("#cart").innerHTML = filas.map(f => `<div class="cart__row">
    ${enLienzo(f.img, f.n, f.o).replace('class="lz', 'class="cart__lz lz')}
    <div class="cart__info"><b>${esc(f.n)}</b><span class="cart__fix"><span class="cart__tipo">${f.o === "triptico" ? "Tríptico" : f.o === "diptico" ? "Díptico" : "Lienzo"}</span>${selTam(f.t, f.i, f.tamanos)}</span></div>
    <div class="cart__end"><b>${soles(f.t.precio)}</b>${f.i >= 0 ? `<button type="button" class="cart__rm" data-rm="${f.i}" aria-label="Quitar ${esc(f.n)}">Quitar</button>` : ""}</div></div>`).join("");
}
function renderJuego() {
  const n = piezas(), sg = siguiente(n), pc = pctDe(n);
  $("#juegoMsg").innerHTML = n >= MAX ? `Máximo ${MAX} cuadros` : sg ? `Agrega ${sg.desde - n} más y ahorra <b>${sg.pct}%</b>` : `<b>-${pc}% aplicado</b>`;
  $("#juegoBar").style.width = `${Math.min(100, sg ? (n / sg.desde) * 100 : 100)}%`;
  $("#addMore").hidden = n >= MAX;
  $("#esThumbs").innerHTML = OPCIONES.map(tile).join("");
}
const abrirJuego = ab => { if (ab) ordenar(); $("#juego").hidden = !ab; $("#addMore").setAttribute("aria-expanded", String(ab)); if (ab) { renderJuego(); $("#juego").scrollIntoView({ block: "nearest", behavior: "smooth" }); T("juego_abrir", { item_id: LIENZO.slug }); } };
const agregar = o => {
  if (!o.mismo && S.extra.some(x => x.s === o.s)) { S.extra = S.extra.filter(x => x.s !== o.s); render(); renderForm(); return; }
  if (piezas() >= MAX) return;
  S.extra.push({ s: o.s, n: o.mismo ? (LIENZO.titulo || LIENZO.nombre) : o.n, img: o.img, o: o.o, tamanos: o.tamanos, t: o.mismo ? S.t : parecido(o.tamanos), f: o.mismo ? camposPers() : null });
  render(); renderForm();
  T("oferta_cantidad", { item_id: o.s, via: o.mismo ? "juego_mismo" : "juego_otro", piezas: piezas() });
};
$("#addMore").onclick = () => abrirJuego($("#juego").hidden);
$("#juegoOk").onclick = () => abrirJuego(false);
$("#juego").addEventListener("click", e => {
  const add = e.target.closest("[data-o]"); if (!add) return;
  const fila = $("#esThumbs"), x0 = fila.scrollLeft;
  const o = OPCIONES[+add.dataset.o], yaEsta = !o.mismo && S.extra.some(x => x.s === o.s);
  agregar(o);
  if (yaEsta) { renderJuego(); fila.scrollLeft = x0; return; }
  abrirJuego(false);
  $("#cart").scrollIntoView({ block: "nearest", behavior: "smooth" });
});
$("#cart").addEventListener("click", e => { const rm = e.target.closest("[data-rm]"); if (!rm) return; S.extra.splice(+rm.dataset.rm, 1); render(); renderForm(); });
$("#cart").addEventListener("change", e => {
  const sel = e.target.closest(".cart__sel"); if (!sel) return;
  const i = +sel.dataset.i;
  if (i < 0) { S.t = byId(sel.value); renderSlides(); T("select_item", { item_list_name: "Tamaño lienzo (formulario)", items: [item()] }); }
  else S.extra[i].t = byId(sel.value, S.extra[i].tamanos);
  render(); renderForm();
});
// Menú de la web: abrir/cerrar en el celular, «Por tema» como desplegable, buscador al catálogo
const nav = $("#nav"), tog = $("#navToggle"), dds = $$(".nav__dd");
const setNav = o => { nav.classList.toggle("open", o); document.body.classList.toggle("nav-open", o); tog.setAttribute("aria-expanded", String(o)); tog.setAttribute("aria-label", o ? "Cerrar menú" : "Abrir menú"); };
const cerrarDd = () => dds.forEach(b => b.setAttribute("aria-expanded", "false"));
tog.addEventListener("click", () => setNav(!nav.classList.contains("open")));
dds.forEach(b => b.addEventListener("click", () => { const o = b.getAttribute("aria-expanded") !== "true"; cerrarDd(); b.setAttribute("aria-expanded", String(o)); }));
document.addEventListener("click", e => { if (!e.target.closest(".nav__grp")) cerrarDd(); });
$$("#openSearch,[data-open-search]").forEach(b => b.addEventListener("click", () => { location.href = "/cuadros/"; }));
addEventListener("scroll", () => nav.classList.toggle("is-scrolled", scrollY > 10), { passive: true });
addEventListener("keydown", e => { if (e.key === "Escape") { closeForm(); setNav(false); cerrarDd(); $("#zoom").hidden = true; } });
// Celular: solo números, y si pegan +51 se quita
const limpiarCel = v => { let d = String(v || "").replace(/\D/g, ""); if (d.length > 9 && d.startsWith("51")) d = d.slice(2); return d.slice(0, 9); };
function errDe(k, v) {
  if (k === "referencia") return "";
  const agencia = !!(form.elements.region.value && !esLima(form.elements.region.value));
  if (k === "direccion" && agencia) return "";
  if (!v) return { region: "Elige tu región", provincia: "Elige tu provincia", distrito: "Elige tu distrito" }[k] || "Este campo es obligatorio";
  if (k === "celular" && !/^9\d{8}$/.test(limpiarCel(v))) return "Escribe tu celular de 9 dígitos (empieza con 9)";
  if (k === "nombre" && (v.length < 3 || !/[a-záéíóúüñ]{2}/i.test(v))) return "Escribe tu nombre completo";
  if (k === "direccion" && v.length < 5) return "Escribe tu dirección completa";
  return "";
}
function marcar(k) {
  const f = form.querySelector(`[data-f="${k}"]`), m = errDe(k, form.elements[k].value.trim());
  f.classList.toggle("err", !!m); f.querySelector(".err-msg")?.remove();
  form.elements[k].setAttribute("aria-invalid", String(!!m));
  if (m) { f.insertAdjacentHTML("beforeend", `<p class="err-msg" id="err-${k}">${m}</p>`); form.elements[k].setAttribute("aria-describedby", "err-" + k); } else form.elements[k].removeAttribute("aria-describedby");
  return !m;
}
form.addEventListener("focusout", e => { const k = e.target.name; if (k && CAMPOS.includes(k) && form.elements[k].value.trim()) marcar(k); });
form.addEventListener("input", e => {
  const k = e.target.name, f = e.target.closest("[data-f]");
  if (k) ultimoCampo = k;
  if (k === "celular") { const c = limpiarCel(e.target.value); if (c !== e.target.value) e.target.value = c; }
  if (f && f.classList.contains("err")) marcar(k);
  if (k === "region" || k === "provincia") { renderForm(); if (f.classList.contains("err")) marcar(k); }
  store.set("cf_lienzo_form", Object.fromEntries(CAMPOS.map(c => [c, form.elements[c].value.trim()])));
});
function validar() {
  const ok = CAMPOS.map(marcar).every(Boolean);
  if (!ok) { const f = $("#esForm .err input, #esForm .err select"); if (f) { f.focus({ preventScroll: true }); f.closest("[data-f]").scrollIntoView({ block: "center", behavior: "smooth" }); } return null; }
  const v = Object.fromEntries(CAMPOS.map(k => [k, form.elements[k].value.trim().replace(/\s+/g, " ")]));
  v.celular = limpiarCel(v.celular);
  return v;
}
// Enter (o «Siguiente» del teclado) en un campo lleva al siguiente campo vacío en vez de enviar con errores en rojo
form.addEventListener("keydown", e => {
  if (e.key !== "Enter" || e.target.tagName !== "INPUT" || e.target.name === "referencia") return;
  const sig = CAMPOS.map(k => form.elements[k]).find(x => x !== e.target && !x.disabled && !x.closest("[hidden]") && !x.value && x.name !== "referencia");
  if (sig) { e.preventDefault(); sig.focus(); }
});
let enviando = false;
form.addEventListener("submit", e => {
  e.preventDefault();
  if (enviando) return;
  const v = validar();
  if (!v) { T("formulario_error", { item_id: LIENZO.slug }); return; }
  enviando = true;
  const pago = (e.submitter && e.submitter.dataset.pago) || "Contra entrega";
  const lin = lineas(), n = piezas(lin), { desc, tot } = totales(lin), lima = esLima(v.region);
  const code = window.CFTrack ? CFTrack.codigo() : "CF-" + Date.now().toString(36).slice(-4).toUpperCase();
  const regTxt = NOMBRE_REG[v.region] || v.region;
  const lugar = lima ? `${v.distrito}, ${regTxt}` : `${v.distrito}, ${v.provincia}, ${regTxt}`;   // «Comas, Lima Metropolitana»
  const direccion = lima ? `${v.direccion}${v.referencia ? ` (Ref.: ${v.referencia})` : ""}, ${lugar}` : `Recojo en agencia Shalom u Olva, ${lugar}`;
  // Mensaje de WhatsApp: corto, ordenado y fácil de leer para el cliente y para quien lo atiende
  const celTxt = v.celular.replace(/^(\d{3})(\d{3})(\d{3})$/, "$1 $2 $3");
  const pagoMsg = pago !== "Contra entrega" ? "por adelantado (Yape, Plin o transferencia)"
    : lima ? `al recibir (${LIENZO.pagosLima})`
    : `adelanto de ${soles(Math.min(LIENZO.adelantoProvincia, tot))} por Yape o Plin y el resto (${soles(tot - Math.min(LIENZO.adelantoProvincia, tot))}) antes de recoger`;
  const cierre = pago !== "Contra entrega" ? "¿Me envían los datos para pagar? ¡Gracias!" : lima ? "¿Me confirman el día de entrega? ¡Gracias!" : "¿Me envían los datos para el adelanto? ¡Gracias!";
  const msg = [
    `Hola, soy *${v.nombre}* 😊`,
    "Acabo de hacer este pedido en la web:",
    "",
    ...lin.map(l => `• *${nombreMsg(l)}*, lienzo de ${medida(l.t)}${l.qty > 1 ? ` (${l.qty} unidades)` : ""}${l.f ? l.f.filter(([, x]) => x).map(([k, x]) => `\n   ${k}: ${x}`).join("") : ""}`),
    "",
    `*Total:* ${soles(tot)}${desc ? ` (ya incluye ${pctDe(n)} % de descuento por ${n} cuadros)` : ""}`,
    `*Entrega:* ${direccion}`,
    `*Pago:* ${pagoMsg}`,
    `*Celular:* ${celTxt}`,
    `*N.° de pedido:* ${code}`,
    "",
    cierre].join("\n");
  const waUrl = wa(msg), its = lin.map(itemDe);
  T("add_shipping_info", { currency: "PEN", value: tot, shipping_tier: lima ? "lima" : "provincia", items: its });
  T("add_payment_info", { currency: "PEN", value: tot, payment_type: pago, items: its });
  T("generate_lead", { currency: "PEN", value: tot, transaction_id: code, items: its, via: "lienzo", ...((window.CFTrack && CFTrack.origen()) || {}) });
  window.CFTrack && CFTrack.pedido({ codigo: code, via: "lienzo", lugar, pago, regalo: false,
    cliente: v.nombre, telefono: v.celular, direccion, envio_tipo: lima ? "lima" : "provincia",
    items: its.map((i, k) => ({ s: i.item_id, n: i.item_name, qty: i.quantity, precio: i.price, f: lin[k].f && lin[k].f.length ? lin[k].f : null })), descuento: desc });
  // Confirmación en la página (aunque no envíe el WhatsApp, el pedido ya quedó registrado) y se abre WhatsApp
  const u = { code, tel: v.celular, ts: Date.now(), prod: n > 1 ? `${n} cuadros` : `${medidaCorta(lin[0].t)}`, total: soles(tot), lugar,
    pago: pago !== "Contra entrega" ? "Adelantado (te enviamos los datos)" : lima ? `Al recibir (${LIENZO.pagosLima})` : `Adelanto de S/ ${LIENZO.adelantoProvincia} y el resto antes de recoger (te damos la clave de recojo)`,
    wa: waUrl, app: waApp(msg) };
  store.set(ULT, u); store.set("cf_bag", []); showDone(u); $(".es").scrollTop = 0;
  abrirWhatsApp(u);
  enviando = false;
});

// ---------- Preguntas frecuentes ----------
const DIAS_DEV = (CFG.devoluciones && CFG.devoluciones.dias) || 7;
const FAQ = [
  ["¿Cuándo pago?", `Al recibir tu cuadro. En Lima pagas todo cuando te lo entregamos en casa, con ${LIENZO.pagosLima}. A provincia se envía por Shalom u Olva Courier con un adelanto de S/ ${LIENZO.adelantoProvincia} (Yape o Plin); el resto lo pagas antes de recoger y te damos la clave de recojo.`],
  ["¿Cuánto demora?", `En Lima, de ${LIENZO.diasLima[0]} a ${LIENZO.diasLima[1]} días hábiles. A provincia, de ${LIENZO.diasProvincia[0]} a ${LIENZO.diasProvincia[1]} días hábiles hasta la agencia.`],
  ["¿Cómo confirmo mi pedido?", "Al enviar el formulario tu pedido queda tomado: te escribimos o llamamos al celular que dejaste para confirmar la dirección y el día de entrega. También se abre WhatsApp con tu pedido listo, por si quieres escribirnos de inmediato. No pagas nada en la web."],
  ["¿Viene listo para colgar?", "Sí. Llega montado en su bastidor de madera, con el kit de instalación (colgadores y pernos)."],
  ["¿Y si llega dañado?", `Lo reponemos sin costo. Además tienes ${DIAS_DEV} días desde que lo recibes para pedir un cambio o devolución.`],
];
$("#faq").innerHTML = FAQ.map(([q, r], i) => `<details${i ? "" : " open"}><summary>${q}</summary><p>${r}</p></details>`).join("");

// ---------- También te puede gustar: los más afines, en lienzo ----------
const rel = BASE.slice().sort((a, b) => afinidad(b) - afinidad(a)).slice(0, 4);
if (rel.length) {
  $("#rel").hidden = false;
  $("#relGrid").innerHTML = rel.map(x => `<div class="rel__card"><a href="/cuadro/${x.s}/"><div class="rel__img">${enLienzo(imgDe(x), x.n, x.o)}</div><h3>${esc(x.n)}</h3><p>Desde ${soles(tamanosDe(x)[0].precio)}</p></a><button type="button" class="rel__add" data-rel="${x.s}">+ Agregar al pedido</button></div>`).join("");
  $("#relGrid").addEventListener("click", e => {
    const b = e.target.closest("[data-rel]"); if (!b) return;
    if (PERS && !persOk()) return;
    const o = OPCIONES.find(x => x.s === b.dataset.rel) || (() => { const x = BASE.find(y => y.s === b.dataset.rel); return x && { s: x.s, n: x.n, img: imgDe(x), o: x.o, tamanos: tamanosDe(x) }; })();
    openForm("sugerencia"); if (o && !S.extra.some(x => x.s === o.s)) agregar(o);
  });
}

// ---------- Suscripción (los correos se ven en el panel: Marketing) ----------
$("#news").addEventListener("submit", async e => {
  e.preventDefault();
  const correo = $("#newsMail").value.trim(), msg = $("#newsMsg");
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(correo)) { msg.textContent = "Ingresa un correo válido"; msg.className = "news__msg err"; $("#newsMail").focus(); return; }
  msg.className = "news__msg"; msg.textContent = "Enviando…";
  try {
    const r = await fetch("/api/suscripcion", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ correo, pagina: location.pathname, origen: (window.CFTrack && CFTrack.origen()) || {} }) });
    const d = await r.json().catch(() => ({}));
    if (!d.ok) throw 0;
    msg.textContent = "¡Gracias por suscribirte!"; $("#newsMail").value = "";
    T("sign_up", { method: "boletin" });
  } catch { msg.textContent = "No se pudo enviar. Inténtalo de nuevo."; msg.className = "news__msg err"; }
});

if (document.documentElement.dataset.tema === "oscuro") $$('img[src="/img/marca/logo-negro.svg"]').forEach(i => i.src = "/img/marca/logo-blanco.svg");

// Vistos recientemente (los muestra el resto de la tienda)
function recordar() { const v = store.get("cf_vistos", []).filter(x => x !== LIENZO.slug); v.unshift(LIENZO.slug); store.set("cf_vistos", v.slice(0, 12)); }
// ---------- Personalizados: vista previa en vivo con lo que escribe el cliente ----------
function persOk() {
  let primero = null;
  persInputs().forEach(i => {
    const f = i.closest(".pz__f"), mal = !i.dataset.opc && !i.value.trim();
    f.classList.toggle("err", mal); i.setAttribute("aria-invalid", String(mal));
    if (mal && !primero) primero = i;
  });
  if (!primero) return true;
  primero.focus({ preventScroll: true }); primero.closest(".pz__f").scrollIntoView({ block: "center", behavior: "smooth" });
  T("personalizar_falta", { item_id: LIENZO.slug });
  return false;
}
if (PERS) {
  const KEY = "cf_pers_" + LIENZO.slug, guardado = store.get(KEY, []);
  persInputs().forEach((i, k) => { if (guardado[k]) i.value = guardado[k]; });
  const P = window.CFPersonal, vale = P && P.tiene(LIENZO.slug);
  const dibujar = () => {
    if (!vale) return;
    const vals = persInputs().map(i => i.value.trim());
    if (!vals.some(Boolean)) { ponerArte(); return; }
    try { ponerArte("data:image/svg+xml;charset=utf-8," + encodeURIComponent(P.svg(LIENZO.slug, vals))); } catch {}
  };
  if (vale && P.nota(LIENZO.slug)) $("#pzNota").textContent = P.nota(LIENZO.slug);
  if (vale) P.sugerencias(LIENZO.slug).then(l => { if (l.length) { $("#pzSug").innerHTML = l.map(n => `<option value="${esc(n)}">`).join(""); persInputs()[0].setAttribute("list", "pzSug"); } });
  let tm, tmapa, empezo = false;
  $("#pers").addEventListener("input", e => {
    const i = e.target; if (!i.matches("input")) return;
    if (!empezo) { empezo = true; T("personalizar_inicio", { item_id: LIENZO.slug }); }
    if (i.closest(".err") && i.value.trim()) { i.closest(".pz__f").classList.remove("err"); i.setAttribute("aria-invalid", "false"); }
    const vals = persInputs().map(x => x.value.trim());
    store.set(KEY, vals);
    clearTimeout(tm); tm = setTimeout(dibujar, 200);
    if (vale) { clearTimeout(tmapa); tmapa = setTimeout(() => P.cargar(LIENZO.slug, vals).then(n => n && dibujar()), 700); }
  });
  if (guardado.some(Boolean)) { dibujar(); vale && P.cargar(LIENZO.slug, guardado).then(n => n && dibujar()); }
}

// Varios cuadros de una vez (desde «Ayúdame a elegir» o un enlace compartido): ?con=slug,slug llega con el formulario
// abierto y esos cuadros ya en el pedido, en el mismo tamaño que este
const CON = (new URLSearchParams(location.search).get("con") || "").split(",").filter(Boolean);
if (CON.length) {
  const u = new URL(location.href); u.searchParams.delete("con"); history.replaceState(history.state, "", u.pathname + u.search + u.hash);
  CON.forEach(s => {
    const x = (CAT.productos || []).find(y => y.s === s);
    if (!x || s === LIENZO.slug || x.p || x.q || x.baja || S.extra.some(e => e.s === s) || piezas() >= MAX) return;
    const tam = tamanosDe(x); S.extra.push({ s, n: x.n, img: imgDe(x), o: x.o, tamanos: tam, t: parecido(tam), f: null });
  });
}
render(); renderSlides();
T("view_item", { currency: "PEN", value: S.t.precio, items: [item()], via: "lienzo" });
recordar();
if (S.extra.length && !PERS) openForm("varios");
// Si vuelve a la página (o se recarga) hasta 20 min después de pedir, ve su pedido tomado y no la ficha como si nada
(() => { const u = store.get(ULT); if (!u || !u.ts || Date.now() - u.ts > 20 * 60e3) return;
  renderForm(); showDone(u); $("#esOv").hidden = false; document.body.style.overflow = "hidden";
  if (!history.state || !history.state.pedido) history.pushState({ pedido: 1 }, ""); })();
});
