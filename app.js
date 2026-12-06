/* =========================================================
   Cuadros Finos — interacción del sitio
   Los datos (precios, WhatsApp, colecciones, cuadros) vienen de data.js,
   que genera tools/build.py desde data/catalogo.json.
   ========================================================= */
(() => {
"use strict";
// iOS 15.0–15.3 y navegadores viejos: <dialog> sin showModal → alternativa mínima
if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) {
  const D = (window.HTMLDialogElement || window.HTMLUnknownElement || HTMLElement).prototype;
  document.documentElement.classList.add("sin-dialog");
  D.showModal = D.show = function () { this.setAttribute("open", ""); };
  D.close = function () { if (!this.hasAttribute("open")) return; this.toggleAttribute("open", false); this.dispatchEvent(new Event("close")); };
  Object.defineProperty(D, "open", { configurable: true, get() { return this.hasAttribute("open"); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll("dialog[open]").forEach(d => d.close()); });
}
const CAT = window.CATALOGO;
const CONFIG = CAT.config;
const P = CONFIG.precio;
const COLECCIONES = CAT.colecciones;
const VIRTUALES = CAT.virtuales;
const VFILTRO = { top: x => x.t, nuevos: x => x.nw, personalizados: x => x.p };
const PAGE = document.body.dataset.page || "home";
// El catálogo completo vive en /cuadros/: los enlaces y búsquedas viejas de la portada (/#catalogo, /?q=…) se mandan ahí
if (PAGE === "home" && (location.hash === "#catalogo" || /[?&](q|c|amb|sub)=/.test(location.search))) location.replace("/cuadros/" + location.search);
// Páginas cuyo catálogo arranca sin filtro fijo (la URL guarda lo que el visitante filtra)
const CAT_LIBRE = PAGE === "home" || PAGE === "todos";

/* ---------- utilidades ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const soles = n => "S/ " + (Number.isInteger(n) ? n.toLocaleString("es-PE") : n.toFixed(2));
const purl = x => `/cuadro/${x.s}/`;
const absUrl = x => location.origin + purl(x);
const waLink = (msg, num = CONFIG.whatsapp) => `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let toastT;
function toast(msg, action) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button type="button">${esc(action.label)}</button>` : "");
  if (action) t.querySelector("button").onclick = () => { t.classList.remove("is-on"); action.fn(); };
  t.classList.add("is-on");
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("is-on"), 3600);
}

/* ---------- datos ---------- */
const DATA = CAT.productos.map((x, i) => ({ ...x, idx: i }));
const BY = Object.fromEntries(DATA.map(x => [x.s, x]));
const colDe = id => COLECCIONES.find(c => c.id === id);
const subNombre = x => ((colDe(x.c)?.subs || []).find(s => s[0] === x.u) || [])[1] || "";
const piezas = x => x.o === "triptico" ? 3 : x.o === "diptico" ? 2 : 1;
const esH = x => x.o === "horizontal" || x.o === "panoramico";
const precioBase = x => x.q ? null : x.pr ? x.pr : x.o === "triptico" ? P.triptico : x.o === "diptico" ? P.diptico : P.pieza;
// Imagen de un cuadro: las del panel viven en /media/<slug>/, las de la web en /img/cuadros/
const imgSrc = (x, { thumb = false, panel = 0 } = {}) => x.m
  ? `/media/${x.s}/${thumb ? "t" : "obra"}${panel ? "-" + panel : ""}.webp?v=${encodeURIComponent(x.m)}`
  : `/img/cuadros/${thumb ? "t/" : ""}${x.s}${panel ? "-" + panel : ""}.webp`;
const medida = x => x.o === "triptico" ? "Tríptico: 3 lienzos de 45 × 65 cm" : x.o === "diptico" ? "Díptico: 2 lienzos de 45 × 65 cm" : esH(x) ? "Lienzo de 65 × 45 cm (horizontal)" : "Lienzo de 45 × 65 cm";
const AMBS = CAT.ambientes, PERS = VIRTUALES.find(v => v.id === "personalizados") || {};
const subClaves = x => (colDe(x.c)?.subClaves || {})[x.u] || "";
// Etiquetas internas «para quién» y «regalo para…» (no son filtros: ayudan a buscar y sugerir)
const ET = CAT.etiquetas || { para: [], regalos: [] };
ET.temas = ET.temas || [];
const etiq = x => [...(x.pa || []).map(id => ET.para.find(t => t.id === id)), ...(x.oc || []).map(id => ET.regalos.find(t => t.id === id)), ...(x.te || []).map(id => ET.temas.find(t => t.id === id))].filter(Boolean);
// Texto donde se busca: nombre (pesa más), colección, subtema, palabras clave del tema y del ambiente
DATA.forEach(x => {
  x._n = norm(x.n);
  x._p = norm([x.f, subNombre(x), subClaves(x), x.p ? "personalizado " + (PERS.claves || "") : ""].join(" "));
  x._q = norm([x.n, x.f, colDe(x.c)?.nombre, colDe(x.c)?.claves, subNombre(x), subClaves(x),
    x.a.map(a => (AMBS.find(m => m.id === a) || {}).claves || a).join(" "), x.p ? "personalizado " + (PERS.claves || "") : "", x.o, etiq(x).map(t => t.n + " " + t.kw).join(" ")].join(" "));
});
// cuadros «Nuevo» creados/editados desde el panel: el más reciente primero (x.m = fecha de la imagen en base 36)
const fresco = x => x.nw && x.m ? parseInt(x.m, 36) || 0 : 0;
// pts: puntaje del cuadro (1 a 10); baja: tentativa de baja, va al final
const rank = x => (x.t ? 0 : 10) + (x.nw ? 0 : 3) + (x.i ? 0 : 20) + (x.c === "papa" ? 15 : 0) + (x.baja ? 8 : 0) + (10 - (x.pts || 7)) / 5 + (fresco(x) ? -2 : x.idx / 1000);
// Búsqueda: cada palabra debe coincidir con el comienzo de una palabra del cuadro (leones → león, abogados → abogado)
const VACIAS = new Set(["de", "del", "la", "las", "el", "los", "y", "e", "o", "para", "con", "en", "un", "una", "mi", "cuadro", "cuadros"]);
const tokens = q => norm(q).replace(/[^a-z0-9ñ ]/g, " ").split(/\s+/).filter(t => t && !VACIAS.has(t));
const variantes = t => [...new Set([t, t.length > 4 ? t.replace(/es$/, "") : t, t.length > 3 ? t.replace(/s$/, "") : t])];
const tokHit = (txt, t) => variantes(t).some(v => v.length <= 2 ? new RegExp(`(^|[^a-z0-9ñ])${v}([^a-z0-9ñ]|$)`).test(txt) : new RegExp(`(^|[^a-z0-9ñ])${v}`).test(txt));
// Si no coincide tal cual, prueba por sonido (virjen → virgen, cruces → cruz, machupichu → machu picchu)
const fon = s => s.replace(/qu/g, "k").replace(/c([ei])/g, "s$1").replace(/j([ei])/g, "g$1").replace(/ll/g, "y").replace(/h/g, "").replace(/v/g, "b").replace(/z/g, "s").replace(/y/g, "i").replace(/([a-z])\1+/g, "$1");
const tokFon = (x, t) => { x._f ??= fon(x._q); x._c ??= x._f.replace(/[^a-z0-9ñ]/g, ""); const f = fon(t); return tokHit(x._f, f) || (f.length >= 6 && x._c.includes(f)); };
const matches = (x, q) => { const ts = tokens(q); return ts.length ? ts.every(t => tokHit(x._q, t) || tokFon(x, t)) : true; };
// Nombre del cuadro (3) > sus propias palabras: frase, tema, subtema (1) > solo por etiqueta (0): lo específico va primero
const porNombre = (x, q) => tokens(q).reduce((a, t) => a + (tokHit(x._n, t) ? 3 : 0), 0);
const relevancia = (x, q) => tokens(q).reduce((a, t) => a + (tokHit(x._n, t) ? 3 : tokHit(x._p, t) ? 1 : 0), 0);

/* ---------- medición (medicion.js) ---------- */
const T = (name, params) => { try { window.CFTrack && CFTrack.track(name, params); } catch {} };
const LISTA = document.body.dataset.col || document.body.dataset.room || (PAGE === "home" ? "inicio" : PAGE);
const item = (x, extra = {}) => ({ item_id: x.s, item_name: x.n, item_brand: CONFIG.marca, item_category: (colDe(x.c) || {}).nombre || x.c,
  item_category2: subNombre(x) || undefined, item_variant: x.o, price: x.q ? 0 : precioBase(x) + (x.p ? P.personalizar : 0), quantity: 1, ...extra });
const once = new Set(); const T1 = (key, name, params) => { if (once.has(key)) return; once.add(key); T(name, params); };

/* ---------- fecha estimada de llegada (días hábiles de C.entrega) ---------- */
function habiles(n, d = new Date()) { d = new Date(d); while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; } return d; }
const diaTxt = d => d.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(",", "");
function eta() { const [a, b] = (CONFIG.entrega.match(/(\d+)\s*a\s*(\d+)/) || [0, 4, 6]).slice(1).map(Number); return `entre el ${diaTxt(habiles(a))} y el ${diaTxt(habiles(b))}`; }

/* ---------- render ---------- */
function pf(x, { lazy = true, thumb = false, scene = false } = {}) {
  const ld = lazy ? ' loading="lazy" decoding="async"' : "";
  const n = piezas(x);
  if (n > 1) {
    const inner = Array.from({ length: n }, (_, i) =>
      `<span class="pf"><img src="${imgSrc(x, { thumb, panel: i + 1 })}" alt="${esc(x.n)} (panel ${i + 1})"${ld}></span>`).join("");
    return scene ? inner : `<span class="set">${inner}</span>`;
  }
  const cls = "pf" + (esH(x) ? " pf--h" : "");
  if (!x.i) return `<span class="${cls}"><span class="ph"><b>${esc(x.n)}</b><i>Vista previa<br>por WhatsApp</i></span></span>`;
  return `<span class="${cls}"><img src="${imgSrc(x, { thumb })}" alt="${esc(x.n)} — cuadro en lienzo"${ld}></span>`;
}
const nombreHtml = n => n.length <= 22 || !n.includes(" · ") ? esc(n) : (([a, ...b]) => `${esc(a)}<span class="t-sub"><span class="sr"> · </span>${esc(b.join(" · "))}</span>`)(n.split(" · "));
// Todos los cuadros se venden en lienzo: en las tarjetas va el precio del tamaño más chico (config.lienzo, igual que la ficha)
const desdeLienzo = x => { const L = CONFIG.lienzo, z = L && L.tamanos && L.tamanos[0]; if (!z) return null; const k = x.o === "triptico" ? "triptico" : x.o === "diptico" ? "diptico" : "precio"; return z[k] + (x.p ? L.personalizar || 0 : 0); };
const precioTxt = x => x.q ? "Cotizar" : desdeLienzo(x) != null ? `Desde ${soles(desdeLienzo(x))}` : soles(precioBase(x) + (x.p ? P.personalizar : 0));
// «Nuevo» solo en los más recientes (igual que tools/build.py → NUEVO_TAG)
const NUEVO_TAG = new Set(CAT.productos.filter(x => x.nw && x.i && !x.t && !x.baja).slice(0, 8).map(x => x.s));
// Tarjeta: obra, nombre y precio (igual que card() en tools/build.py)
function card(x, { mini = false, add: conAdd = !mini } = {}) {
  const inBag = bag.some(b => b.s === x.s);
  const add = x.q || !conAdd ? "" : `<button class="card__add${inBag ? " is-in" : ""}" data-add="${x.s}" aria-label="${inBag ? "Ya está en tu selección" : "Agregar a mi selección"}: ${esc(x.n)}">${inBag ? "✓" : "+"}</button>`;
  return `<article class="card${mini ? "" : " rv"}" data-s="${x.s}"><div class="card__stage">${pf(x, { thumb: true })}${add}</div>` +
    `<h3>${nombreHtml(x.n)}</h3><span class="card__price">${precioTxt(x)}</span>` +
    `<a class="card__open" href="${purl(x)}" aria-label="Ver ${esc(x.n)}"></a></article>`;
}

function viewsHtml(x) {
  const obra = imgSrc(x, { thumb: true, panel: piezas(x) > 1 ? 1 : 0 });
  const fotos = [...(x.fotos || [])];
  return `<button class="view is-on" role="tab" id="tabObra" aria-selected="true" aria-controls="pStage" data-tab="obra">${x.i ? `<img src="${obra}" alt="" loading="lazy">` : '<span class="view__ph"></span>'}<span>Obra</span></button>` +
    `<button class="view" role="tab" id="tabPared" aria-selected="false" aria-controls="pWall" data-tab="pared"><img src="/img/ambiente/t/${PAREDES[roomFor(x)].img}.webp" alt="" loading="lazy"><span>En tu pared</span></button>` +
    `<button class="view view--3d" role="tab" aria-selected="false" aria-controls="p3d" data-tab="3d"><span class="view__3d" aria-hidden="true">3D</span><span>3D · AR</span></button>` +
    fotos.map(([f, alt]) => `<button class="view" role="tab" aria-selected="false" aria-controls="pPhoto" data-tab="foto" data-src="/img/ambiente/${f}.webp" data-alt="${esc(alt)}"><img src="/img/ambiente/t/${f}.webp" alt="" loading="lazy"><span class="sr">${esc(alt)}</span></button>`).join("");
}

/* ---------- aparición suave ---------- */
const io = !reduced && "IntersectionObserver" in window ? new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
}), { rootMargin: "0px 0px -40px" }) : null;
function reveal(root = document) {
  $$(".rv:not(.in)", root).forEach((el, i) => {
    if (!io) return el.classList.add("in");
    el.style.transitionDelay = `${(i % 4) * 60}ms`; io.observe(el);
  });
}

/* ---------- catálogo ---------- */
const hasCatalog = !!$("#grid");
const F = { col: document.body.dataset.col || "", sub: "", q: "", room: document.body.dataset.room || "", sort: "", fmt: "" };
// Formato (Verticales, Horizontales, 2 y 3 piezas), igual que FMT en tools/build.py
const FMT = { v: x => x.o === "vertical", h: x => x.o === "horizontal" || x.o === "panoramico", 3: x => x.o === "triptico", 2: x => x.o === "diptico" };
const LIM0 = Number($("#catalogo")?.dataset.limite) || 24; let lim = LIM0;
const F0 = { ...F };

const pasa = (x, f) => { const vf = VFILTRO[f.col];
  return (!f.col || (vf ? vf(x) : x.c === f.col)) && (!f.sub || x.u === f.sub) && (!f.room || x.a.includes(f.room)) && (!f.q || matches(x, f.q)) && (!f.fmt || FMT[f.fmt](x)); };
function filtered() {
  let list = DATA.filter(x => pasa(x, F));
  if (F.q && !F.sort) list.sort((a, b) => porNombre(b, F.q) - porNombre(a, F.q) || rank(a) - rank(b));
  else if (F.sort === "az") list.sort((a, b) => a.n.localeCompare(b.n, "es"));
  else if (F.sort === "nuevo") list.sort((a, b) => (b.nw ? 1 : 0) - (a.nw ? 1 : 0) || fresco(b) - fresco(a) || rank(a) - rank(b));
  else if (F.sort === "precio") list.sort((a, b) => (precioBase(a) ?? 1e9) - (precioBase(b) ?? 1e9) || rank(a) - rank(b));
  else if (F.col === "nuevos") list.sort((a, b) => fresco(b) - fresco(a) || rank(a) - rank(b));
  else list.sort((a, b) => rank(a) - rank(b) || fresco(b) - fresco(a));
  return list;
}
function renderFilters() {
  $$("#colFilters [data-col]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.col === F.col)));
  const c = colDe(F.col);
  $("#subFilters").innerHTML = c && c.subs.length > 1 ? [["", "Todo " + c.nombre], ...c.subs].map(([id, n]) =>
    `<button class="chip${F.sub === id ? " is-on" : ""}" data-sub="${id}" aria-pressed="${F.sub === id}">${esc(n)}</button>`).join("") : "";
  $(".filters").classList.toggle("has-sub", !!$("#subFilters").innerHTML);
  $$("#roomFilters [data-room]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.room === F.room)));
  // Conteos en vivo: cuántos quedan si tocas ese tema o ese ambiente (con lo demás que ya elegiste)
  $$("#colFilters [data-col]").forEach(b => { const n = DATA.filter(x => pasa(x, { ...F, col: b.dataset.col, sub: "" })).length;
    $("small", b).textContent = n; b.classList.toggle("is-zero", !n && b.dataset.col !== F.col); });
  $$("#roomFilters [data-room]").forEach(b => { const n = DATA.filter(x => pasa(x, { ...F, room: b.dataset.room })).length;
    $("small", b).textContent = n; b.classList.toggle("is-zero", !n && b.dataset.room !== F.room); });
  $$("#fmtFilters [data-fmt]").forEach(b => { const n = DATA.filter(x => pasa(x, { ...F, fmt: b.dataset.fmt })).length;
    b.setAttribute("aria-pressed", String(b.dataset.fmt === F.fmt)); $("small", b).textContent = n; b.classList.toggle("is-zero", !n && b.dataset.fmt !== F.fmt); });
  $("#sort").value = F.sort;
  if ($("#q").value !== F.q) $("#q").value = F.q;
  const nCol = F.col && ((colDe(F.col) || VIRTUALES.find(v => v.id === F.col) || {}).nombre || F.col), nRoom = F.room && (AMBS.find(a => a.id === F.room) || {}).nombre;
  const nFmt = F.fmt && ($(`#fmtFilters [data-fmt="${F.fmt}"]`)?.firstChild?.textContent || "");
  $("#filtersSum").textContent = [nCol, nRoom, nFmt].filter(Boolean).join(" · ") || "Todos";
  $("#resetFilters").hidden = !(F.q || F.sub || F.fmt || F.col !== F0.col || F.room !== F0.room || (CAT_LIBRE && (F.col || F.room)));
}
function renderGrid() {
  const list = filtered();
  $("#grid").innerHTML = list.slice(0, lim).map(x => card(x)).join("");
  const resto = list.length - Math.min(lim, list.length);
  $("#more").hidden = resto <= 0; $("#moreN").textContent = `quedan ${resto}`;
  $("#empty").hidden = list.length > 0;
  $("#emptyQ").textContent = F.q ? `“${F.q}”` : "cuadros con esos filtros";
  $("#filtersDoneN").textContent = list.length;
  $("#count").textContent = list.length === DATA.length ? `${list.length} cuadros` : `${list.length} de ${DATA.length} cuadros`;
  reveal($("#grid"));
  T("view_item_list", { item_list_id: F.col || F.room || "todos", item_list_name: listaNombre(), items: list.slice(0, 20).map((x, i) => item(x, { index: i })) });
}
function syncUrl() {
  if (!CAT_LIBRE) return;
  const u = new URL(location.href);
  [["q", F.q], ["c", F.col], ["sub", F.sub], ["amb", F.room]].forEach(([k, v]) => v ? u.searchParams.set(k, v) : u.searchParams.delete(k));
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}
const listaNombre = () => [F.col && ((colDe(F.col) || VIRTUALES.find(v => v.id === F.col) || {}).nombre || F.col), F.room && "Ambiente " + F.room, F.q && "Búsqueda"].filter(Boolean).join(" · ") || "Todos los cuadros";
function setFilter(patch, scroll) {
  if (patch.col !== undefined || patch.room !== undefined || patch.sub !== undefined || patch.sort !== undefined)
    T("filtrar", { coleccion: patch.col ?? F.col, subcoleccion: patch.sub ?? F.sub, ambiente: patch.room ?? F.room, orden: patch.sort ?? F.sort });
  if (patch.q && patch.q.length >= 3) { clearTimeout(window.__tq); window.__tq = setTimeout(() => T("search", { search_term: patch.q, resultados: filtered().length }), 1200); }
  if (patch.col !== undefined || patch.sub !== undefined || patch.room !== undefined || patch.q !== undefined || patch.fmt !== undefined) lim = LIM0;
  Object.assign(F, patch);
  renderFilters(); renderGrid(); syncUrl();
  if (scroll) $("#catalogo").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
}
function bindCatalog() {
  if (!hasCatalog) return;
  const params = new URLSearchParams(location.search);
  if (CAT_LIBRE) Object.assign(F, { q: params.get("q") || "", col: params.get("c") || "", room: params.get("amb") || "" });
  if (params.get("sub") && (colDe(F.col)?.subs || []).some(s => s[0] === params.get("sub"))) F.sub = params.get("sub");
  $("#colFilters").addEventListener("click", e => { const b = e.target.closest("[data-col]"); if (b) setFilter({ col: b.dataset.col, sub: "" }); });
  $("#colFilters").addEventListener("keydown", e => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const tabs = $$("#colFilters [data-col]"); const i = tabs.indexOf(document.activeElement);
    if (i < 0) return; e.preventDefault();
    tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length].focus();
  });
  $("#fmtFilters")?.addEventListener("click", e => { const b = e.target.closest("[data-fmt]"); if (b) setFilter({ fmt: b.dataset.fmt }); });
  $("#subFilters").addEventListener("click", e => { const b = e.target.closest("[data-sub]"); if (b) setFilter({ sub: b.dataset.sub }); });
  let t; $("#q").addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => setFilter({ q: e.target.value.trim() }), 140); });
  $("#roomFilters")?.addEventListener("click", e => { const b = e.target.closest("[data-room]"); if (b) setFilter({ room: b.dataset.room }); });
  $("#resetFilters").addEventListener("click", () => setFilter({ col: CAT_LIBRE ? "" : F0.col, sub: "", q: "", fmt: "", room: CAT_LIBRE ? "" : F0.room }));
  $("#more").addEventListener("click", () => { const desde = lim; lim += LIM0 * 2; renderGrid(); $$("#grid .card")[desde]?.querySelector(".card__open")?.focus({ preventScroll: true }); T("ver_mas", { lista: listaNombre(), mostrados: lim }); });
  $("#sort").addEventListener("change", e => setFilter({ sort: e.target.value }));
  const abrir = on => { $(".filters").classList.toggle("is-open", on); $("#filtersToggle").setAttribute("aria-expanded", String(on)); };
  $("#filtersToggle").addEventListener("click", () => abrir(!$(".filters").classList.contains("is-open")));
  $("#filtersDone").addEventListener("click", () => { abrir(false); $("#grid").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); });
  $("#clearFilters").addEventListener("click", () => setFilter({ col: "", sub: "", q: "", room: "", fmt: "" }));
  const changed = F.q || F.sub || F.col !== F0.col || F.room !== F0.room;
  renderFilters();
  // Con cuadros del panel, los contadores fijos del HTML se actualizan
  if (CAT.panel) {
    $$("#colFilters [data-col]").forEach(b => { const k = b.dataset.col, sm = $("small", b); if (!sm) return;
      sm.textContent = DATA.filter(x => !k || (VFILTRO[k] ? VFILTRO[k](x) : x.c === k)).length; });
    $$('a[href="#catalogo"]').forEach(a => { a.textContent = a.textContent.replace(/\d+ cuadros/, DATA.length + " cuadros"); });
  }
  // Al volver con «Atrás» se recupera la posición exacta (el catálogo se vuelve a armar)
  const navEntry = performance.getEntriesByType ? performance.getEntriesByType("navigation")[0] : null;
  const key = "cf_scroll:" + location.pathname + location.search;
  let saved = null; try { saved = sessionStorage.getItem(key); } catch {}
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("pagehide", () => { try { sessionStorage.setItem("cf_scroll:" + location.pathname + location.search, String(scrollY)); sessionStorage.setItem("cf_lim:" + location.pathname + location.search, String(lim)); } catch {} });
  const volviendo = navEntry && navEntry.type === "back_forward" && saved !== null;
  if (volviendo) { try { lim = Math.max(LIM0, Number(sessionStorage.getItem(key.replace("cf_scroll:", "cf_lim:"))) || LIM0); } catch {} }
  if (changed || CAT.panel || lim !== LIM0) renderGrid(); else reveal($("#grid"));
  if (volviendo) {
    $$("#grid .rv").forEach(el => el.classList.add("in"));
    requestAnimationFrame(() => scrollTo({ top: Number(saved), behavior: "instant" }));
  } else if (changed && (F.q || F.col || F.room) && PAGE === "home") setTimeout(() => $("#catalogo").scrollIntoView(), 50);
}

/* ---------- ficha del cuadro (diálogo o página) ---------- */
const dlg = $("#product");
const inline = PAGE === "product";
const dinamico = inline && !!document.body.dataset.dinamico;
const S = { x: null, room: "sala", tab: "obra", pushed: false, prevUrl: null, prevTitle: document.title };
const PAREDES = CAT.paredes;
const roomFor = x => x.a.find(a => PAREDES[a]) || (x.a.includes("oficina") ? "estudio" : "sala");

// La ficha muestra al instante la miniatura (ya bajó con el catálogo) y la cambia por la obra grande cuando termina de llegar
function progresivo(root, sel = "img") {
  root?.querySelectorAll(sel).forEach(img => {
    let full = img.dataset.full, t = img.getAttribute("src");
    if (full) img.removeAttribute("data-full");
    else { full = t; t = full.replace(/\/img\/cuadros\/(?!t\/)/, "/img/cuadros/t/").replace(/\/obra(-\d)?\.webp/, "/t$1.webp"); if (t === full) return; img.src = t; }
    const pre = new Image(); pre.decoding = "async";
    pre.onload = () => { if (img.isConnected && img.getAttribute("src") === t) img.src = full; }; pre.src = full;
  });
}
// Adelanta la obra grande de los cuadros que tocas o miras un momento, para que la ficha abra sin espera
const yaPre = new Set();
function precargar(s) {
  const x = BY[s]; if (!x || !x.i || yaPre.has(s)) return; yaPre.add(s);
  const n = piezas(x);
  (n > 1 ? Array.from({ length: n }, (_, i) => i + 1) : [0]).forEach(panel => { const im = new Image(); im.decoding = "async"; im.src = imgSrc(x, { panel }); });
  if (!dlg) document.head.insertAdjacentHTML("beforeend", `<link rel="prefetch" href="${purl(x)}">`);
}
function bindPrecarga() {
  ["pointerdown", "mouseover", "focusin"].forEach(ev => document.addEventListener(ev, e => { const c = e.target.closest?.(".card[data-s]"); if (c) precargar(c.dataset.s); }, { passive: true }));
  const red = navigator.connection;
  // Lo que solo se mira se adelanta únicamente con buena conexión (Wi-Fi o 4G fuerte): en 4G débil le quitaría velocidad a la ficha
  if (!red || red.saveData || !(red.downlink >= 5) || !("IntersectionObserver" in window)) return;
  const esp = new Map();
  const io = new IntersectionObserver(es => es.forEach(e => {
    const s = e.target.dataset.s;
    if (e.isIntersecting) esp.set(s, setTimeout(() => { io.unobserve(e.target); precargar(s); }, 900));
    else { clearTimeout(esp.get(s)); esp.delete(s); }
  }), { threshold: .6 });
  const mirar = () => $$(".card[data-s]:not([data-pre])").forEach(c => { c.dataset.pre = 1; io.observe(c); });
  mirar(); new MutationObserver(mirar).observe(document.body, { childList: true, subtree: true });
}
// Las obras no se guardan con clic derecho, pulsación larga ni arrastrándolas
function bindProteccion() {
  const obra = e => e.target.closest?.(".pf, .view, .pd__photo, .zoom, .scene, .card, .hero");
  document.addEventListener("contextmenu", e => { if (obra(e) && e.target.closest("img, svg, .pf")) e.preventDefault(); });
  document.addEventListener("dragstart", e => { if (e.target.tagName === "IMG") e.preventDefault(); });
}
function openProduct(slug, tab, { push = true } = {}) {
  const x = BY[slug]; if (!x) return false;
  if (!inline && !dlg) { location.href = purl(x); return true; }
  S.x = x;
  const c = colDe(x.c);
  $("#pCol").textContent = `Colección ${c.nombre}${subNombre(x) && c.subs.length > 1 ? " · " + subNombre(x) : ""}`;
  $("#pTitle").innerHTML = nombreHtml(x.n);
  $("#pPhrase").textContent = x.f;
  if (!inline || dinamico) {
    $("#pStage").innerHTML = pf(x, { lazy: false });
    $("#pSceneArt").innerHTML = pf(x, { lazy: false, scene: true });
    progresivo($("#pStage")); progresivo($("#pSceneArt"));
    $("#pFieldList").innerHTML = (x.k || []).map(([label, ph], i) =>
      `<label class="field"><span>${esc(label)}</span><input name="f${i}" data-label="${esc(label)}" placeholder="${esc(ph)}" maxlength="60"${/opcional/i.test(label) ? "" : " required"}></label>`).join("");
    const comun = (a, b) => (a || []).filter(v => (b || []).includes(v)).length;
    const af = y => comun(y.pa, x.pa) * 3 + comun(y.oc, x.oc) + (y.c === x.c ? 2 : 0) + comun(y.a, x.a) * .5;
    const rel = DATA.filter(y => y.s !== x.s && y.i && !y.q && af(y) >= 3).sort((a, b) => af(b) - af(a) || rank(a) - rank(b)).slice(0, 4);
    if ($("#pRelated")) $("#pRelated").innerHTML = rel.map(y => card(y, { mini: true })).join("");
    if ($("#pPage")) $("#pPage").href = purl(x);
    $("#pViews").innerHTML = viewsHtml(x);
  }
  // Lugares sugeridos mientras escribes (los que tienen mapa listo y salen al instante)
  if (personal(x) && CFPersonal.sugerencias) CFPersonal.sugerencias(x.s).then(l => {
    const inp = $("#pFieldList input"); if (!l.length || !inp || S.x !== x) return;
    $("#pSug")?.remove(); inp.insertAdjacentHTML("afterend", `<datalist id="pSug">${l.map(n => `<option value="${esc(n)}">`).join("")}</datalist>`);
    inp.setAttribute("list", "pSug"); inp.autocomplete = "off";
  });
  $("#pMeasure").textContent = x.o === "triptico" ? "3 × (45 × 65 cm)" : x.o === "diptico" ? "2 × (45 × 65 cm)" : esH(x) ? "65 × 45 cm" : "45 × 65 cm";
  $("#pSize").textContent = medida(x);
  $("#pRooms").textContent = x.a.map(r => r[0].toUpperCase() + r.slice(1)).join(", ");
  $("#pFields").hidden = !x.p;
  restoreFields();
  livePreview();
  if (x.q) {
    $("#pPrice").textContent = "Cotiza por WhatsApp";
    $("#pPriceNote").textContent = "Recuerdo de la visita del Papa: precio a consultar.";
    $("#pAdd").hidden = true; $("#pWa").textContent = "Cotizar por WhatsApp";
  } else {
    $("#pPrice").textContent = soles(precioBase(x) + (x.p ? P.personalizar : 0));
    $("#pPriceNote").textContent = x.p ? `Incluye personalización (+ ${soles(P.personalizar)}). En lienzo y con envío gratis.` : `${medida(x)}. Listo para colgar.`;
    $("#pAdd").hidden = false; $("#pWa").textContent = "Pedir este por WhatsApp";
  }
  updateProductWa(); refreshAddBtn();
  if ($("#pPack")) { $("#pPack").hidden = !enPack(x); $("#pPack").innerHTML = `<b>${packTxt()}</b> combinando los que quieras`; }
  if ($("#pEta")) $("#pEta").innerHTML = `<b>Envío gratis</b> · pide hoy y llega ${eta()} en Lima`;
  if (window.requestIdleCallback) requestIdleCallback(preloadWalls, { timeout: 2500 }); else setTimeout(preloadWalls, 1200);
  S.room = roomFor(x);
  setTab(tab || "obra"); renderScene();
  if (!inline) {
    const wasOpen = dlg.open;
    if (!wasOpen) {
      S.prevUrl = location.pathname + location.search + location.hash; S.prevTitle = document.title;
      dlg.showModal();
    }
    dlg.scrollTop = 0;
    if (push && location.pathname !== purl(x)) {
      if (wasOpen && location.pathname.startsWith("/cuadro/")) history.replaceState({ cuadro: x.s }, "", purl(x));
      else { history.pushState({ cuadro: x.s }, "", purl(x)); S.pushed = true; }
    }
    document.title = `${x.n} · Cuadro en lienzo | ${CONFIG.marca}`;
  }
  recordView(x.s);
  T("view_item", { currency: "PEN", value: item(x).price, items: [item(x)] });
  return true;
}
function closeProduct() {
  if (!dlg || !dlg.open) return;
  dlg.close();
}
function onDialogClosed() {
  document.title = S.prevTitle;
  if (location.pathname.startsWith("/cuadro/")) {
    if (S.pushed && history.state && history.state.cuadro) { S.pushed = false; history.back(); }
    else history.replaceState(null, "", S.prevUrl || "/");
  }
  S.pushed = false;
}
const fieldKey = () => "cf_fields_" + S.x.s;
// Lo que va al pedido: lo escrito + lo que el diseño agregue (p. ej. las coordenadas del mapa real)
function camposPedido() {
  const f = fieldValues().filter(([, v]) => v);
  const ex = window.CFPersonal && CFPersonal.extra && S.x ? CFPersonal.extra(S.x.s, $$("#pFieldList input").map(i => i.value.trim())) : null;
  return ex ? [...f, ex] : f;
}
function fieldValues() { return $$("#pFieldList input").map(i => [i.dataset.label, i.value.trim()]); }
function restoreFields() {
  const saved = store.get(fieldKey(), {});
  $$("#pFieldList input").forEach(i => { if (saved[i.name]) i.value = saved[i.name]; });
  // Enlaces con datos ya puestos (p. ej. /cuadro/tu-ciudad/?f0=Miraflores, Lima desde /mapa/…)
  if (inline) { const q = new URLSearchParams(location.search); $$("#pFieldList input").forEach(i => { const v = q.get(i.name); if (v) i.value = v.slice(0, 60); }); }
}
function productMsg(code = "") {
  const x = S.x;
  if (x.q) return `Hola, quiero cotizar el cuadro «${x.n}» (Papa León XIV).\n${absUrl(x)}` + (code ? `\nCódigo: ${code}` : "");
  const f = x.p ? camposPedido().map(([l, v]) => `  · ${l}: ${v}`).join("\n") : "";
  return `Hola, quiero pedir este cuadro:\n• ${x.n} — ${medida(x)} — ${$("#pPrice").textContent}` + (f ? `\n${f}` : "") + `\n${absUrl(x)}` + (code ? `\nCódigo: ${code}` : "") + `\n\n¿Me confirman el envío a mi dirección?`;
}
function updateProductWa() { $("#pWa").href = waLink(productMsg(), S.x.q ? CONFIG.whatsappPapa : CONFIG.whatsapp); }
function refreshAddBtn() {
  const n = bag.filter(b => b.s === S.x.s).reduce((a, b) => a + b.qty, 0);
  $("#pAdd").textContent = n && !S.x.p ? `En tu selección (${n}) · Agregar otro` : "Agregar a mi selección";
  const bb = $("#bbAdd"); if (bb) { bb.textContent = n && !S.x.p ? "✓" : "+"; bb.classList.toggle("is-in", !!n); }
}
function setTab(t, btn) {
  S.tab = t;
  const views = $$("#pViews .view");
  btn = btn || views.find(v => v.dataset.tab === t) || views[0];
  views.forEach(v => { const on = v === btn; v.classList.toggle("is-on", on); v.setAttribute("aria-selected", String(on)); v.tabIndex = on ? 0 : -1; });
  $("#pStage").hidden = t !== "obra";
  $("#pWall").hidden = t !== "pared";
  if (t === "pared") preloadWalls();
  $("#pPhoto").hidden = t !== "foto";
  if (S.x && t !== "obra") T1(t + S.x.s + (btn && btn.dataset.src || ""), "ver_" + t, { item_id: S.x.s, item_name: S.x.n, ...(t === "foto" ? { foto: (btn && btn.dataset.alt) || "" } : {}) });
  $("#p3d").hidden = t !== "3d";
  if (t === "3d") open3D();
  if (t === "foto") {
    const img = $("#pPhotoImg");
    img.src = btn.dataset.src; img.alt = btn.dataset.alt;
    $("#pPhotoCap").textContent = btn.dataset.alt;
  }
  $("#pZoom").hidden = t === "pared" || t === "3d" || (t === "obra" && !(S.x && (S.x.i || personal(S.x))));
}
function zoomSrc() {
  if (S.tab === "foto") return [$("#pPhotoImg").src, $("#pPhotoImg").alt];
  if (personal(S.x)) return ["", S.x.n, $("#pStage .pf").innerHTML];
  const x = S.x; return [imgSrc(x, { panel: piezas(x) > 1 ? 1 : 0 }), x.n];
}
function openZoom([src, alt, html]) {
  if (S.x) T("zoom", { item_id: S.x.s });
  const z = $("#zoom"), img = $("#zoomImg"), st = $("#zoomStage");
  $("#zoomSvg")?.remove();
  img.hidden = !!html;
  if (html) st.insertAdjacentHTML("beforeend", `<div class="zoom__svg" id="zoomSvg" role="img" aria-label="${esc(alt)}">${html}</div>`);
  else { img.src = src; img.alt = alt; }
  z.classList.remove("is-z");
  z.showModal(); abrirCapa("zoom"); if (html) encoger(st);
}
/* Vista previa en vivo de los personalizados */
const personal = x => !!(x && window.CFPersonal && CFPersonal.tiene(x.s));
// Textos muy largos: se angostan para que nunca se salgan del cuadro (el SVG mide 600 de ancho)
const encoger = el => el.querySelectorAll("svg text").forEach(t => { try { if (t.getComputedTextLength() > 560) { t.setAttribute("textLength", 560); t.setAttribute("lengthAdjust", "spacingAndGlyphs"); } } catch {} });
function livePreview() {
  const x = S.x; if (!personal(x)) return;
  const vals = $$("#pFieldList input").map(i => i.value.trim());
  const draw = el => { if (el) { el.classList.remove("pf--h"); el.innerHTML = CFPersonal.svg(x.s, vals); encoger(el); } };
  draw($("#pStage .pf")); draw($("#pSceneArt .pf"));
  const nota = CFPersonal.nota(x.s);
  $("#pPersNote").textContent = (nota ? nota + " " : "") + "Te mandamos la final por WhatsApp antes de imprimir.";
  // Diseños que necesitan internet (el mapa real de «Tu ciudad»): se piden al dejar de escribir
  if (CFPersonal.cargar) {
    clearTimeout(window.__tmap);
    window.__tmap = setTimeout(() => CFPersonal.cargar(x.s, vals).then(nuevo => {
      if (!nuevo || S.x !== x || $$("#pFieldList input").map(i => i.value.trim()).join("|") !== vals.join("|")) return;
      livePreview(); updateProductWa();
      // Si la vista ampliada está abierta, también se actualiza (antes se quedaba en «Dibujando el mapa…»)
      const zs = $("#zoom").open && $("#zoomSvg"); if (zs) { zs.innerHTML = CFPersonal.svg(x.s, vals); encoger(zs); }
      if (S.tab === "3d") { mvFor = null; open3D(); }
    }), 450);
  }
}
/* ---------- 3D y realidad aumentada (model-viewer, se carga solo al usarlo) ---------- */
const MV_SRC = "/vendor/model-viewer-4.3.1.min.js";
let mvLoading = null;
const loadMV = () => mvLoading || (mvLoading = new Promise((ok, ko) => {
  if (customElements.get("model-viewer")) return ok();
  const sc = document.createElement("script"); sc.type = "module"; sc.src = MV_SRC;
  sc.onload = () => customElements.whenDefined("model-viewer").then(ok); sc.onerror = ko;
  document.head.append(sc);
}));
// Recorta la imagen a la proporción del cuadro y la devuelve como dataURL
function artTexture(src, horizontal, svgMarkup) {
  return new Promise((ok, ko) => {
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => {
      const ar = horizontal ? 1 / 0.772 : 0.772, W = horizontal ? 1400 : 1080, H = Math.round(W / ar);
      const c = document.createElement("canvas"); c.width = W; c.height = H;
      const g = c.getContext("2d"), s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      ok(c.toDataURL("image/jpeg", .9));
    };
    img.onerror = ko;
    img.src = svgMarkup ? URL.createObjectURL(new Blob([svgMarkup.replace("<svg ", '<svg width="900" height="1170" ')], { type: "image/svg+xml" })) : src;
  });
}
let mvFor = null;
async function open3D() {
  const x = S.x, wrap = $("#mvWrap");
  if (mvFor === x.s + "|" + (personal(x) ? $$("#pFieldList input").map(i => i.value).join("|") : "")) return;
  mvFor = x.s + "|" + (personal(x) ? $$("#pFieldList input").map(i => i.value).join("|") : "");
  try { await loadMV(); } catch { wrap.innerHTML = '<p class="mv-loading">No se pudo cargar el visor 3D.</p>'; return; }
  const n = piezas(x), h = esH(x) && n === 1;
  const glb = n === 3 ? "marco-3" : n === 2 ? "marco-2" : h ? "marco-h" : "marco-v";
  let mv = $("#mv");
  if (!mv) {
    wrap.innerHTML = `<model-viewer id="mv" ar ar-modes="webxr scene-viewer quick-look" ar-placement="wall" ar-scale="fixed"
      camera-controls touch-action="pan-y" shadow-intensity="1.1" shadow-softness=".8" exposure="1.05" environment-image="neutral"
      camera-orbit="18deg 82deg 118%" min-camera-orbit="auto auto auto" interaction-prompt="auto" interpolation-decay="120">
      <button slot="ar-button" class="btn btn--light ar-btn">Ver en mi pared</button>
      <div slot="progress-bar"></div></model-viewer>`;
    mv = $("#mv");
    mv.addEventListener("ar-status", e => { if (e.detail.status === "session-started") T("realidad_aumentada", { item_id: S.x.s, item_name: S.x.n }); if (e.detail.status === "failed") toast("Tu celular no permitió abrir la cámara para la realidad aumentada"); });
  }
  mv.alt = `${x.n}: cuadro en lienzo en 3D`;
  const apply = async () => {
    const mats = mv.model ? mv.model.materials : [];
    for (let i = 0; i < n; i++) {
      const mat = mats.find(m => m.name === "obra" + (i + 1)); if (!mat) continue;
      let url;
      if (personal(x)) url = await artTexture(null, false, CFPersonal.svg(x.s, $$("#pFieldList input").map(v => v.value.trim())));
      else if (!x.i) continue;
      else url = await artTexture(imgSrc(x, { panel: n > 1 ? i + 1 : 0 }), h);
      const tex = await mv.createTexture(url);
      mat.pbrMetallicRoughness.baseColorTexture.setTexture(tex);
    }
    mv.classList.add("is-ready");
  };
  mv.classList.remove("is-ready");
  const src = `/3d/${glb}.glb`;
  if (mv.getAttribute("src") !== src) { mv.addEventListener("load", apply, { once: true }); mv.setAttribute("src", src); }
  else if (mv.loaded) apply(); else mv.addEventListener("load", apply, { once: true });
}

let wallsReady = false;
function preloadWalls() {
  if (wallsReady) return; wallsReady = true;
  Object.values(PAREDES).forEach(w => { const i = new Image(); i.decoding = "async"; i.src = `/img/ambiente/${w.img}.webp`; });
}
function renderScene() {
  const s = $("#pScene"), w = PAREDES[S.room], bg = $("#pSceneBg");
  const apply = () => {
    [["--cx", w.cx], ["--cy", w.cy], ["--cm", w.cm], ["--gap", w.gap]].forEach(([k, v]) => s.style.setProperty(k, v));
    s.classList.remove("is-swapping");
  };
  $$("#sceneRoom [data-v]").forEach(b => b.setAttribute("aria-checked", String(b.dataset.v === S.room)));
  const src = `/img/ambiente/${w.img}.webp`;
  if (bg.getAttribute("src") === src) return apply();
  // Fundido: se cambia la foto recién cuando está decodificada (sin parpadeo)
  s.classList.add("is-swapping");
  const next = new Image(); next.src = src;
  (next.decode ? next.decode() : Promise.resolve()).catch(() => {}).then(() => {
    if (PAREDES[S.room] !== w) return;
    bg.src = src; bg.alt = `Pared de ${w.nombre.toLowerCase()} con el cuadro a escala`; apply();
  });
}
function bindProduct() {
  if (!$("#pTitle")) return;
  $("#pViews").addEventListener("click", e => { const b = e.target.closest(".view"); if (b) setTab(b.dataset.tab, b); });
  $("#pViews").addEventListener("keydown", e => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const v = $$("#pViews .view"), i = v.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const n = v[(i + (e.key === "ArrowRight" ? 1 : -1) + v.length) % v.length];
    setTab(n.dataset.tab, n); n.focus(); n.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
  $("#pZoom").addEventListener("click", () => openZoom(zoomSrc()));
  $("#pStage").addEventListener("click", e => { if (S.x && (S.x.i || personal(S.x)) && e.target.closest("img,svg")) openZoom(zoomSrc()); });
  $("#pPhoto").addEventListener("click", () => openZoom(zoomSrc()));
  $("#sceneRoom").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) { S.room = b.dataset.v; renderScene(); T("ver_pared_ambiente", { item_id: S.x.s, ambiente: S.room }); } });
  $("#pFields").addEventListener("input", () => {
    store.set(fieldKey(), Object.fromEntries($$("#pFieldList input").map(i => [i.name, i.value])));
    T1("pers" + S.x.s, "personalizar", { item_id: S.x.s, item_name: S.x.n });
    updateProductWa(); livePreview();
    if (S.tab === "3d") { clearTimeout(window.__t3d); window.__t3d = setTimeout(open3D, 350); }
  });
  $("#pFields").addEventListener("submit", e => e.preventDefault());
  const firstMissing = () => $$("#pFieldList input[required]").find(i => !i.value.trim());
  $("#pAdd").addEventListener("click", () => {
    if (S.x.p && firstMissing()) { firstMissing().focus(); toast("Completa los datos para personalizar"); return; }
    addToBag(S.x.s, S.x.p ? camposPedido() : null);
    refreshAddBtn();
  });
  $("#pWa").addEventListener("click", e => {
    if (S.x.p && firstMissing()) { e.preventDefault(); firstMissing().focus(); toast("Completa los datos para personalizar"); return; }
    if (pedidoReciente()) return;
    const code = window.CFTrack ? CFTrack.codigo() : "";
    $("#pWa").href = waLink(productMsg(code), S.x.q ? CONFIG.whatsappPapa : CONFIG.whatsapp);
    const it = item(S.x);
    T("begin_checkout", { currency: "PEN", value: it.price, items: [it], via: "ficha" });
    T("generate_lead", { currency: "PEN", value: it.price, transaction_id: code, items: [it], via: S.x.q ? "cotizar" : "ficha", ...((window.CFTrack && CFTrack.origen()) || {}) });
    const ent = store.get("cf_entrega", {});
    window.CFTrack && CFTrack.pedido({ codigo: code, via: S.x.q ? "cotizar" : "ficha", lugar: ent.lugar || "", pago: ent.pago || "", regalo: !!ent.regalo,
      items: [{ s: S.x.s, n: S.x.n, qty: 1, precio: it.price, f: S.x.p ? camposPedido() : null }] });
  });
  // Barra de compra fija (celular): visible mientras los botones principales no se ven completos; usa los mismos botones
  const bar = $("#buyBar");
  if (bar && "IntersectionObserver" in window) {
    const ver = v => { bar.classList.toggle("is-on", v); bar.setAttribute("aria-hidden", String(!v)); document.body.classList.toggle("bb-on", v); };
    new IntersectionObserver(([en]) => ver(en.intersectionRatio < 0.99), { threshold: [0, 0.99, 1] }).observe($("#pBuy"));
    $("#bbWa").addEventListener("click", e => { e.preventDefault(); T("barra_compra", { item_id: S.x.s, accion: "whatsapp" }); $("#pWa").click(); });
    $("#bbAdd")?.addEventListener("click", () => { T("barra_compra", { item_id: S.x.s, accion: "agregar" }); $("#pAdd").click(); });
  }
  // Compartir: WhatsApp, Facebook, copiar y el menú del celular
  const shareText = () => `${S.x.n} · ${precioTxt(S.x)} — Cuadros Finos`;
  const syncShare = () => {
    if (!S.x) return;
    const url = absUrl(S.x), utm = (src, med) => `${url}?utm_source=${src}&utm_medium=${med}&utm_campaign=compartir`;
    $("#shWa").href = `https://wa.me/?text=${encodeURIComponent(shareText() + "\n" + utm("whatsapp", "compartido"))}`;
    $("#shFb").href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(utm("facebook", "compartido"))}`;
    $("#pShare").hidden = !navigator.share;
  };
  $("#pTitle") && new MutationObserver(syncShare).observe($("#pTitle"), { childList: true });
  $("#shWa").addEventListener("click", () => T("share", { method: "whatsapp", content_type: "cuadro", item_id: S.x.s }));
  $("#shFb").addEventListener("click", () => T("share", { method: "facebook", content_type: "cuadro", item_id: S.x.s }));
  $("#shCopy").addEventListener("click", async () => {
    const url = absUrl(S.x);
    try { await navigator.clipboard.writeText(url); }
    catch { const t = document.createElement("textarea"); t.value = url; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    T("share", { method: "copiar_enlace", content_type: "cuadro", item_id: S.x.s });
    $("#shCopy span").textContent = "¡Copiado!"; toast("Enlace copiado: pégalo donde quieras");
    setTimeout(() => ($("#shCopy span").textContent = "Copiar enlace"), 2200);
  });
  $("#pShare").addEventListener("click", async () => {
    T("share", { method: "nativo", content_type: "cuadro", item_id: S.x.s });
    try { await navigator.share({ title: S.x.n, text: shareText(), url: absUrl(S.x) + "?utm_source=compartido&utm_medium=nativo&utm_campaign=compartir" }); } catch {}
  });
  if (dlg) {
    dlg.addEventListener("close", onDialogClosed);
    dlg.addEventListener("click", e => { if (e.target === dlg || e.target.closest("[data-close]")) closeProduct(); });
  }
  if (inline) openProduct(document.body.dataset.slug, new URLSearchParams(location.search).get("vista") === "pared" ? "pared" : "obra", { push: false });
}

/* ---------- «Atrás» del celular cierra la capa abierta (búsqueda, guía, foto, selección) ---------- */
let capa = null, popPropio = false, navegando = false;
function abrirCapa(k) { if (capa === k) return; if (!capa) history.pushState(Object.assign({}, history.state, { capa: k }), ""); capa = k; }
function cerrarCapa(k) { if (capa !== k) return; capa = null; if (!navegando && history.state && history.state.capa) { popPropio = true; history.back(); } }
// Al tocar un enlace dentro de una capa, se reemplaza su entrada (así «atrás» vuelve a la página, no a la capa)
document.addEventListener("click", e => {
  if (!capa || !history.state || !history.state.capa) return;
  const a = e.target.closest("a[href]"); if (!a || e.defaultPrevented || a.target === "_blank" || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  if (!a.closest("dialog, .drawer")) return;
  const u = new URL(a.href, location.href); if (u.origin !== location.origin) return;
  e.preventDefault(); navegando = true; location.replace(u.href);
});
addEventListener("popstate", () => {
  if (popPropio) { popPropio = false; return; }
  if (!capa) return;
  const k = capa; capa = null;
  if (k === "bag") closeBag(); else { const d = { search: sdlg, quiz, zoom: $("#zoom") }[k]; if (d && d.open) d.close(); }
});

document.addEventListener("focusin", e => { if (e.target.matches("input:not([type=checkbox]), textarea, select")) document.body.classList.add("escribiendo"); });
document.addEventListener("focusout", () => setTimeout(() => { if (!document.activeElement || !document.activeElement.matches("input:not([type=checkbox]), textarea, select")) document.body.classList.remove("escribiendo"); }, 50));

/* ---------- vistos recientemente ---------- */
function recordView(s) {
  const v = store.get("cf_vistos", []).filter(x => x !== s && BY[x]);
  v.unshift(s); store.set("cf_vistos", v.slice(0, 12));
}

function renderRecent() {
  const sec = $("#recent"); if (!sec) return;
  const cur = document.body.dataset.slug;
  const list = store.get("cf_vistos", []).filter(s => s !== cur).map(s => BY[s]).filter(Boolean).slice(0, 8);
  sec.hidden = list.length < 2;
  if (!sec.hidden) { $("#recentGrid").innerHTML = list.map(x => card(x)).join(""); reveal(sec); }
}

/* ---------- selección (carrito por WhatsApp) ---------- */
// Un doble toque en «Pedir» abre WhatsApp una vez y registra un solo pedido
let ultimoPedido = 0;
const pedidoReciente = () => { const r = Date.now() - ultimoPedido < 4000; ultimoPedido = Date.now(); return r; };
const MAX_QTY = 50;
let bag = store.get("cf_bag", []).filter(b => b && BY[b.s] && !BY[b.s].q && b.qty > 0);
const unit = b => precioBase(BY[b.s]) + (b.f && b.f.length ? P.personalizar : 0);
/* Precio por cantidad: cuadros sueltos (lienzo de 45 × 65) se cobran de 3 en 3 al precio del tríptico y 2 al del díptico */
const enPack = x => !!x && !x.q && !x.p && !x.pr && piezas(x) === 1;
const packPrecio = n => Math.floor(n / 3) * P.triptico + (n % 3 === 2 ? Math.min(P.diptico, 2 * P.pieza) : (n % 3) * P.pieza);
function packs() { const n = bag.filter(b => enPack(BY[b.s])).reduce((a, b) => a + b.qty, 0); return { n, ahorro: Math.max(0, n * P.pieza - packPrecio(n)) }; }
const packTxt = () => `Lleva 3 por ${soles(P.triptico)}` + (P.diptico < 2 * P.pieza ? ` · 2 por ${soles(P.diptico)}` : "");
function saveBag() { store.set("cf_bag", bag); renderBag(); }
function addToBag(s, f = null) {
  const x = BY[s]; if (!x || x.q) return;
  if (x.p && !f) { openProduct(s); toast("Escribe los datos para personalizarlo"); return; }
  const key = JSON.stringify(f);
  const ex = bag.find(b => b.s === s && JSON.stringify(b.f) === key);
  if (ex && ex.qty >= MAX_QTY) { toast(`Para más de ${MAX_QTY}, escríbenos por WhatsApp`); return; }
  ex ? ex.qty++ : bag.push({ s, f, qty: 1 });
  T("add_to_cart", { currency: "PEN", value: unit({ s, f }), items: [item(x, { price: unit({ s, f }) })], lista: LISTA });
  saveBag(); syncAddButtons();
  const badge = $("#bagCount"); badge.classList.remove("pop"); void badge.offsetWidth; badge.classList.add("pop");
  if ($("#bag").getAttribute("aria-hidden") !== "false") toast(`«${x.n}» está en tu selección`, { label: "Ver selección", fn: openBag });
}
function bagMessage(code = "") {
  const { ahorro } = packs(), total = bagTotal();
  const lines = bag.map(b => {
    const x = BY[b.s];
    const f = b.f && b.f.length ? "\n" + b.f.map(([l, v]) => `    · ${l}: ${v}`).join("\n") : "";
    return `• ${b.qty} × ${x.n} (${medida(x)}) — ${soles(unit(b) * b.qty)}${f}\n  ${absUrl(x)}`;
  });
  const d = store.get("cf_entrega", {});
  const extra = [d.lugar && `Entrega en: ${d.lugar}`, d.pago && `Pago: ${d.pago}`, d.regalo && "Es para regalo 🎁"].filter(Boolean).join("\n");
  return `Hola, quiero pedir estos cuadros:\n${lines.join("\n")}\n\n` + (ahorro ? `Descuento por cantidad: − ${soles(ahorro)}\n` : "") + `Total: ${soles(total)} (envío gratis)` + (extra ? `\n${extra}` : "") + (code ? `\nCódigo: ${code}` : "") + `\n¿Me confirman el envío${d.lugar ? "" : " a mi dirección"}?`;
}
/* Sugerencia en la selección: armar el tríptico (más barato que 3 sueltos) o un cuadro que combine */
function bagUpsell() {
  const { n } = packs(), falta = n % 3 ? 3 - (n % 3) : 0;
  const head = n && falta ? `<p class="bag-up__msg">Agrega ${falta} cuadro${falta > 1 ? "s" : ""} más y los 3 te salen <b>${soles(P.triptico)}</b> (pagas ${soles(packPrecio(n + falta) - packPrecio(n))} más). Envío gratis.</p>` : "";
  const cols = new Set(bag.map(b => BY[b.s].c));
  const enSet = new Set(bag.flatMap(b => BY[b.s].set || []));
  const sug = DATA.filter(x => cols.has(x.c) && enPack(x) && x.i && !enSet.has(x.s) && !bag.some(b => b.s === x.s)).sort((a, b) => rank(a) - rank(b)).slice(0, 2);
  return sug.length ? `<div class="bag-up"><p class="kicker">${head ? "Te conviene" : "Combinan con tu selección"}</p>${head}<div class="cards cards--mini">${sug.map(x => card(x, { mini: true, add: true })).join("")}</div></div>` : "";
}
function renderBag() {
  const n = bag.reduce((a, b) => a + b.qty, 0);
  const badge = $("#bagCount"); badge.hidden = !n; badge.textContent = n;
  $("#openBag").setAttribute("aria-label", n ? `Mi selección: ${n} cuadro${n > 1 ? "s" : ""}` : "Mi selección");
  const total = bagTotal(), { ahorro } = packs();
  $("#bagTotal").textContent = soles(total);
  if ($("#bagDsc")) { $("#bagDsc").hidden = !ahorro; $("#bagDscN").textContent = "− " + soles(ahorro); }
  $("#bagFoot").hidden = !n;
  $("#bagList").innerHTML = n ? bag.map((b, i) => {
    const x = BY[b.s];
    const f = b.f && b.f.length ? b.f.map(([l, v]) => `${esc(l)}: ${esc(v)}`).join(" · ") : medida(x);
    return `<div class="bag-item">
      <a href="${purl(x)}" aria-label="Ver ${esc(x.n)}">${pf(x, { thumb: true })}</a>
      <div><h3>${esc(x.n)}</h3><p>${f}</p>
        <div class="qty"><button data-q="${i}" data-d="-1" aria-label="Quitar uno de ${esc(x.n)}">−</button><span aria-live="polite">${b.qty}</span><button data-q="${i}" data-d="1" aria-label="Agregar uno de ${esc(x.n)}">+</button></div></div>
      <div class="bag-item__r"><strong>${soles(unit(b) * b.qty)}</strong><button class="rm" data-rm="${i}">Quitar</button></div>
    </div>`;
  }).join("") + bagUpsell() : `<div class="bag-empty"><p>Aún no guardas cuadros.</p><p class="muted small">Toca “+” en cualquier cuadro para armar tu selección y pedir todo en un solo mensaje.</p><a href="/cuadros/" class="btn btn--line" data-close-bag>Ver cuadros</a></div>`;
  $("#bagWa").href = waLink(bagMessage());
  if ($("#bagEta")) $("#bagEta").textContent = `Envío gratis. Pide hoy y llega ${eta()} en Lima. Pagas al confirmar por WhatsApp (Yape, Plin, transferencia o tarjeta): nada en la web.`;
}
const drawer = $("#bag");
let lastFocus = null;
const bagItems = () => bag.map(b => item(BY[b.s], { price: unit(b), quantity: b.qty }));
function bagTotal() { return bag.reduce((a, b) => a + unit(b) * b.qty, 0) - packs().ahorro; }
function openBag() {
  if (dlg && dlg.open) closeProduct();
  abrirCapa("bag");
  T("view_cart", { currency: "PEN", value: bagTotal(), items: bagItems() });
  lastFocus = document.activeElement;
  $("#toast").classList.remove("is-on");
  drawer.removeAttribute("inert"); drawer.setAttribute("aria-hidden", "false");
  document.documentElement.classList.add("lock");
  setTimeout(() => $(".drawer__head [data-close-bag]").focus(), 60);
}
function closeBag() {
  cerrarCapa("bag");
  drawer.setAttribute("aria-hidden", "true"); drawer.setAttribute("inert", "");
  document.documentElement.classList.remove("lock");
  lastFocus && lastFocus.focus && lastFocus.focus();
}
function bindBag() {
  $("#openBag").addEventListener("click", openBag);
  // Barra fija con el total y «Enviar pedido» mientras el botón grande no se ve (la selección se desplaza entera)
  const panel = $("#bag .drawer__panel"), wa = $("#bagWa");
  if (panel && wa && "IntersectionObserver" in window) {
    const bar = document.createElement("button");
    bar.type = "button"; bar.className = "bag-bar"; bar.hidden = true;
    panel.appendChild(bar);
    const pintar = () => { bar.innerHTML = `<span>Total <b>${esc($("#bagTotal").textContent)}</b></span><span>Enviar pedido →</span>`; };
    let visto = true;
    const ver = () => { bar.hidden = visto || $("#bagFoot").hidden; if (!bar.hidden) pintar(); };
    new IntersectionObserver(([e]) => { visto = e.isIntersecting; ver(); }, { root: panel }).observe(wa);
    new MutationObserver(ver).observe($("#bagTotal"), { childList: true, characterData: true, subtree: true });
    bar.addEventListener("click", () => wa.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "end" }));
  }
  drawer.addEventListener("click", e => {
    const q = e.target.closest("[data-q]");
    if (q && +q.dataset.d > 0 && bag[+q.dataset.q].qty >= MAX_QTY) { toast(`Para más de ${MAX_QTY} cuadros iguales, escríbenos por WhatsApp`); return; }
    if (q) { const b = bag[+q.dataset.q]; if (+q.dataset.d < 0) T("remove_from_cart", { currency: "PEN", value: unit(b), items: [item(BY[b.s], { price: unit(b) })] }); b.qty += +q.dataset.d; if (b.qty < 1) bag.splice(+q.dataset.q, 1); saveBag(); syncAddButtons(); return; }
    const rm = e.target.closest("[data-rm]");
    if (rm) {
      const [gone] = bag.splice(+rm.dataset.rm, 1); saveBag(); syncAddButtons();
      T("remove_from_cart", { currency: "PEN", value: unit(gone) * gone.qty, items: [item(BY[gone.s], { price: unit(gone), quantity: gone.qty })] });
      toast(`Quitaste «${BY[gone.s].n}»`, { label: "Deshacer", fn: () => { bag.push(gone); saveBag(); syncAddButtons(); openBag(); } });
      return;
    }
    const enl = e.target.closest("a[href]");
    if (enl && enl.target !== "_blank") {
      if (capa && history.state && history.state.capa && new URL(enl.href, location.href).origin === location.origin) { e.preventDefault(); navegando = true; closeBag(); location.replace(enl.href); return; }
      closeBag(); }
    else if (e.target.closest("[data-close-bag]")) closeBag();
  });
  drawer.addEventListener("keydown", e => {
    if (e.key === "Escape") return closeBag();
    if (e.key !== "Tab") return;
    const f = $$("a[href],button:not([disabled])", $(".drawer__panel")).filter(el => el.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });
  $("#bagShare").addEventListener("click", async () => {
    T("share", { method: "seleccion", content_type: "seleccion" });
    const u = new URL("/", location.origin); u.searchParams.set("seleccion", bag.map(b => b.s + (b.qty > 1 ? "*" + b.qty : "")).join(","));
    try { if (navigator.share) await navigator.share({ title: "Mi selección de cuadros", url: u.href }); else { await navigator.clipboard.writeText(u.href); toast("Enlace de tu selección copiado"); } } catch {}
  });
  // Datos de entrega: se recuerdan y van en el mensaje
  const ent = store.get("cf_entrega", {});
  $("#bagLugar").value = ent.lugar || ""; $("#bagPago").value = ent.pago || ""; $("#bagRegalo").checked = !!ent.regalo;
  const saveEnt = () => { store.set("cf_entrega", { lugar: $("#bagLugar").value.trim(), pago: $("#bagPago").value, regalo: $("#bagRegalo").checked }); $("#bagWa").href = waLink(bagMessage()); };
  $("#bagForm").addEventListener("input", saveEnt); $("#bagForm").addEventListener("change", saveEnt);
  $("#bagLugar").addEventListener("change", () => $("#bagLugar").value.trim() && T("add_shipping_info", { currency: "PEN", value: bagTotal(), shipping_tier: $("#bagLugar").value.trim(), items: bagItems() }));
  $("#bagPago").addEventListener("change", () => $("#bagPago").value && T("add_payment_info", { currency: "PEN", value: bagTotal(), payment_type: $("#bagPago").value, items: bagItems() }));
  $("#bagWa").addEventListener("click", () => {
    if (pedidoReciente()) return;
    const code = window.CFTrack ? CFTrack.codigo() : "";
    $("#bagWa").href = waLink(bagMessage(code));
    T("begin_checkout", { currency: "PEN", value: bagTotal(), items: bagItems(), via: "seleccion" });
    T("generate_lead", { currency: "PEN", value: bagTotal(), transaction_id: code, items: bagItems(), via: "seleccion", piezas: bag.reduce((a, b) => a + b.qty, 0), ...((window.CFTrack && CFTrack.origen()) || {}) });
    window.CFTrack && CFTrack.pedido({ codigo: code, via: "seleccion", lugar: $("#bagLugar").value.trim(), pago: $("#bagPago").value, regalo: $("#bagRegalo").checked,
      descuento: packs().ahorro, items: bag.map(b => ({ s: b.s, n: BY[b.s].n, qty: b.qty, precio: unit(b), f: b.f && b.f.length ? b.f : null })) });
  });
  $("#bagForm").addEventListener("submit", e => e.preventDefault());
  // Selección compartida por enlace (?seleccion=slug,slug*2)
  const shared = new URLSearchParams(location.search).get("seleccion");
  if (shared) {
    shared.split(",").forEach(t => { const [s, q] = t.split("*"); const x = BY[s]; if (x && !x.q && !x.p && !bag.some(b => b.s === s)) bag.push({ s, f: null, qty: Math.max(1, Math.min(20, +q || 1)) }); });
    saveBag(); const u = new URL(location.href); u.searchParams.delete("seleccion"); history.replaceState(null, "", u.pathname + u.search);
    setTimeout(openBag, 300);
  }
  renderBag();
}
function syncAddButtons() {
  $$("[data-add]").forEach(b => {
    const on = bag.some(x => x.s === b.dataset.add);
    b.classList.toggle("is-in", on); b.textContent = on ? "✓" : "+";
    b.setAttribute("aria-label", `${on ? "Ya está en tu selección" : "Agregar a mi selección"}: ${BY[b.dataset.add]?.n || ""}`);
  });
  if (S.x) refreshAddBtn();
}

/* ---------- ayúdame a elegir ----------
   Un asesor, no un filtro: según dónde va y cuánto mide lo de abajo, arma la combinación
   (cuántos cuadros, cuáles), la muestra a escala en una pared y dice a qué altura colgarla. */
const QZ = {
  para: { t: "¿Es para ti o para regalar?", h: "Unas pocas preguntas y te digo cuál elegir. Si es para tu pared, también cuántos poner y a qué altura colgarlos.",
    o: [["mi", "Para mí", "Ya sabes dónde va: tu casa o tu oficina"], ["regalo", "Para regalar", "Solo sabes para quién es: te ayudo con eso"]] },
  room: { t: "¿Dónde va el cuadro?",
    o: [["sala", "Sala", "Sobre el sofá o el aparador"], ["dormitorio", "Dormitorio", "Sobre la cama o la cómoda"], ["comedor", "Comedor", "Junto a la mesa"], ["entrada", "Entrada o pasillo", "Lo primero que se ve al llegar"], ["oficina", "Oficina o consultorio", "Detrás del escritorio o en la sala de espera"]] },
  oficio: { t: "¿A qué te dedicas?", h: "Así elijo algo que hable de tu trabajo sin ser obvio.",
    o: [["derecho", "Derecho", "Estudio de abogados, notaría"], ["salud", "Salud", "Consultorio, clínica, psicología"], ["arquitectura", "Arquitectura o ingeniería", "Estudio, obra, oficina técnica"], ["finanzas", "Finanzas o ventas", "Contabilidad, banca, comercial"], ["lider", "Dirijo un negocio", "Gerencia o emprendimiento"], ["otro", "Otro", "Algo sobrio que vaya con todo"]] },
  quien: { t: "¿Para quién es el regalo?",
    o: [["pareja", "Mi pareja", "Aniversario, boda, San Valentín"], ["familia", "Una familia o casa nueva", "Mudanza o estreno de hogar"], ["fe", "Alguien de fe", "Mamá, abuela, padrinos"], ["profesional", "Un profesional", "Graduación, consultorio u oficina nueva"], ["lider", "Un jefe o emprendedor", "Ascenso, negocio nuevo"], ["lejos", "Alguien que extraña el Perú", "Vive lejos o se va de viaje"]] },
  style: { t: "¿Qué quieres sentir al verlo?",
    o: [["fe", "Fe", "Jesús, la Virgen, bendiciones"], ["poder", "Fuerza", "Animales y frases en blanco y negro"], ["calma", "Calma", "Abstractos suaves y plantas"], ["lugares", "Perú y naturaleza", "Machu Picchu, el mar, las dunas"], ["cosmos", "Energía", "Geometría sagrada, luna y estrellas"], ["todo", "No sé todavía", "Muéstrame lo que más se pide"]] },
  ancho: { t: "¿Qué hay debajo de esa pared?", h: "Con eso sé cuántos cuadros poner para que no se vea vacío ni recargado. No necesitas medir.",
    o: [["3", "Un sofá o una cama grande", "O una mesa de comedor (más de 1,5 m)"], ["2", "Una cómoda o un aparador", "O una cama de 1½ plaza (1 a 1,5 m)"], ["1", "Algo chico o nada", "Mesa de noche, escritorio, pasillo (menos de 1 m)"], ["?", "Todavía no sé", "Te recomiendo lo que queda bien casi siempre"]] },
};
// Dos caminos: si es para ti sabes dónde va (y de ahí sale cuántos y cuáles); si es regalo solo sabes para quién
const QFLOW = { casa: ["para", "room", "ancho", "style"], oficina: ["para", "room", "oficio", "ancho"], regalo: ["para", "quien"] };
const esS = (...ss) => x => ss.includes(x.s);
const QPOOL = {
  style: { fe: x => x.c === "fe" || x.c === "papa", poder: x => x.c === "poder", calma: x => x.c === "abstracto" || x.c === "botanico", lugares: x => x.c === "lugares", cosmos: x => x.c === "cosmos", todo: () => true },
  oficio: { derecho: x => x.u === "derecho", salud: x => x.u === "salud", arquitectura: x => x.u === "arquitectura", finanzas: x => x.u === "finanzas", lider: x => x.c === "poder",
    otro: x => (x.c === "abstracto" && x.u !== "color") || x.c === "lugares" || (x.c === "poder" && x.u === "simbolos") },
  quien: { pareja: x => esS("nuestra-fecha", "tu-cielo", "tu-ciudad")(x) || x.u === "luna-cielo" || x.u === "linea",
    familia: x => esS("familia-apellido", "bendice-este-hogar", "tu-ciudad", "machu-picchu-niebla")(x) || x.u === "hogar" || x.c === "botanico",
    fe: x => x.c === "fe" || x.c === "papa", profesional: x => x.c === "oficio", lider: x => x.c === "poder", lejos: x => x.c === "lugares" || x.s === "tu-ciudad" },
};
// Para completar una pared de oficina cuando el tema tiene pocos cuadros: símbolos, frases y abstractos sobrios
const QCOMP = x => (x.c === "poder" && (x.u === "simbolos" || x.u === "frases")) || (x.c === "abstracto" && x.u === "minimal");
const QROOM = {
  sala: { pared: "sala", bajo: "el sofá", alto: "Deja 20 a 25 cm entre el respaldo del sofá y el borde de abajo de los cuadros." },
  dormitorio: { pared: "dormitorio", bajo: "la cama", alto: "Deja 25 a 30 cm sobre la cabecera, centrados con la cama (no con la pared)." },
  comedor: { pared: "sala", bajo: "la mesa", alto: "El centro a unos 1,40 m del piso: así se disfrutan sentado a la mesa." },
  entrada: { pared: "sala", bajo: "el pasillo", alto: "El centro a 1,50 m del piso, a la altura de los ojos." },
  oficina: { pared: "oficina", bajo: "el escritorio", alto: "Detrás de tu silla, con el centro a unos 1,50 m del piso: así salen también en tus videollamadas." },
};
const QREGALO = {
  pareja: { t: "Un regalo para tu pareja", pared: "dormitorio", col: PERS, picks: [
    ["tu-cielo", "Las estrellas exactas de la noche que se conocieron o se casaron. Es el que más se regala por aniversario."],
    ["nuestra-fecha", "Sus nombres, la fecha y el lugar: sencillo, elegante y para siempre."],
    ["tu-ciudad", "El mapa de la ciudad donde empezó todo, con la frase que quieras."]] },
  familia: { t: "Un regalo para su casa nueva", pared: "sala", col: PERS, picks: [
    ["familia-apellido", "Su apellido grande y en paz, con el año en que empezaron: se queda para siempre en la entrada."],
    ["bendice-este-hogar", "Una bendición con el apellido de la familia, si son de fe."],
    ["tu-ciudad", "El mapa del barrio de su casa nueva."]] },
  fe: { t: "Un regalo para alguien de fe", pared: "sala", col: colDe("fe"), picks: [
    ["senor-de-los-milagros", "La devoción de octubre, todo el año: no falla con mamás y abuelas."],
    ["sagrado-corazon", "Un clásico de las casas peruanas, en versión limpia y actual."],
    ["ultima-cena", "Si es para su comedor: la mesa de Leonardo, en claroscuro."]] },
  profesional: { t: "Un regalo para su oficina", pared: "oficina", col: colDe("oficio"), picks: [] },
  lider: { t: "Un regalo para un jefe o emprendedor", pared: "oficina", col: colDe("poder"), picks: [
    ["triptico-fuerza-vision-lealtad", "León, águila y lobo: el regalo grande que más se pide para oficinas, los 3 por " + soles(P.triptico) + "."],
    ["leon-fuerza", "Si prefieres uno solo: el que no necesita rugir."],
    ["disciplina-ejecucion-foco", "Las tres palabras para la pared del despacho."]] },
  lejos: { t: "Un regalo para quien extraña el Perú", pared: "sala", col: colDe("lugares"), picks: [
    ["tu-ciudad", "Su ciudad o su barrio, con el texto que quieras: el que más emociona a quien vive lejos."],
    ["machu-picchu-niebla", "Lo nuestro, en blanco y negro: va con cualquier casa."],
    ["condor-de-los-andes", "Vuela alto sobre lo nuestro."]] },
};
let QA = {}, QH = [], QS = null;
const quiz = $("#quiz");
const qPasos = () => QA.para === "regalo" ? (QA.quien === "profesional" ? [...QFLOW.regalo, "oficio"] : QFLOW.regalo) : QA.room === "oficina" ? QFLOW.oficina : QFLOW.casa;
function openQuiz() { QA = {}; QH = []; quizStep("para"); quiz.showModal(); abrirCapa("quiz"); T("ayuda_inicio", { lista: LISTA }); }
function quizStep(k) {
  $("#qRes").hidden = true; $("#qOpts").hidden = false; quiz.classList.remove("is-res");
  const q = QZ[k], i = QH.length;
  $("#qStep").textContent = !QA.para ? "Te ayudo a elegir" : k === "quien" ? "Paso 2" : `Paso ${i + 1} de ${qPasos().length}`;
  $("#qTitle").textContent = q.t;
  $("#qOpts").innerHTML = (q.h ? `<p class="quiz__hint">${q.h}</p>` : "") +
    q.o.map(([v, n, d]) => `<button class="quiz__opt${QA[k] === v ? " is-on" : ""}" data-v="${v}"><strong>${n}</strong><span>${d}</span></button>`).join("") +
    (i ? `<button class="link-btn small quiz__back" data-back>← Volver</button>` : "");
  $("#qOpts").onclick = e => {
    if (e.target.closest("[data-back]")) return quizStep(QH.pop());
    const b = e.target.closest("[data-v]"); if (!b) return;
    QA[k] = b.dataset.v; QH.push(k);
    const sig = qPasos()[QH.length];
    sig ? quizStep(sig) : quizResult();
  };
  setTimeout(() => ($("#qOpts .quiz__opt.is-on") || $("#qOpts .quiz__opt")).focus(), 30);
}
const qRoom = () => QA.room;
const qScore = x => (qRoom() && x.a.includes(qRoom()) ? 4 : 0) + (x.t ? 3 : 0) + (NUEVO_TAG.has(x.s) ? 1 : 0) - (x.c === "papa" ? 2 : 0) - (x.baja ? 3 : 0) + ((x.pts || 7) - 7) / 4 - x.idx / 1000;
const qPool = () => QA.room === "oficina" || QA.quien === "profesional" ? QPOOL.oficio[QA.oficio] : QA.para === "regalo" ? QPOOL.quien[QA.quien] : QPOOL.style[QA.style];
const qTxt = (k, v) => ((QZ[k].o.find(o => o[0] === v) || [])[1] || "").toLowerCase();
// Elige n cuadros que se lean como un conjunto: del mismo subtema si se puede, si no del mismo tema
function armar(pool, n) {
  const ok = x => x.i && !x.q && !x.p && piezas(x) === 1 && (n === 1 || x.o === "vertical");
  const ord = l => l.sort((a, b) => qScore(b) - qScore(a));
  const cand = ord(DATA.filter(x => ok(x) && pool(x)));
  // Si alcanzan, el conjunto sale solo de cuadros pensados para ese ambiente (nada de leones en el comedor)
  const enRoom = cand.filter(x => x.a.includes(qRoom()));
  const base = enRoom.length >= n ? enRoom : cand;
  const grupos = {}; base.forEach(x => (grupos[x.c + "/" + x.u] ||= []).push(x));
  const suma = g => g.slice(0, n).reduce((a, x) => a + qScore(x), 0) + (g.length >= n ? 100 : 0);
  const mejor = Object.values(grupos).sort((a, b) => suma(b) - suma(a))[0] || [];
  const top = mejor[0];
  const alt = [...new Set([...mejor, ...base.filter(x => top && x.c === top.c), ...base, ...cand, ...ord(DATA.filter(x => ok(x) && QCOMP(x)))])];
  return { set: alt.slice(0, n), alt };
}
function quizResult() {
  quiz.classList.add("is-res");
  $("#qOpts").hidden = true;
  const r = $("#qRes"); r.hidden = false;
  T("ayuda_resultado", { para: QA.para, ambiente: qRoom() || "", estilo: QA.style || QA.oficio || QA.quien, ancho: QA.ancho || "" });
  if (QA.para === "regalo") return regaloResult(r);
  const n = QA.ancho === "?" ? (QA.room === "entrada" ? 1 : 3) : +QA.ancho;
  QS = { n, ...armar(qPool(), n) };
  if (!QS.set.length) QS = { n: 1, ...armar(() => true, 1) };
  $("#qStep").textContent = "Mi recomendación";
  $("#qTitle").textContent = ["", "Un cuadro protagonista", "Dos cuadros, lado a lado", "Tres cuadros en fila"][QS.set.length] + " sobre " + QROOM[qRoom()].bajo;
  renderPropuesta();
  T("view_item_list", { item_list_id: "ayuda", items: QS.set.map(x => item(x)) });
}
function renderPropuesta() {
  const r = $("#qRes"), { set, n } = QS, k = set.length, rm = QROOM[qRoom()], w = PAREDES[rm.pared];
  const ancho = k * 45 + (k - 1) * 5, total = k === 1 ? P.pieza : packPrecio(k), suelto = k * P.pieza;
  const porque = {
    "1": "En un espacio chico, un solo lienzo de 45 × 65 cm llena sin recargar.",
    "2": "Sobre una cómoda o un aparador, dos juntos (unos 95 cm) quedan en la proporción justa.",
    "3": "Sobre un sofá o una cama grande, un cuadro solo se ve perdido. Tres en fila suman ≈ 1,45 m: la medida que se ve bien sobre ese mueble.",
    "?": `Como no sabemos la medida, te propongo ${k === 1 ? "uno solo, que va en cualquier pared" : "tres en fila (≈ 1,45 m), lo que mejor queda sobre un sofá, una cama o una mesa"}. Si nos mandas una foto, te confirmamos.`,
  }[QA.ancho];
  const sub = k > 1 && set.every(x => x.u === set[0].u) ? subNombre(set[0]) : "";
  const tips = [porque, rm.alto,
    k > 1 && `Sepáralos 5 a 6 cm entre sí y alinea el centro de la fila con el centro de ${rm.bajo}.`.replace("de el ", "del "),
    sub && `Los ${k} son de «${sub}»: se leen como un solo conjunto. ¿Uno no te convence? Tócale «Cambiar».`].filter(Boolean);
  const nombres = set.map(x => "• " + x.n).join("\n");
  const msg = `Hola, usé «Ayúdame a elegir» en la web. Es para ${{ sala: "la sala", dormitorio: "el dormitorio", comedor: "el comedor", entrada: "la entrada", oficina: "mi oficina" }[QA.room]}` +
    (QA.ancho && QA.ancho !== "?" ? ` y debajo hay ${qTxt("ancho", QA.ancho).replace(/^algo chico o nada$/, "algo chico")}` : "") + `.\nMe recomendó:\n${nombres}\n¿Me ayudan a confirmar? Les mando una foto de mi pared.`;
  const otras = DATA.filter(x => !x.q && x.i && qPool()(x) && !set.includes(x)).sort((a, b) => qScore(b) - qScore(a) - (b.p ? 1 : 0) + (a.p ? 1 : 0)).slice(0, 6);
  const col = colDe(set[0].c);
  r.innerHTML = `<div class="quiz__prop">
      <div class="scene quiz__scene" style="--cx:${w.cx};--cy:${w.cy};--cm:${w.cm};--gap:${w.gap}"><img class="scene__bg" src="/img/ambiente/${w.img}.webp" alt="La combinación a escala en una pared de ${w.nombre.toLowerCase()}"><div class="scene__art">${set.map(x => pf(x, { scene: true })).join("")}</div><span class="scene__measure">${k > 1 ? `${k} × 30 × 37 cm · ≈ ${(ancho / 100).toFixed(2).replace(".", ",")} m` : medida(set[0]).replace(" con marco", "")}</span></div>
      <div class="quiz__side">
        <ol class="qset">${set.map((x, i) => `<li><a class="qset__img" href="${purl(x)}">${pf(x, { thumb: true })}</a><span><a href="${purl(x)}"><b>${esc(x.n)}</b></a><small>${esc(x.f)}</small></span>${QS.alt.length > k ? `<button class="link-btn small" data-swap="${i}">Cambiar</button>` : ""}</li>`).join("")}</ol>
        <p class="quiz__price"><b>${soles(total)}</b>${k > 1 ? ` los ${k}` : ""} en lienzo${total < suelto ? ` <s>${soles(suelto)}</s> · ahorras ${soles(suelto - total)}` : ""}<br><small>Envío gratis · llega ${eta()}</small></p>
        <div class="quiz__actions"><button class="btn btn--light" id="qAddAll">${k > 1 ? `Agregar los ${k}` : "Agregar"} a mi selección</button></div>
      </div>
    </div>
    <h3 class="label quiz__h">Cómo colgarlos</h3>
    <ul class="quiz__tips">${tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
    <p class="small"><a class="u" href="/guias/a-que-altura-colgar-un-cuadro/">A qué altura colgar un cuadro</a> · <a class="u" href="/guias/como-colgar-un-cuadro-sin-taladro/">Cómo colgarlo sin taladro</a></p>
    <div class="quiz__help"><p><b>¿Quieres estar seguro?</b> Mándanos una foto de tu pared por WhatsApp y te decimos qué va mejor.</p><a class="btn btn--line btn--sm" href="${waLink(msg)}" target="_blank" rel="noopener" data-qwa>Enviar foto por WhatsApp</a></div>
    ${otras.length ? `<h3 class="label quiz__h">También van con tu pared</h3><div class="cards">${otras.map(x => card(x, { mini: true, add: true })).join("")}</div>` : ""}
    <div class="quiz__actions">${col ? `<a class="btn btn--line" href="/${col.url}/">Ver todos los ${esc(col.nombre.toLowerCase())}</a>` : ""}<button class="btn btn--line" id="qAgain">Empezar de nuevo</button></div>`;
  r.onclick = e => {
    const sw = e.target.closest("[data-swap]");
    if (sw) {
      const i = +sw.dataset.swap, cur = QS.alt.indexOf(QS.set[i]);
      const libres = QS.alt.filter(x => !QS.set.includes(x));
      const nx = libres.find(x => QS.alt.indexOf(x) > cur) || libres[0];
      if (nx) { QS.set[i] = nx; T("ayuda_cambiar", { item_id: nx.s }); renderPropuesta(); $$("#qRes [data-swap]")[i]?.focus(); }
      return;
    }
    if (e.target.closest("#qAddAll")) {
      QS.set.filter(x => !bag.some(b => b.s === x.s)).forEach(x => addToBag(x.s));
      T("ayuda_agregar", { piezas: QS.set.length });
      quiz.close(); openBag(); return;
    }
    if (e.target.closest("[data-qwa]")) T("contacto_whatsapp", { ubicacion: "ayuda" });
    if (e.target.closest("#qAgain")) { QA = {}; QH = []; quizStep("para"); }
  };
}
function regaloResult(r) {
  const g = QREGALO[QA.quien], pool = qPool();
  const vale = x => x && !x.q && (x.i || x.p);
  let picks = g.picks.map(([s, why]) => [BY[s], why]).filter(([x]) => vale(x));
  const extra = DATA.filter(x => vale(x) && pool(x) && !picks.some(([y]) => y === x)).sort((a, b) => qScore(b) - qScore(a));
  picks = [...picks, ...extra.map(x => [x, x.f])].slice(0, 3);
  const [[x0, why0], ...otros] = picks, w = PAREDES[g.pared];
  $("#qStep").textContent = "Mi recomendación";
  $("#qTitle").textContent = g.t;
  const accion = x => x.p ? `<a class="btn btn--light" href="${purl(x)}">Personalizarlo</a>` : `<button class="btn btn--light" data-add-one="${x.s}">Agregar a mi selección</button>`;
  const tips = [
    x0.p ? "Escribes los nombres, la fecha o la frase y ves cómo queda al instante, antes de pedirlo." : "Va en lienzo, listo para colgar en su pared.",
    "Si no conoces su pared, un solo lienzo de 45 × 65 cm va en cualquier lado.",
    `Llega ${eta()} con envío gratis a todo el Perú. Al pedir, marca «Es para regalo».`];
  const msg = `Hola, quiero regalar un cuadro a ${qTxt("quien", QA.quien)}${QA.oficio ? ` (${qTxt("oficio", QA.oficio)})` : ""}. Estaba viendo «${x0.n}». ¿Qué me recomiendan?`;
  r.innerHTML = `<div class="quiz__prop">
      <div class="scene quiz__scene" style="--cx:${w.cx};--cy:${w.cy};--cm:${w.cm};--gap:${w.gap}"><img class="scene__bg" src="/img/ambiente/${w.img}.webp" alt="${esc(x0.n)} a escala en una pared de ${w.nombre.toLowerCase()}"><div class="scene__art">${pf(x0, { scene: true })}</div><span class="scene__measure">${medida(x0).replace("Lienzo de ", "")}</span></div>
      <div class="quiz__side">
        <p class="label">El que te recomiendo</p>
        <h3 class="quiz__pick"><a href="${purl(x0)}">${esc(x0.n)}</a></h3>
        <p class="quiz__why">${esc(why0)}</p>
        <p class="quiz__price"><b>${precioTxt(x0)}</b> en lienzo${x0.p ? ", personalizado" : ""}<br><small>Envío gratis · llega ${eta()}</small></p>
        <div class="quiz__actions">${accion(x0)}</div>
      </div>
    </div>
    ${otros.length ? `<h3 class="label quiz__h">Otras ideas</h3><ol class="qset">${otros.map(([x, why]) => `<li><a class="qset__img" href="${purl(x)}">${pf(x, { thumb: true })}</a><span><a href="${purl(x)}"><b>${esc(x.n)}</b></a><small>${esc(why)}</small></span><span class="qset__p">${precioTxt(x)}</span></li>`).join("")}</ol>` : ""}
    <h3 class="label quiz__h">Para que sea un buen regalo</h3>
    <ul class="quiz__tips">${tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
    <div class="quiz__help"><p><b>¿No te decides?</b> Cuéntanos a quién se lo regalas y te recomendamos uno.</p><a class="btn btn--line btn--sm" href="${waLink(msg)}" target="_blank" rel="noopener" data-qwa>Pedir consejo por WhatsApp</a></div>
    <div class="quiz__actions">${g.col && g.col.url ? `<a class="btn btn--line" href="/${g.col.url}/">Ver más ideas</a>` : ""}<button class="btn btn--line" id="qAgain">Empezar de nuevo</button></div>`;
  r.onclick = e => {
    const one = e.target.closest("[data-add-one]");
    if (one) { if (!bag.some(b => b.s === one.dataset.addOne)) addToBag(one.dataset.addOne); T("ayuda_agregar", { piezas: piezas(BY[one.dataset.addOne]) }); quiz.close(); openBag(); return; }
    if (e.target.closest("[data-qwa]")) T("contacto_whatsapp", { ubicacion: "ayuda" });
    if (e.target.closest("#qAgain")) { QA = {}; QH = []; quizStep("para"); }
  };
  T("view_item_list", { item_list_id: "ayuda", items: picks.map(([x]) => item(x)) });
}

/* ---------- búsqueda rápida ---------- */
const sdlg = $("#search");
function openSearch() { sdlg.showModal(); abrirCapa("search"); $("#sq").value = ""; renderSearch(""); $("#sq").focus(); }
function renderSearch(q) {
  let list;
  if (q.trim()) list = DATA.filter(x => matches(x, q)).sort((a, b) => relevancia(b, q) - relevancia(a, q) || rank(a) - rank(b));
  else {
    const vistos = store.get("cf_vistos", []).map(s => BY[s]).filter(Boolean);
    list = vistos.length ? vistos : DATA.filter(x => x.t);
  }
  list = list.slice(0, 8);
  // Enter abre el cuadro si su nombre coincide con lo buscado (p. ej. «machu»); si no, el primer tema.
  sdlg.dataset.top = q.trim() && list[0] && relevancia(list[0], q) >= 3 ? "cuadro" : "";
  const head = !q.trim() ? `<p class="search__hint">${store.get("cf_vistos", []).length ? "Vistos recientemente" : "Los más pedidos"}</p>` : "";
  // Temas y subtemas que coinciden (p. ej. «médico» → Profesionales · Salud)
  const temas = [];
  if (q.trim()) {
    [...ET.para, ...ET.regalos, ...ET.temas].forEach(t => { if (matches({ _q: norm(t.n + " " + t.h1 + " " + t.kw) }, q)) temas.push({ url: t.url, t: t.h1, k: DATA.filter(x => (x.pa || []).includes(t.id) || (x.oc || []).includes(t.id) || (x.te || []).includes(t.id)).length }); });
    COLECCIONES.forEach(c => (c.subs || []).forEach(([id, n]) => { if (matches({ _q: norm(n + " " + ((c.subClaves || {})[id] || "")) }, q)) temas.push({ url: `/${c.url}/?sub=${id}#catalogo`, t: `${c.nombre} · ${n}`, k: DATA.filter(x => x.c === c.id && x.u === id).length }); }));
    [...COLECCIONES, ...VIRTUALES, ...AMBS].forEach(c => { if (matches({ _q: norm([c.nombre, c.h1, c.claves].join(" ")) }, q)) temas.push({ url: `/${c.url}/`, t: c.h1Corto || c.h1 || c.nombre, k: 0 }); });
  }
  const cols = temas.filter((c, i) => temas.findIndex(o => o.url.split("?")[0] === c.url.split("?")[0]) === i || c.url.includes("?")).slice(0, 3);
  // Si el nombre de un cuadro coincide (p. ej. «león»), esos cuadros van antes que los temas
  const itemHtml = x => `<a class="s-item" role="listitem" href="${purl(x)}">${pf(x, { thumb: true })}<span><b>${esc(x.n)}</b><small>${esc(colDe(x.c).nombre)} · ${esc(x.f)}</small></span><em>${precioTxt(x)}</em></a>`;
  const primeros = q.trim() ? list.filter(x => relevancia(x, q) >= 3).slice(0, 3) : [];
  list = list.filter(x => !primeros.includes(x));
  $("#sRes").innerHTML = head + primeros.map(itemHtml).join("") + cols.map(c => `<a class="s-item s-item--col" role="listitem" href="${c.url}"><span class="s-ico">→</span><span><b>${esc(c.t)}</b><small>${c.k ? c.k + " cuadros" : "Ver todos"}</small></span><em></em></a>`).join("") +
    (list.length || primeros.length ? list.map(itemHtml).join("")
      : `<div class="s-empty"><p>No tenemos un cuadro de “${esc(q)}” todavía. <span class="muted">Estos son los que más se piden:</span></p></div>` +
        DATA.filter(x => x.t && x.i).slice(0, 4).map(x => `<a class="s-item s-item--sug" role="listitem" href="${purl(x)}">${pf(x, { thumb: true })}<span><b>${esc(x.n)}</b><small>${esc(colDe(x.c).nombre)} · ${esc(x.f)}</small></span><em>${precioTxt(x)}</em></a>`).join("") +
        `<div class="s-empty"><p class="muted small">O mira por tema:</p><div class="pills">${COLECCIONES.map(c => `<a class="pill" href="/${c.url}/">${esc(c.nombre)}</a>`).join("")}</div><p class="small"><a class="u" href="${waLink("Hola, busco un cuadro de: " + q)}" target="_blank" rel="noopener">Pídenos uno a medida por WhatsApp</a></p></div>`);
}

/* ---------- navegación general ---------- */
function bindGeneral() {
  const nav = $("#nav"), tog = $("#navToggle");
  const setNav = o => { nav.classList.toggle("open", o); tog.setAttribute("aria-expanded", String(o)); tog.setAttribute("aria-label", o ? "Cerrar menú" : "Abrir menú"); };
  tog.addEventListener("click", () => setNav(!nav.classList.contains("open")));
  $$(".nav__links a").forEach(a => a.addEventListener("click", () => setNav(false)));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && nav.classList.contains("open")) { setNav(false); tog.focus(); } });
  addEventListener("scroll", () => nav.classList.toggle("is-scrolled", scrollY > 10), { passive: true });

  $$("[data-wa]").forEach(a => { a.href = waLink(a.dataset.wa); a.target = "_blank"; a.rel = "noopener"; });

  document.addEventListener("click", e => {
    const wa = e.target.closest("a[data-wa]");
    if (wa) T("contacto_whatsapp", { ubicacion: wa.classList.contains("wa-float") ? "boton_flotante" : (wa.closest("footer") ? "pie" : "pagina"), ...((window.CFTrack && CFTrack.origen()) || {}) });
    const card = e.target.closest("a.card__open, a.s-item:not(.s-item--col)");
    if (card) { const slug = card.getAttribute("href").split("/")[2], x = BY[slug];
      if (x) T("select_item", { item_list_id: e.target.closest("#qRes") ? "ayuda" : e.target.closest("#sRes") ? "busqueda" : e.target.closest("#recent") ? "vistos" : e.target.closest("#topGrid") ? "mas_pedidos" : e.target.closest(".pd__related, .sec--tight") ? "relacionados" : LISTA, items: [item(x)] }); }
    if (e.target.closest("[data-open-quiz]")) { e.preventDefault(); return openQuiz(); }
    const add = e.target.closest("[data-add]");
    if (add) { e.preventDefault(); e.stopPropagation(); return addToBag(add.dataset.add); }
    const a = e.target.closest('a[href^="/cuadro/"]');
    // Sin ficha emergente se abre la página del cuadro: se corta lo que el catálogo aún descarga para que toda la conexión vaya a la ficha
    if (a && !dlg && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0 && a.target !== "_blank") {
      e.preventDefault(); try { window.stop(); } catch {} location.href = a.href; return;
    }
    if (a && dlg && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
      const slug = a.getAttribute("href").split("/")[2];
      if (BY[slug]) {
        e.preventDefault();
        if (sdlg.open) sdlg.close();
        if (quiz.open) quiz.close();
        openProduct(slug, a.dataset.tab);
      }
    }
  });
  [["search", sdlg], ["quiz", quiz], ["zoom", $("#zoom")]].forEach(([k, d]) => d && d.addEventListener("close", () => cerrarCapa(k)));
  $$("dialog").forEach(d => d.addEventListener("click", e => { if (d !== dlg && (e.target === d || e.target.closest("[data-close]"))) d.close(); }));
  $("#openSearch").addEventListener("click", openSearch);
  $("#nfSearch")?.addEventListener("click", openSearch);
  document.addEventListener("click", e => { if (e.target.closest("[data-open-search]")) { e.preventDefault(); setNav(false); openSearch(); } });
  // «Por ambiente» y «Por tema»: se abren con clic o teclado; Esc o un clic afuera los cierran
  const dds = $$(".nav__dd");
  const cerrarDd = (salvo) => dds.forEach(b => { if (b !== salvo) b.setAttribute("aria-expanded", "false"); });
  dds.forEach(b => b.addEventListener("click", () => { const o = b.getAttribute("aria-expanded") !== "true"; cerrarDd(b); b.setAttribute("aria-expanded", String(o)); if (o) T("menu", { grupo: b.textContent }); }));
  document.addEventListener("click", e => { if (!e.target.closest(".nav__grp")) cerrarDd(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") { const ab = dds.find(b => b.getAttribute("aria-expanded") === "true"); if (ab) { cerrarDd(); ab.focus(); } } });
  $$(".nav__grp").forEach(g => g.addEventListener("focusout", e => { if (!g.contains(e.relatedTarget)) cerrarDd(); }));
  $("#sq").addEventListener("input", e => { renderSearch(e.target.value); const v = e.target.value.trim(); clearTimeout(window.__ts); if (v.length >= 3) window.__ts = setTimeout(() => T("search", { search_term: v, lugar: "buscador", resultados: DATA.filter(x => matches(x, v)).length }), 1200); });
  $("#search form").addEventListener("submit", e => {
    e.preventDefault();
    const first = (sdlg.dataset.top === "cuadro" && $("#sRes a.s-item:not(.s-item--col)")) || $("#sRes a.s-item:not(.s-item--sug)"); if (first) return first.click();
  });
  document.addEventListener("keydown", e => {
    const typing = /input|textarea|select/i.test(document.activeElement.tagName);
    if (e.key === "/" && !typing && !document.querySelector("dialog[open]")) { e.preventDefault(); openSearch(); }
  });
  addEventListener("popstate", e => {
    if ((e.state && e.state.capa) || popPropio) return;
    const m = location.pathname.match(/^\/cuadro\/([a-z0-9-]+)\/?$/);
    if (dlg && m && BY[m[1]]) { S.pushed = false; openProduct(m[1], null, { push: false }); }
    else if (dlg && dlg.open) { S.pushed = false; dlg.close(); }
  });
  // Zoom: tocar acerca (2,4x) hacia ese punto; mover el puntero recorre la imagen
  const z = $("#zoom");
  if (z) {
    const st = $("#zoomStage"), zi = $("#zoomImg");
    const aim = e => { const r = zi.getBoundingClientRect(); zi.style.transformOrigin = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`; };
    st.addEventListener("click", e => {
      const target = e.target === zi ? zi : e.target.closest("#zoomSvg");
      if (!target) return z.close();
      const r = target.getBoundingClientRect(), o = `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`;
      zi.style.transformOrigin = o; if ($("#zoomSvg")) $("#zoomSvg").style.transformOrigin = o;
      z.classList.toggle("is-z");
    });
    st.addEventListener("pointermove", e => { if (z.classList.contains("is-z") && e.pointerType === "mouse") aim(e); });
  }
  // Portada: fotos que rotan cada 6 s (se detiene al pasar el mouse o si se prefiere menos movimiento)
  const slides = $$(".hero__slide"), dots = $$(".hero__dots button");
  if (slides.length > 1) {
    let i = 0, timer = null;
    const go = n => {
      i = (n + slides.length) % slides.length;
      slides.forEach((sl, k) => sl.classList.toggle("is-on", k === i));
      dots.forEach((d, k) => d.setAttribute("aria-selected", String(k === i)));
      if (slides[i].loading === "lazy") slides[i].loading = "eager";
      const d = slides[i].dataset;
      $("#heroCapTxt").textContent = d.pie; $("#heroCap").href = d.url;
      if ($("#heroTit") && d.tit) { $("#heroTit").textContent = d.tit; $("#heroSub").innerHTML = d.sub; $("#heroCta").textContent = d.cta; $("#heroCta").href = d.href; }
    };
    const play = () => { if (!reduced && !timer) timer = setInterval(() => go(i + 1), 6000); };
    const stop = () => { clearInterval(timer); timer = null; };
    dots.forEach((d, k) => d.addEventListener("click", () => { stop(); go(k); }));
    const hero = $(".hero");
    hero.addEventListener("mouseenter", stop); hero.addEventListener("mouseleave", play);
    hero.addEventListener("focusin", stop);
    // Deslizar con el dedo (o arrastrar) para cambiar de foto
    let x0 = null, y0 = 0;
    hero.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { x0 = e.clientX; y0 = e.clientY; } });
    hero.addEventListener("pointerup", e => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0; x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { stop(); go(i + (dx < 0 ? 1 : -1)); }
    });
    hero.addEventListener("pointercancel", () => (x0 = null));
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : play());
    setTimeout(() => slides.forEach(sl => (sl.loading = "eager")), 2500);
    play();
  }
  // Enlaces antiguos tipo #cuadro/slug
  const old = location.hash.match(/^#cuadro\/([a-z0-9-]+)/);
  if (old && BY[old[1]]) location.replace(purl(BY[old[1]]));
}

// Textos largos: se ven en 3 líneas y «Leer más» los abre (el texto completo sigue en la página)
function bindClamp() {
  const marcar = () => $$(".clamp").forEach(p => {
    const corto = p.scrollHeight > p.clientHeight + 2;
    let btn = p.nextElementSibling && p.nextElementSibling.classList.contains("clamp__mas") ? p.nextElementSibling : null;
    if (!corto && !p.classList.contains("is-open")) { if (btn) btn.hidden = true; return; }
    if (!btn) {
      btn = document.createElement("button"); btn.type = "button"; btn.className = "clamp__mas link-btn"; btn.textContent = "Leer más";
      btn.addEventListener("click", () => { const o = p.classList.toggle("is-open"); btn.textContent = o ? "Leer menos" : "Leer más"; });
      p.after(btn);
    }
    btn.hidden = false;
  });
  marcar(); let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(marcar, 200); });
  document.fonts?.ready?.then(marcar);
}

renderBag();
bindGeneral();
bindClamp();
renderRecent();
$("#recentClear")?.addEventListener("click", () => { store.set("cf_vistos", []); renderRecent(); });
bindCatalog();
bindProduct();
bindBag();
progresivo(document, "img[data-full]");
bindPrecarga();
bindProteccion();
reveal();
// Sin internet, la web sigue mostrando lo que ya se vio (sw.js)
if ("serviceWorker" in navigator && isSecureContext) addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
})();
