/* Panel de Cuadros Finos: resumen, pedidos, entregas y ajustes. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const soles = n => "S/ " + Math.round(Number(n) || 0).toLocaleString("es-PE");
const pct = n => (n * 100).toFixed(n && n < .1 ? 1 : 0) + "%";
const CAT = window.CATALOGO || { productos: [], config: {} };
const BY = Object.fromEntries(CAT.productos.map(x => [x.s, x]));
const thumb = s => { const x = BY[s]; if (!x || !x.i) return "/img/favicon.svg";
  const pz = x.o === "triptico" || x.o === "diptico" ? "-1" : "";
  return x.m ? `/media/${s}/t${pz}.webp?v=${encodeURIComponent(x.m)}` : `/img/cuadros/t/${s}${pz}.webp`; };
const ESTADOS = [["nuevo", "Nuevo"], ["confirmado", "Confirmado"], ["pagado", "Pagado"], ["produccion", "En producción"], ["listo", "Listo"], ["enviado", "Enviado"], ["entregado", "Entregado"], ["cancelado", "Cancelado"]];
const EN = Object.fromEntries(ESTADOS);
const est = e => `<span class="est est--${esc(e)}">${esc(EN[e] || e)}</span>`;
const hace = f => {
  const d = (Date.now() - new Date(f.replace(" ", "T") + "Z")) / 1000;
  return d < 60 ? "hace un momento" : d < 3600 ? `hace ${Math.floor(d / 60)} min` : d < 86400 ? `hace ${Math.floor(d / 3600)} h` : d < 172800 ? "ayer" : `hace ${Math.floor(d / 86400)} días`;
};
const fecha = f => f ? new Date(f.length === 10 ? f + "T12:00:00" : f.replace(" ", "T") + "Z").toLocaleDateString("es-PE", { day: "numeric", month: "short" }) : "—";
const hoy = () => new Date().toISOString().slice(0, 10);
let toastT;
// toast("Hecho") o toast("Aprobada", ["Deshacer", fn]): con acción dura más y muestra el botón
const toast = (m, acc) => { const t = $("#toast"); t.textContent = m;
  if (acc) { const b = document.createElement("button"); b.type = "button"; b.textContent = acc[0]; b.onclick = () => { t.classList.remove("on"); acc[1](); }; t.append(b); }
  t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), acc ? 6000 : 2600); };

async function api(ruta, opt = {}) {
  const r = await fetch("/api/admin/" + ruta, { credentials: "same-origin", headers: { "content-type": "application/json" }, ...opt, body: opt.body ? JSON.stringify(opt.body) : undefined });
  const d = await r.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor" }));
  if (r.status === 401 && ruta !== "login") { YO = null; render(); throw new Error("Sesión vencida"); }
  if (!d.ok) throw new Error(d.error || "Error");
  return d;
}

let YO = null, DIAS = 30, FILTRO = "activos", BUSCA = "";
const app = $("#app");

/* ---------- ingreso ---------- */
function vistaIngreso(setup) {
  app.innerHTML = `<div class="login"><form id="f">
    <div class="marca"><img class="simbolo" src="/img/marca/simbolo-blanco.svg" alt="Cuadros Finos"><h1>Panel</h1></div>
    <p class="muted small">${setup ? "Primera vez: crea la cuenta de administrador con la clave de instalación." : "Cuadros Finos · solo para el equipo."}</p>
    ${setup ? `<label class="f"><span>Clave de instalación</span><input name="clave" required autocomplete="off"></label>
    <label class="f"><span>Tu nombre</span><input name="nombre" required></label>` : ""}
    <label class="f"><span>Correo</span><input name="email" type="email" required autocomplete="username"></label>
    <label class="f"><span>Contraseña${setup ? " (mínimo 10 caracteres)" : ""}</span><input name="password" type="password" required minlength="${setup ? 10 : 1}" autocomplete="${setup ? "new-password" : "current-password"}"></label>
    <p class="err" id="err" hidden></p>
    <button class="btn btn--p btn--block">${setup ? "Crear cuenta y entrar" : "Entrar"}</button></form></div>`;
  $("#f").addEventListener("submit", async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    try { await api(setup ? "setup" : "login", { method: "POST", body: d }); await arrancar(); }
    catch (er) { $("#err").hidden = false; $("#err").textContent = er.message; }
  });
}

/* ---------- estructura ---------- */
const ICO = {
  resumen: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  pedidos: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  entregas: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  marketing: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>',
  productos: '<rect x="4" y="3" width="16" height="18" rx="1"/><rect x="8" y="7" width="8" height="10"/>',
  generador: '<path d="m12 3 1.9 5.8L20 10l-5 3.8L16.6 20 12 16.5 7.4 20 9 13.8 4 10l6.1-1.2z"/>',
  ajustes: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  ventas: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>',
  logistica: '<path d="M1 3h15v13H1zM16 8h4l3 3v5h-7z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  desarrollo: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
  mas: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  buscar: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  luna: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  web: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
  ok: '<path d="M20 6 9 17l-5-5"/>',
  reloj: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  caja: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  tablero: '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/>',
  copiar: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
};
const ic = (k, extra = "") => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${ICO[k] || ""}</svg>`;
const SECCIONES = [["dashboard", "Dashboard"], ["marketing", "Marketing"], ["ventas", "Ventas"], ["logistica", "Logística"], ["productos", "Productos"], ["desarrollo", "Desarrollo"]];
const BADGE = { ventas: ["nuevos", "Pedidos nuevos sin responder"], logistica: ["atrasados", "Entregas atrasadas"], marketing: ["porRevisar", "Publicaciones por revisar"] };
// pestañas internas de cada área
const PESTANAS = {
  marketing: [["contenido", "Plan"], ["historias", "Historias"], ["reels", "Reels"], ["carruseles", "Posts"], ["analisis", "Análisis"], ["kit", "Kit"], ["anuncios", "Anuncios"]],
  productos: [["catalogo", "Catálogo"], ["nuevo", "Nuevo cuadro"]],
  desarrollo: [["equipo", "Equipo"], ["cuenta", "Mi cuenta"], ["integraciones", "Integraciones"]],
};
const pestanas = (area, activa) => `<nav class="tabs" aria-label="Secciones de ${area}">${PESTANAS[area].map(([k, n], i) => `<a href="#/${area}${i ? "/" + k : ""}" class="${k === activa ? "on" : ""}" ${k === activa ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</nav>`;
let PULSO = { nuevos: 0, atrasados: 0 };
const tema = () => document.documentElement.dataset.theme;
function aplicarTema(t) { document.documentElement.dataset.theme = t; try { localStorage.setItem("cf_panel_tema", t); } catch {} }
(() => { let t = null; try { t = localStorage.getItem("cf_panel_tema"); } catch {} aplicarTema(t || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")); })();
function shell(activa, contenido) {
  const ini = (YO.nombre || YO.email || "?").trim()[0].toUpperCase();
  app.innerHTML = `<div class="shell"><nav class="side" aria-label="Secciones">
    <div class="marca"><img class="simbolo" src="/img/marca/simbolo-blanco.svg" alt="">Cuadros Finos</div>
    ${SECCIONES.map(([k, n]) => { const b = BADGE[k] ? PULSO[BADGE[k][0]] : 0;
      return `<a href="#/${k}" class="${k === activa ? "on" : ""}" ${k === activa ? 'aria-current="page"' : ""}>${ic(k)}<span class="lbl">${n}</span>${b ? `<span class="badge" title="${BADGE[k][1]}">${b}</span>` : ""}</a>`; }).join("")}
    <div class="yo"><span class="avatar">${esc(ini)}</span><div>${esc(YO.nombre || "")}<br><span class="muted small">${esc(YO.rol === "admin" ? "Administrador" : "Equipo")}</span></div></div>
  </nav><main class="main" id="main">
    <div class="bar"><button class="buscar" id="abrirBusca" type="button">${ic("buscar")}<span style="flex:1;text-align:left;padding:8px 0">Buscar pedido, cliente o teléfono…</span><kbd>Ctrl K</kbd></button>
      <span class="sp"></span>
      <a class="icon-btn" href="/" target="_blank" rel="noopener" title="Ver la tienda">${ic("web")}</a>
      <button class="icon-btn" id="tema" title="Modo ${tema() === "dark" ? "claro" : "oscuro"}">${ic(tema() === "dark" ? "sol" : "luna")}</button></div>
    <div class="cont">${contenido}</div></main></div>`;
  $("#tema").addEventListener("click", () => { aplicarTema(tema() === "dark" ? "light" : "dark"); render(); });
  $("#abrirBusca").addEventListener("click", paleta);
  const tab = $(".tabs a.on"); if (tab) tab.parentElement.scrollLeft = tab.offsetLeft - 16;
  titulo();
}
function titulo() { document.title = `${PULSO.nuevos ? `(${PULSO.nuevos}) ` : ""}Panel · Cuadros Finos`; }
const RANGOS = [[1, "Hoy"], [7, "7 días"], [30, "30 días"], [90, "90 días"], [365, "1 año"]];
const rangoSeg = () => `<div class="seg" id="rango" role="group" aria-label="Periodo">${RANGOS.map(([d, n]) => `<button data-d="${d}" class="${d === DIAS ? "on" : ""}">${n}</button>`).join("")}</div>`;
const bindRango = fn => $$("#rango button").forEach(b => b.addEventListener("click", () => { DIAS = +b.dataset.d; fn(); }));
const esqueleto = (n = 4) => `<div class="kpis">${'<div class="sk" style="height:96px"></div>'.repeat(4)}</div>${'<div class="sk" style="height:180px;margin-bottom:18px"></div>'.repeat(n - 2)}`;
const vacio = (t, i = "caja") => `<div class="vacio">${ic(i)}${t}</div>`;
const espera = f => { const m = (Date.now() - new Date(f.replace(" ", "T") + "Z")) / 60000; const cls = m > 120 ? "mal" : m > 30 ? "reg" : "bien";
  return `<span class="esp ${cls}">${m < 60 ? Math.max(1, Math.round(m)) + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " d"}</span>`; };
const delta = (a, b, inv = false) => { if (!b && !a) return ""; if (!b) return `<span class="delta up">nuevo</span>`;
  const d = (a - b) / b; const cls = Math.abs(d) < .02 ? "eq" : (d > 0) !== inv ? "up" : "down";
  return `<span class="delta ${cls}" title="vs periodo anterior">${d > 0 ? "▲" : d < 0 ? "▼" : "="} ${Math.abs(Math.round(d * 100))}%</span>`; };

/* Búsqueda global (Ctrl+K) */
async function paleta() {
  if ($(".paleta")) return;
  const d = document.createElement("div"); d.className = "paleta";
  d.innerHTML = `<div role="dialog" aria-label="Buscar"><input placeholder="Código CF-…, nombre, celular, distrito o cuadro" autofocus><div class="res"><p class="muted small" style="padding:10px">Escribe para buscar en todos los pedidos.</p></div></div>`;
  document.body.append(d);
  const inp = $("input", d), res = $(".res", d); inp.focus();
  let t, sel = 0, items = [];
  const cerrar = () => d.remove();
  d.addEventListener("click", e => { if (e.target === d) cerrar(); });
  const pintar = () => { res.innerHTML = items.length ? items.map((p, i) => `<button class="${i === sel ? "sel" : ""}" data-cod="${esc(p.codigo)}"><b>${esc(p.codigo)}</b> ${est(p.estado)}<span class="muted" style="flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(p.cliente || "")} ${esc(p.items.map(i => i.n).join(", "))}</span><span>${soles(p.total_final ?? p.total)}</span></button>`).join("") : `<p class="muted small" style="padding:10px">Sin resultados.</p>`;
    $$("[data-cod]", res).forEach(b => b.addEventListener("click", () => { cerrar(); location.hash = "#/pedido/" + b.dataset.cod; })); };
  inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => { if (!inp.value.trim()) return; const r = await api("pedidos?" + new URLSearchParams({ q: inp.value.trim(), limite: 12 })); items = r.pedidos; sel = 0; pintar(); }, 200); });
  inp.addEventListener("keydown", e => {
    if (e.key === "Escape") cerrar();
    if (e.key === "ArrowDown") { sel = Math.min(items.length - 1, sel + 1); pintar(); e.preventDefault(); }
    if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); pintar(); e.preventDefault(); }
    if (e.key === "Enter" && items[sel]) { cerrar(); location.hash = "#/pedido/" + items[sel].codigo; }
  });
}
document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && YO) { e.preventDefault(); paleta(); } });

/* Pulso: aviso de pedidos nuevos cada minuto */
async function pulso(primera = false) {
  if (!YO) return;
  try {
    const r = await api("pulso");
    const nuevo = !primera && r.ultimo && PULSO.ultimo && r.ultimo > PULSO.ultimo;
    PULSO = r; titulo();
    $$(".side a").forEach(a => {
      const k = a.getAttribute("href").slice(2), n = BADGE[k] ? r[BADGE[k][0]] : 0;
      let b = $(".badge", a); if (n) { if (!b) { b = document.createElement("span"); b.className = "badge"; a.querySelector("small")?.remove(); a.append(b); } b.textContent = n; } else b?.remove();
    });
    if (nuevo) { toast("🛍️ ¡Llegó un pedido nuevo!"); if (["", "#/dashboard", "#/ventas"].includes(location.hash)) render(); }
  } catch {}
}
setInterval(() => document.visibilityState === "visible" && pulso(), 60000);

/* ---------- inicio ---------- */
async function vistaResumen() {
  shell("dashboard", esqueleto(5));
  const r = await api("resumen?dias=" + DIAS);
  const k = r.kpi, e = r.entregas, f = r.embudo, pv = r.previo, fp = pv.embudo || {};
  const nombre = s => (BY[s] && BY[s].n) || s;
  const pasos = [["page_view", "Visitas"], ["view_item", "Vieron un cuadro"], ["add_to_cart", "Agregaron a su selección"], ["view_cart", "Abrieron la selección"], ["generate_lead", "Enviaron el pedido"]];
  const max = Math.max(1, ...pasos.map(([n]) => f[n] || 0));
  let peor = -1, peorTasa = 2;
  pasos.forEach(([n], i) => { if (!i) return; const prev = f[pasos[i - 1][0]] || 0, v = f[n] || 0; if (prev >= 5 && v / prev < peorTasa) { peorTasa = v / prev; peor = i; } });
  const smax = Math.max(1, ...r.serie.map(d => d.pedidos));
  // Semáforo de las 6 cifras clave
  const vis = f.page_view || 0, add = f.add_to_cart || 0, lead = f.generate_lead || 0;
  const tAdd = vis ? add / vis : null, tLead = vis ? lead / vis : null, cierre = k.pedidos ? k.pagados / k.pedidos : null;
  const resp = r.respuesta.minutos;
  const luz = (v, verde, amar, inv = false) => v == null ? "g" : (inv ? v <= verde : v >= verde) ? "v" : (inv ? v <= amar : v >= amar) ? "a" : "r";
  const IND = [
    ["Visitas", vis, luz(vis, fp.page_view ? fp.page_view : 1, fp.page_view ? fp.page_view * .8 : 1), vis + "", fp.page_view ? `Antes: ${fp.page_view}` : "Comparación con el periodo anterior", "Si bajan: publica más (kit de campaña) o activa anuncios."],
    ["Agregan un cuadro", tAdd, luz(tAdd, .05, .03), tAdd == null ? "—" : pct(tAdd), "Meta: 5–10 % de las visitas", "Si está bajo: revisa los cuadros con «mucho interés, pocas ventas» en Marketing."],
    ["Envían el pedido", tLead, luz(tLead, .02, .01), tLead == null ? "—" : pct(tLead), "Meta: 2–4 % de las visitas", "Si agregan pero no envían: mira en Clarity dónde se traban."],
    ["Cierre en WhatsApp", cierre, luz(cierre, .4, .25), cierre == null ? "—" : pct(cierre), "Meta: 40–60 % de los pedidos", "Si está bajo: responde más rápido y usa los mensajes rápidos."],
    ["Tiempo de respuesta", resp, luz(resp, 15, 60, true), resp == null ? "—" : resp < 60 ? Math.round(resp) + " min" : (resp / 60).toFixed(1) + " h", "Meta: menos de 15 min", "Responde primero los pedidos «Nuevos» con más espera."],
    ["Ticket promedio", k.pagados ? k.ticket : null, luz(k.pagados ? k.ticket : null, 110, 85), k.pagados ? soles(k.ticket) : "—", "Meta: S/ 110 o más", "Para subirlo: ofrece el tríptico o un segundo cuadro."],
  ];
  const tarea = (p, extra) => `<button class="tarea" data-cod="${esc(p.codigo)}"><b>${esc(p.codigo)}</b><span class="t">${esc(p.cliente || p.items.join(", "))}${p.lugar ? " · " + esc(p.lugar) : ""}</span>${extra}</button>`;
  shell("dashboard", `
    <div class="top"><div><h1>Hola${YO.nombre ? ", " + esc(YO.nombre.split(" ")[0]) : ""} 👋</h1><p>${new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" })}</p></div>${rangoSeg()}</div>
    <div class="hoy">
      <div class="rojo"><h2>${ic("reloj")} Responder ya<span class="n">${r.pendientes.length}</span></h2>${r.pendientes.length ? r.pendientes.map(p => tarea(p, espera(p.creado))).join("") : `<p class="listo-ok">${ic("ok")} No hay pedidos esperando respuesta.</p>`}</div>
      <div class="amb"><h2>${ic("alerta")} Atrasados<span class="n">${r.atrasadosLista.length}</span></h2>${r.atrasadosLista.length ? r.atrasadosLista.map(p => tarea(p, `<span class="esp mal">${fecha(p.fecha_prometida)}</span>`)).join("") : `<p class="listo-ok">${ic("ok")} Todo a tiempo.</p>`}</div>
      <div class="azul"><h2>${ic("entregas")} Listos para enviar<span class="n">${r.listos.length}</span></h2>${r.listos.length ? r.listos.map(p => tarea(p, `<span class="muted small">${esc(p.envio_tipo || "")}</span>`)).join("") : `<p class="listo-ok">${ic("ok")} Nada pendiente de envío.</p>`}</div>
    </div>
    <div class="kpis">
      <div class="kpi"><span>Ventas cobradas</span><b>${soles(k.ventas)}</b>${delta(k.ventas, pv.ventas)}</div>
      <div class="kpi"><span>Pedidos recibidos</span><b>${k.pedidos || 0}</b>${delta(k.pedidos, pv.pedidos)}</div>
      <div class="kpi"><span>Pedidos pagados</span><b>${k.pagados || 0}</b>${delta(k.pagados, pv.pagados)}</div>
      <div class="kpi ${e.atrasados ? "alerta" : ""}"><span>Entregas en curso</span><b>${e.en_curso || 0}</b><span class="small">${e.atrasados ? e.atrasados + " atrasados" : "sin atrasos"}</span></div>
    </div>
    <div class="panel"><h2>Salud del negocio <span class="muted">· verde = bien, amarillo = ojo, rojo = actuar</span></h2>
      <div class="salud">${IND.map(([t, v, l, txt, meta, accion]) => `<div class="ind"><i class="luz ${l}"></i><span>${t}</span><b>${txt}</b><p>${meta}${l === "r" || l === "a" ? `<br><strong style="color:var(--fg2)">${accion}</strong>` : ""}</p></div>`).join("")}</div></div>
    <div class="panel"><h2>¿Dónde se cae la venta?</h2>
      ${f.page_view ? `<div class="embudo">${pasos.map(([n, t], i) => { const v = f[n] || 0, prev = i ? f[pasos[i - 1][0]] || 0 : 0;
        return `<div class="paso ${i === peor ? "peor" : ""}"><span>${t}</span><div class="barra"><i style="width:${Math.max(2, (v / max) * 100)}%"></i></div><em>${v}${i && prev ? `<small>${pct(Math.min(1, v / prev))} pasan</small>` : ""}</em></div>`; }).join("")}</div>
      ${peor > 0 ? `<p class="small" style="margin-top:12px">🔴 La mayor caída está en <b>${pasos[peor][1].toLowerCase()}</b>: solo pasa el ${pct(peorTasa)} del paso anterior.</p>` : ""}`
      : vacio("Aún no hay visitas registradas en este periodo.", "marketing")}
    </div>
    <div class="cols">
      <div class="panel"><h2>Cuadros más pedidos</h2>${r.top.length ? `<table class="tabla"><tr><th>Cuadro</th><th class="n">Pedidos</th><th class="n">Vendidos</th></tr>
        ${r.top.map(t => `<tr><td>${esc(nombre(t.s) || t.n)}</td><td class="n">${t.pedidos}</td><td class="n">${t.vendidos || 0}</td></tr>`).join("")}</table>` : vacio("Sin pedidos todavía.")}</div>
      <div class="panel"><h2>Cuadros más vistos</h2>${r.vistos.length ? `<table class="tabla"><tr><th>Cuadro</th><th class="n">Vistas</th><th class="n">Personas</th></tr>
        ${r.vistos.map(t => `<tr><td>${esc(nombre(t.s))}</td><td class="n">${t.vistas}</td><td class="n">${t.personas}</td></tr>`).join("")}</table>` : vacio("Sin visitas todavía.", "marketing")}</div>
      <div class="panel"><h2>De dónde vienen los pedidos</h2>${r.fuentes.length ? `<table class="tabla"><tr><th>Fuente</th><th class="n">Pedidos</th><th class="n">Pagados</th><th class="n">Ventas</th></tr>
        ${r.fuentes.map(t => `<tr><td>${esc(t.fuente)}</td><td class="n">${t.pedidos}</td><td class="n">${t.pagados}</td><td class="n">${soles(t.ventas)}</td></tr>`).join("")}</table>` : vacio("Sin pedidos todavía.")}</div>
      <div class="panel"><h2>Pedidos por día <span class="muted">· verde = pagados</span></h2>${r.serie.length ? `<div class="serie">${r.serie.map(d => `<div title="${esc(d.dia)}: ${d.pedidos} pedidos, ${d.pagados} pagados" style="height:${(d.pedidos / smax) * 100}%"><i style="height:${d.pedidos ? (d.pagados / d.pedidos) * 100 : 0}%"></i></div>`).join("")}</div>` : vacio("Sin pedidos todavía.")}</div>
    </div>`);
  bindRango(vistaResumen);
  $$(".hoy [data-cod]").forEach(b => b.addEventListener("click", () => location.hash = "#/pedido/" + b.dataset.cod));
}

/* ---------- pedidos ---------- */
const FILTROS = [["activos", "Activos"], ...ESTADOS, ["todos", "Todos"]];
let VISTA = (() => { try { return localStorage.getItem("cf_panel_vista") || "lista"; } catch { return "lista"; } })();
async function vistaPedidos() {
  shell("ventas", `<div class="top"><div><h1>Ventas</h1><p>Toca un pedido para ver el detalle. ${VISTA === "tablero" ? "Arrastra las tarjetas para cambiar el estado." : ""}</p></div>
      <div style="display:flex;gap:8px;align-items:center"><div class="seg" role="group" aria-label="Vista"><button data-v="lista" class="${VISTA === "lista" ? "on" : ""}" title="Lista">${ic("lista")}</button><button data-v="tablero" class="${VISTA === "tablero" ? "on" : ""}" title="Tablero">${ic("tablero")}</button></div>
      <button class="btn btn--p btn--sm" id="nuevo">+ Pedido manual</button></div></div>
    ${VISTA === "lista" ? `<div class="filtros" id="filtros">${FILTROS.map(([k, n]) => `<button class="chip ${k === FILTRO ? "on" : ""}" data-f="${k}">${n}<small data-c="${k}"></small></button>`).join("")}</div>
    <input type="search" id="busca" placeholder="Filtrar por código, cliente, teléfono, distrito o cuadro" value="${esc(BUSCA)}" style="margin-bottom:12px">` : ""}
    <div id="lista" class="${VISTA === "lista" ? "lista" : ""}">${'<div class="sk" style="height:70px;margin-bottom:8px"></div>'.repeat(5)}</div>`);
  $$(".top .seg button").forEach(b => b.addEventListener("click", () => { VISTA = b.dataset.v; try { localStorage.setItem("cf_panel_vista", VISTA); } catch {} vistaPedidos(); }));
  $$("#filtros .chip").forEach(b => b.addEventListener("click", () => { FILTRO = b.dataset.f; vistaPedidos(); }));
  let t; $("#busca")?.addEventListener("input", e => { clearTimeout(t); t = setTimeout(() => { BUSCA = e.target.value; cargarLista(); }, 250); });
  $("#nuevo").addEventListener("click", pedidoManual);
  cargarLista();
}
async function cargarLista() {
  if (VISTA === "tablero") return cargarTablero();
  const q = new URLSearchParams({ estado: FILTRO === "todos" ? "" : FILTRO, q: BUSCA });
  const { pedidos, conteo } = await api("pedidos?" + q);
  if (!$("#lista")) return;
  const act = Object.entries(conteo).filter(([k]) => !["entregado", "cancelado"].includes(k)).reduce((a, [, n]) => a + n, 0);
  $$("#filtros [data-c]").forEach(sm => { const k = sm.dataset.c; const n = k === "activos" ? act : k === "todos" ? Object.values(conteo).reduce((a, b) => a + b, 0) : conteo[k] || 0; sm.textContent = n || ""; });
  $("#lista").innerHTML = pedidos.length ? pedidos.map(filaPedido).join("") : vacio(`No hay pedidos ${FILTRO !== "todos" ? "en este estado" : "todavía"}.`);
  $$("#lista [data-cod]").forEach(b => b.addEventListener("click", () => location.hash = "#/pedido/" + b.dataset.cod));
}
function filaPedido(p) {
  const nombres = p.items.map(i => `${i.qty > 1 ? i.qty + "× " : ""}${i.n}`).join(", ");
  const atrasado = ["pagado", "produccion", "listo"].includes(p.estado) && p.fecha_prometida && p.fecha_prometida < hoy();
  return `<button class="ped" data-cod="${esc(p.codigo)}">
    <span class="thumbs">${p.items.slice(0, 3).map(i => `<img src="${thumb(i.s)}" alt="" loading="lazy">`).join("")}</span>
    <span class="det"><span class="cod">${esc(p.codigo)}</span> ${est(p.estado)} ${atrasado ? '<span class="atraso">ATRASADO</span>' : ""} ${p.estado === "nuevo" ? espera(p.creado) : ""}
      <p>${esc(p.cliente ? p.cliente + " · " : "")}${esc(nombres)}</p>
      <small>${hace(p.creado)} · ${esc(p.lugar || "sin distrito")} · ${esc(p.fuente || "directo")}${p.pago ? " · " + esc(p.pago) : ""}</small></span>
    <span class="tot">${soles(p.total_final ?? p.total)}</span><span class="muted">›</span></button>`;
}
const COLS_TABLERO = ["nuevo", "confirmado", "pagado", "produccion", "listo", "enviado", "entregado"];
async function cargarTablero() {
  const { pedidos } = await api("pedidos?" + new URLSearchParams({ estado: "", limite: 200 }));
  if (!$("#lista")) return;
  const recientes = p => p.estado !== "entregado" || (Date.now() - new Date(p.actualizado.replace(" ", "T") + "Z")) < 14 * 864e5;
  $("#lista").innerHTML = `<div class="kanban">${COLS_TABLERO.map(c => { const l = pedidos.filter(p => p.estado === c && recientes(p));
    return `<div class="kcol" data-col="${c}"><h3>${EN[c]}<span>${l.length}</span></h3>${l.map(p => `<div class="kcard" draggable="true" data-cod="${esc(p.codigo)}" tabindex="0">
      <b>${esc(p.codigo)}</b> ${p.estado === "nuevo" ? espera(p.creado) : ""}<span class="t">${esc(p.cliente || p.items.map(i => i.n).join(", "))}</span>
      <span class="m"><span>${esc(p.lugar || "—")}</span><span>${soles(p.total_final ?? p.total)}</span></span></div>`).join("")}</div>`; }).join("")}</div>`;
  let arr = null;
  $$(".kcard").forEach(c => {
    c.addEventListener("click", () => location.hash = "#/pedido/" + c.dataset.cod);
    c.addEventListener("keydown", e => { if (e.key === "Enter") location.hash = "#/pedido/" + c.dataset.cod; });
    c.addEventListener("dragstart", e => { arr = c.dataset.cod; c.classList.add("arrastrando"); e.dataTransfer.effectAllowed = "move"; });
    c.addEventListener("dragend", () => c.classList.remove("arrastrando"));
  });
  $$(".kcol").forEach(col => {
    col.addEventListener("dragover", e => { e.preventDefault(); col.classList.add("sobre"); });
    col.addEventListener("dragleave", () => col.classList.remove("sobre"));
    col.addEventListener("drop", async e => {
      e.preventDefault(); col.classList.remove("sobre");
      if (!arr) return; const cod = arr; arr = null;
      try { await api("pedidos/" + cod, { method: "PATCH", body: { estado: col.dataset.col } }); toast(`${cod} → ${EN[col.dataset.col]}`); cargarTablero(); pulso(); } catch (er) { toast(er.message); }
    });
  });
}

/* ---------- detalle de un pedido ---------- */
const PLANTILLAS = [
  ["Confirmar pedido", p => `Hola${p.cliente ? " " + p.cliente.split(" ")[0] : ""} 👋 Recibimos tu pedido ${p.codigo} en Cuadros Finos. ¡Gracias! Te confirmo el total de ${soles(p.total_final ?? p.total)}${p.lugar ? " con entrega en " + p.lugar : ""}. ¿Te paso los datos para el pago?`],
  ["Pago recibido", p => `¡Pago recibido! 🙌 Tu pedido ${p.codigo} ya entra a producción. Lo tendrás listo${p.fecha_prometida ? " para el " + fecha(p.fecha_prometida) : " en 4 a 6 días hábiles"}.`],
  ["Vista previa", p => `Te comparto la vista previa de tu cuadro personalizado (${p.codigo}). ¿Lo aprobamos para imprimir?`],
  ["En camino", p => `Tu pedido ${p.codigo} va en camino 🚚${p.agencia ? " por " + p.agencia : ""}${p.guia ? ". Número de guía: " + p.guia : ""}. ¡Avísame cuando llegue!`],
  ["Gracias", p => `¡Gracias por tu compra! 🖤 Si te gustó, nos ayudas mucho con una foto de tu cuadro colgado. Etiquétanos y te damos un descuento en el próximo.`],
];
async function vistaPedido(codigo) {
  if (!$("#main")) await vistaPedidos();
  const { pedido: p, historial } = await api("pedidos/" + codigo);
  const tel = (p.telefono || "").replace(/\D/g, ""), telWa = tel.length === 9 ? "51" + tel : tel;
  const SIG = { nuevo: "confirmado", confirmado: "pagado", pagado: "produccion", produccion: "listo", listo: "enviado", enviado: "entregado" };
  const VERBO = { confirmado: "Confirmar pedido", pagado: "Marcar como pagado", produccion: "Pasar a producción", listo: "Marcar como listo", enviado: "Marcar como enviado", entregado: "Marcar como entregado" };
  const orden = COLS_TABLERO.indexOf(p.estado);
  const resumenTxt = `Pedido ${p.codigo}\n${p.items.map(i => `• ${i.qty} × ${i.n} — ${soles(i.precio * i.qty)}${(i.f || []).map(([a, b]) => `\n   ${a}: ${b}`).join("")}`).join("\n")}\nTotal: ${soles(p.total_final ?? p.total)}${p.cliente ? "\nCliente: " + p.cliente : ""}${p.telefono ? " · " + p.telefono : ""}${p.direccion ? "\nDirección: " + p.direccion : ""}${p.lugar ? "\n" + p.lugar : ""}`;
  const d = document.createElement("div"); d.className = "drawer";
  d.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Pedido ${esc(p.codigo)}">
    <div class="dhead"><div class="fila"><div><h1>${esc(p.codigo)} ${est(p.estado)}</h1><p class="muted small">${hace(p.creado)} · vía ${esc(p.via || "web")} · ${esc(p.fuente || "directo")}${p.campana ? " / " + esc(p.campana) : ""}${p.region ? " · " + esc(p.region) : ""}</p></div>
      <button class="cerrar" aria-label="Cerrar">×</button></div>
      <div class="progreso ${p.estado === "cancelado" ? "cancel" : ""}" aria-hidden="true">${COLS_TABLERO.map((c, i) => `<i class="${i <= orden ? "on" : ""}" title="${EN[c]}"></i>`).join("")}</div>
      <div class="acciones">${SIG[p.estado] ? `<button class="btn btn--p" data-e="${SIG[p.estado]}">${ic("ok")} ${VERBO[SIG[p.estado]]}</button>` : ""}
        ${tel ? `<a class="btn btn--wa" target="_blank" rel="noopener" href="https://wa.me/${telWa}">WhatsApp</a>` : ""}
        <button class="btn" id="copiarRes" title="Copiar resumen del pedido">${ic("copiar")} Copiar</button>
        <details class="mas-estados"><summary class="btn">Cambiar estado ▾</summary><div class="menu" id="pasos">${ESTADOS.map(([k, n]) => `<button data-e="${k}" class="${k === p.estado ? "on" : ""}">${k === p.estado ? "✓ " : ""}${n}</button>`).join("")}</div></details></div>
    </div><div class="dbody">
    <div class="sec"><h3>Cuadros · ${soles(p.total)}</h3>
      ${p.items.map(i => `<div class="item"><img src="${thumb(i.s)}" alt=""><div>${esc(i.n || i.s)}${i.qty > 1 ? ` <b>× ${i.qty}</b>` : ""}
        ${(i.f || []).map(([a, b]) => `<small>${esc(a)}: <b>${esc(b)}</b></small>`).join("")}
        ${BY[i.s] ? `<small><a href="/cuadro/${esc(i.s)}/" target="_blank" rel="noopener">Ver en la web ↗</a></small>` : ""}</div><span>${soles(i.precio * i.qty)}</span></div>`).join("")}
      ${p.regalo ? `<p class="small" style="margin-top:8px">🎁 Es para regalo</p>` : ""}</div>
    <form id="fp">
      <div class="sec"><h3>Cliente</h3><div class="grid2">
        <label class="f"><span>Nombre</span><input name="cliente" value="${esc(p.cliente)}"></label>
        <label class="f"><span>Celular / WhatsApp</span><input name="telefono" inputmode="tel" value="${esc(p.telefono)}" placeholder="9XXXXXXXX"></label>
        <label class="f"><span>Distrito / ciudad</span><input name="lugar" value="${esc(p.lugar)}"></label>
        <label class="f"><span>Pago</span><select name="pago">${["", "Yape", "Plin", "Transferencia", "Tarjeta", "Efectivo"].map(o => `<option ${o === (p.pago || "") ? "selected" : ""}>${o}</option>`).join("")}</select></label>
      </div><label class="f" style="margin-top:10px"><span>Dirección de entrega</span><input name="direccion" value="${esc(p.direccion)}"></label></div>
      <div class="sec"><h3>Cobro y entrega</h3><div class="grid2">
        <label class="f"><span>Total cobrado (S/)</span><input name="total_final" type="number" step="1" min="0" value="${p.total_final ?? ""}" placeholder="${p.total}"></label>
        <label class="f"><span>Costo de envío (S/)</span><input name="costo_envio" type="number" step="1" min="0" value="${p.costo_envio ?? ""}"></label>
        <label class="f"><span>Tipo de envío</span><select name="envio_tipo">${[["", "—"], ["lima", "Lima (delivery)"], ["provincia", "Provincia (agencia)"], ["recojo", "Recojo"]].map(([v, n]) => `<option value="${v}" ${v === (p.envio_tipo || "") ? "selected" : ""}>${n}</option>`).join("")}</select></label>
        <label class="f"><span>Agencia / courier</span><input name="agencia" value="${esc(p.agencia)}" placeholder="Shalom, Olva, Marvisur…"></label>
        <label class="f"><span>N.º de guía</span><input name="guia" value="${esc(p.guia)}"></label>
        <label class="f"><span>Fecha prometida</span><input name="fecha_prometida" type="date" value="${esc(p.fecha_prometida)}"></label>
        <label class="f"><span>Fecha de envío</span><input name="fecha_envio" type="date" value="${esc(p.fecha_envio)}"></label>
        <label class="f"><span>Fecha de entrega</span><input name="fecha_entrega" type="date" value="${esc(p.fecha_entrega)}"></label>
      </div></div>
      <div class="sec"><h3>Notas internas</h3><textarea name="notas" placeholder="Ej.: quiere el colgador horizontal, pagó la mitad…">${esc(p.notas)}</textarea></div>
      <div class="guardar"><button class="btn btn--p">Guardar cambios</button><span class="muted small" style="align-self:center">Los cambios quedan en el historial.</span></div>
    </form>
    ${tel ? `<div class="sec"><h3>Mensajes rápidos por WhatsApp</h3><div class="wa-plantillas">${PLANTILLAS.map(([n, f], i) => `<a class="btn btn--sm" target="_blank" rel="noopener" href="https://wa.me/${telWa}?text=${encodeURIComponent(f(p))}">${n}</a>`).join("")}</div></div>`
      : `<p class="muted small sec">Escribe el celular del cliente para enviarle mensajes rápidos (confirmación, pago, en camino…).</p>`}
    <div class="sec"><h3>Historial</h3><div class="hist">${historial.map(h => `<div><time>${esc(h.fecha)} UTC · ${esc(h.usuario || "")}</time>${esc(h.accion)}</div>`).join("")}</div></div>
  </div></section>`;
  document.body.append(d);
  const cerrar = () => { d.remove(); if (location.hash.startsWith("#/pedido/")) history.back(); };
  d.addEventListener("click", e => { if (e.target === d || e.target.closest(".cerrar")) cerrar(); });
  document.addEventListener("keydown", function k(e) { if (e.key === "Escape") { document.removeEventListener("keydown", k); cerrar(); } });
  $("#copiarRes", d).addEventListener("click", async () => { try { await navigator.clipboard.writeText(resumenTxt); toast("Resumen copiado"); } catch { toast("No se pudo copiar"); } });
  $$(".acciones [data-e]", d).forEach(b => b.addEventListener("click", async () => {
    await api("pedidos/" + p.codigo, { method: "PATCH", body: { estado: b.dataset.e } });
    toast(`${p.codigo}: ${EN[b.dataset.e]}`); d.remove(); vistaPedido(p.codigo); if ($("#lista")) cargarLista(); pulso();
  }));
  $("#fp", d).addEventListener("submit", async e => {
    e.preventDefault();
    try { await api("pedidos/" + p.codigo, { method: "PATCH", body: Object.fromEntries(new FormData(e.target)) }); toast("Guardado"); d.remove(); vistaPedido(p.codigo); if ($("#lista")) cargarLista(); }
    catch (er) { toast(er.message); }
  });
}
function pedidoManual() {
  const d = document.createElement("div"); d.className = "drawer";
  const opts = CAT.productos.filter(x => !x.q).map(x => `<option value="${esc(x.s)}">${esc(x.n)}</option>`).join("");
  d.innerHTML = `<section role="dialog" aria-modal="true" aria-label="Pedido manual"><header><h1>Pedido manual</h1><button class="cerrar" aria-label="Cerrar">×</button></header>
    <p class="muted small">Para ventas que llegaron por Instagram, en persona o por recomendación.</p>
    <form id="fm" style="display:grid;gap:12px;margin-top:16px">
      <div id="its"></div><button type="button" class="btn btn--sm" id="mas">+ Otro cuadro</button>
      <div class="grid2"><label class="f"><span>Cliente</span><input name="cliente"></label><label class="f"><span>Celular</span><input name="telefono"></label>
        <label class="f"><span>Distrito / ciudad</span><input name="lugar"></label>
        <label class="f"><span>¿De dónde llegó?</span><select name="fuente">${["instagram", "facebook", "tiktok", "recomendacion", "tienda", "otro"].map(o => `<option>${o}</option>`).join("")}</select></label></div>
      <label class="f"><span>Notas</span><textarea name="notas"></textarea></label>
      <button class="btn btn--p">Crear pedido</button></form></section>`;
  document.body.append(d);
  const fila = () => { const r = document.createElement("div"); r.className = "grid2"; r.style.marginBottom = "8px";
    r.innerHTML = `<label class="f"><span>Cuadro</span><select name="s">${opts}</select></label><div class="grid2"><label class="f"><span>Cant.</span><input name="qty" type="number" min="1" value="1"></label><label class="f"><span>Precio S/</span><input name="precio" type="number" min="0" value="${CAT.config.precio ? CAT.config.precio.pieza : 84}"></label></div>`;
    $("#its", d).append(r); };
  fila(); $("#mas", d).addEventListener("click", fila);
  d.addEventListener("click", e => { if (e.target === d || e.target.closest(".cerrar")) d.remove(); });
  $("#fm", d).addEventListener("submit", async e => {
    e.preventDefault();
    const items = $$("#its > div", d).map(r => { const s = $("[name=s]", r).value; return { s, n: BY[s] ? BY[s].n : s, qty: +$("[name=qty]", r).value, precio: +$("[name=precio]", r).value }; });
    const f = Object.fromEntries(new FormData(e.target));
    try { const r = await api("pedidos", { method: "POST", body: { ...f, items } }); d.remove(); toast("Pedido " + r.codigo + " creado"); location.hash = "#/pedido/" + r.codigo; }
    catch (er) { toast(er.message); }
  });
}

/* ---------- entregas ---------- */
async function vistaEntregas() {
  shell("logistica", `<p class="cargando">Cargando…</p>`);
  const { pedidos } = await api("pedidos?estado=entregas&limite=200");
  const atr = p => p.fecha_prometida && p.fecha_prometida < hoy() && p.estado !== "enviado";
  const grupos = [["Atrasados", pedidos.filter(atr)], ["Por producir", pedidos.filter(p => ["pagado", "produccion"].includes(p.estado) && !atr(p))],
    ["Listos para enviar", pedidos.filter(p => p.estado === "listo" && !atr(p))], ["En camino", pedidos.filter(p => p.estado === "enviado")]];
  const sig = { pagado: "produccion", produccion: "listo", listo: "enviado", enviado: "entregado" };
  shell("logistica", `<div class="top"><h1>Logística</h1><p class="muted small">Ordenado por fecha prometida</p></div>
    <div class="col-ent">${grupos.map(([t, l]) => `<div><h3>${t}<span>${l.length}</span></h3>${l.map(p => `
      <div class="ent"><button data-cod="${esc(p.codigo)}" style="text-align:left;width:100%"><b>${esc(p.codigo)}</b> ${est(p.estado)}<br>
        ${esc(p.cliente || "Sin nombre")} · ${esc(p.lugar || "—")}<br>
        <span class="muted small">${p.items.map(i => esc(i.n)).join(", ")}</span><br>
        <span class="${atr(p) ? "atraso" : "muted small"}">Prometido: ${fecha(p.fecha_prometida)}</span>${p.guia ? `<br><span class="muted small">${esc(p.agencia || "")} · guía ${esc(p.guia)}</span>` : ""}</button>
        <button class="btn btn--sm" data-sig="${esc(p.codigo)}" data-e="${sig[p.estado]}" style="margin-top:8px">→ ${EN[sig[p.estado]]}</button></div>`).join("") || `<p class="muted small">Nada por aquí.</p>`}</div>`).join("")}</div>`);
  $$("[data-cod]").forEach(b => b.addEventListener("click", () => location.hash = "#/pedido/" + b.dataset.cod));
  $$("[data-sig]").forEach(b => b.addEventListener("click", async () => {
    await api("pedidos/" + b.dataset.sig, { method: "PATCH", body: { estado: b.dataset.e } }); toast(`${b.dataset.sig}: ${EN[b.dataset.e]}`); vistaEntregas();
  }));
}

/* ---------- kit de campaña ---------- */
const SITIO = location.origin;
const PRECIO = x => x.q ? null : (x.o === "triptico" ? CAT.config.precio.triptico : x.o === "diptico" ? CAT.config.precio.diptico : CAT.config.precio.pieza) + (x.p ? CAT.config.precio.personalizar : 0);
function destinos() {
  const o = [["/", "Inicio (toda la tienda)", null]];
  (CAT.virtuales || []).forEach(v => o.push([`/${v.url}/`, `Colección · ${v.nombre}`, null, v.id]));
  CAT.colecciones.forEach(c => o.push([`/${c.url}/`, `Colección · ${c.nombre}`, null, c.id]));
  (CAT.ambientes || []).forEach(a => o.push([`/${a.url}/`, `Ambiente · ${a.nombre}`, null, "amb:" + a.id]));
  CAT.productos.filter(x => x.i).sort((a, b) => a.n.localeCompare(b.n, "es")).forEach(x => o.push([`/cuadro/${x.s}/`, `Cuadro · ${x.n}`, x.s]));
  return o;
}
const slugify = t => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function productosDe(dest) {
  if (dest[2]) return [BY[dest[2]]];
  const id = dest[3]; const P = CAT.productos.filter(x => x.i && !x.q);
  const rank = x => (x.t ? 0 : 10) + (x.nw ? 0 : 3);
  let l = !id ? P.filter(x => x.t) : id === "top" ? P.filter(x => x.t) : id === "nuevos" ? P.filter(x => x.nw) : id === "personalizados" ? P.filter(x => x.p)
    : id.startsWith("amb:") ? P.filter(x => x.a.includes(id.slice(4))) : P.filter(x => x.c === id);
  return l.sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}
function textos(dest, link) {
  const ps = productosDe(dest), x = ps[0];
  const hash = x ? "#" + slugify((CAT.colecciones.find(c => c.id === x.c) || {}).nombre || "cuadros").replace(/-/g, "") : "";
  if (dest[2]) {
    const pr = PRECIO(x), amb = x.a[0] || "sala";
    return [
      ["Publicación de Instagram / Facebook", `${x.n} 🖤\n${x.f}\n\nCuadro de ${x.o === "triptico" ? "3 lienzos de 45 × 65 cm" : x.o === "diptico" ? "2 lienzos de 45 × 65 cm" : "lienzo desde 45 × 65 cm"} con bastidor de madera, listo para colgar. Hecho a pedido en Lima, con envío a todo el Perú.\n${pr ? "💰 S/ " + pr + "\n" : ""}📲 Míralo en tu pared y pídelo por WhatsApp: ${link}\n\n#cuadrosdecorativos #decoracionperu #cuadrosconmarco #lima ${hash}`],
      ["Anuncio (Meta) · texto principal", `${x.f} ${x.n} en lienzo${pr ? ", a S/ " + pr : ""}. Míralo en tu pared antes de pedirlo y recíbelo en 4 a 6 días. Hecho en Lima, envío a todo el Perú.`],
      ["Anuncio · título", `${x.n}${pr ? " · S/ " + pr : ""}`],
      ["Estado de WhatsApp", `Nuevo en Cuadros Finos: ${x.n} 🖤${pr ? " S/ " + pr : ""}. ¿Lo imaginas en tu ${amb}? Míralo aquí 👉 ${link}`],
      ["Respuesta para comentarios / DM", `¡Hola! 🙌 El ${x.n} cuesta ${pr ? "S/ " + pr : "a cotizar"} en lienzo, listo para colgar. Aquí puedes verlo en tu pared y pedirlo: ${link}`],
    ];
  }
  const nom = dest[1].replace(/^(Colección|Ambiente) · /, "");
  return [
    ["Publicación de Instagram / Facebook", `${nom === "Inicio (toda la tienda)" ? "Cuadros que dicen quién vive aquí 🖤" : "Cuadros · " + nom + " 🖤"}\n${ps.map(p => "· " + p.n).join("\n")}\n\nEn lienzo desde S/ ${CAT.config.precio.pieza}, tríptico S/ ${CAT.config.precio.triptico}. Hechos a pedido en Lima, envío a todo el Perú.\n📲 Elige el tuyo y míralo en tu pared: ${link}\n\n#cuadrosdecorativos #decoracionperu #cuadrosconmarco #lima`],
    ["Anuncio (Meta) · texto principal", `${nom === "Inicio (toda la tienda)" ? "Más de 80 cuadros" : "Cuadros " + nom.toLowerCase()} en lienzo desde S/ ${CAT.config.precio.pieza}. Míralos en tu pared antes de pedir. Hechos en Lima, envío a todo el Perú.`],
    ["Estado de WhatsApp", `¿Buscas un cuadro para tu casa u oficina? 🖤 Mira la colección ${nom.toLowerCase()} 👉 ${link}`],
  ];
}
const cargarImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
function envolver(g, t, maxW) { const w = t.split(" "), l = []; let c = ""; for (const p of w) { const z = c ? c + " " + p : p; if (g.measureText(z).width > maxW && c) { l.push(c); c = p; } else c = z; } l.push(c); return l; }
async function imagenSocial(dest, formato) {
  const W = 1080, H = formato === "historia" ? 1920 : 1350;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  await document.fonts.load("400 60px Archivo"); await document.fonts.load("500 30px Inter");
  g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(W / 2, H * .38, 50, W / 2, H * .38, W * .9); rg.addColorStop(0, "#2b2823"); rg.addColorStop(1, "#0b0b0b"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const ps = productosDe(dest);
  const piezas = dest[2] && (ps[0].o === "triptico" || ps[0].o === "diptico") ? Array.from({ length: ps[0].o === "triptico" ? 3 : 2 }, (_, i) => `/img/cuadros/${ps[0].s}-${i + 1}.webp`)
    : ps.map(x => `/img/cuadros/${x.s}${x.o === "triptico" || x.o === "diptico" ? "-1" : ""}.webp`);
  const imgs = await Promise.all(piezas.map(cargarImg));
  const n = imgs.length, gap = 30, horiz = n === 1 && dest[2] && ["horizontal", "panoramico"].includes(ps[0].o);
  const ratio = horiz ? 65 / 45 : 45 / 65;
  let fh = n === 1 ? (horiz ? 560 : (formato === "historia" ? 960 : 720)) : (formato === "historia" ? 560 : 440);
  const maxW = W - 150; if (n * fh * ratio + (n - 1) * gap > maxW) fh = (maxW - (n - 1) * gap) / (n * ratio);
  const fw = Math.round(fh * ratio); fh = Math.round(fh);
  const total = n * fw + (n - 1) * gap, x0 = (W - total) / 2, y0 = formato === "historia" ? (n === 1 ? 300 : 520) : (n === 1 ? 170 : 300);
  imgs.forEach((im, i) => {
    const x = x0 + i * (fw + gap);
    g.save(); g.shadowColor = "rgba(0,0,0,.7)"; g.shadowBlur = 50; g.shadowOffsetY = 26; g.fillStyle = "#0e0e0e"; g.fillRect(x, y0, fw, fh); g.restore();
    const mx = 0, my = 0, iw = fw - 2 * mx, ih = fh - 2 * my;
    const cw = im.naturalWidth * .97, ch = im.naturalHeight;   // recorta el borde claro de algunos paneles
    const s = Math.max(iw / cw, ih / ch), sw = iw / s, sh = ih / s;
    g.drawImage(im, (im.naturalWidth - sw) / 2, (ch - sh) / 2, sw, sh, x + mx, y0 + my, iw, ih);
  });
  let y = y0 + fh + (formato === "historia" ? 130 : 100);
  g.textAlign = "center"; g.fillStyle = "#f3f1ec";
  const titulo = dest[2] ? ps[0].n : dest[1].replace(/^(Colección|Ambiente) · /, "").replace("Inicio (toda la tienda)", "Cuadros Finos");
  g.font = "400 58px Archivo"; g.letterSpacing = "6px";
  envolver(g, titulo.toUpperCase(), W - 140).slice(0, 2).forEach(l => { g.fillText(l, W / 2, y); y += 70; });
  g.letterSpacing = "0px"; g.font = "400 32px Inter"; g.fillStyle = "#b9b5ad";
  const sub = dest[2] ? ps[0].f : `En lienzo desde S/ ${CAT.config.precio.pieza} · hechos en Lima`;
  envolver(g, sub, W - 200).slice(0, 2).forEach(l => { g.fillText(l, W / 2, y + 10); y += 44; });
  const pr = dest[2] ? PRECIO(ps[0]) : null;
  if (pr) { g.font = "500 64px Inter"; g.fillStyle = "#f3f1ec"; g.fillText("S/ " + pr, W / 2, y + 90); y += 90; }
  g.font = "500 26px Inter"; g.fillStyle = "#25d366"; g.fillText("Pídelo por WhatsApp · envío a todo el Perú", W / 2, H - (formato === "historia" ? 210 : 90));
  g.font = "500 24px Inter"; g.fillStyle = "#85817a"; g.letterSpacing = "8px"; g.fillText("CUADROS FINOS", W / 2, formato === "historia" ? 200 : 100); g.letterSpacing = "0px";
  return new Promise(ok => c.toBlob(ok, "image/jpeg", .92));
}
function kitHTML() {
  const ds = destinos();
  return `<div class="panel" id="kit"><h2>Kit de campaña</h2>
    
    <div class="grid2" style="grid-template-columns:2fr 1fr 1fr 1fr">
      <label class="f"><span>¿Qué promocionas?</span><select id="kDest">${ds.map((d, i) => `<option value="${i}">${esc(d[1])}</option>`).join("")}</select></label>
      <label class="f"><span>¿Dónde?</span><select id="kSrc">${["instagram", "facebook", "tiktok", "whatsapp", "google", "pinterest", "email", "otro"].map(o => `<option>${o}</option>`).join("")}</select></label>
      <label class="f"><span>Formato</span><select id="kMed">${["post", "historia", "reel", "anuncio", "bio", "estado", "grupo", "volante"].map(o => `<option>${o}</option>`).join("")}</select></label>
      <label class="f"><span>Nombre de campaña</span><input id="kCamp" value="${new Date().toLocaleDateString("es-PE", { month: "long" }).toLowerCase()}-${new Date().getFullYear()}"></label>
    </div>
    <div class="kit-out" id="kOut"></div></div>`;
}
function bindKit() {
  const ds = destinos();
  const upd = () => {
    const d = ds[+$("#kDest").value];
    const camp = slugify($("#kCamp").value) || "campana";
    const link = `${SITIO}${d[0]}?utm_source=${$("#kSrc").value}&utm_medium=${$("#kMed").value}&utm_campaign=${camp}`;
    let qrSvg = "";
    try { const q = qrcode(0, "M"); q.addData(link); q.make(); qrSvg = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch {}
    const tx = textos(d, link);
    $("#kOut").innerHTML = `<div class="kit-link"><input readonly value="${esc(link)}" id="kLink"><button class="btn btn--sm btn--p" data-copy="${esc(link)}">Copiar enlace</button></div>
      <div class="kit-grid"><div class="kit-qr">${qrSvg}<button class="btn btn--sm" id="kQr">Descargar QR</button></div>
        <div class="kit-txt">${tx.map(([t, v]) => `<div><h3>${esc(t)}</h3><textarea readonly rows="${Math.min(9, v.split("\n").length + 1)}">${esc(v)}</textarea><button class="btn btn--sm" data-copy="${esc(v)}">Copiar</button></div>`).join("")}</div></div>
      <div class="kit-img"><button class="btn btn--sm" data-img="post">Descargar imagen para post (4:5)</button><button class="btn btn--sm" data-img="historia">Descargar imagen para historia (9:16)</button></div>`;
    $$("#kOut [data-copy]").forEach(b => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(b.dataset.copy); toast("Copiado"); } catch { toast("No se pudo copiar"); } }));
    $("#kQr").addEventListener("click", () => { const blob = new Blob([$("#kOut .kit-qr svg").outerHTML], { type: "image/svg+xml" }); bajar(blob, `qr-${camp}.svg`); });
    $$("#kOut [data-img]").forEach(b => b.addEventListener("click", async () => {
      b.disabled = true; b.textContent = "Generando…";
      try { const blob = await imagenSocial(d, b.dataset.img); bajar(blob, `cuadrosfinos-${slugify(d[1])}-${b.dataset.img}.jpg`); } catch (e) { toast("No se pudo generar la imagen"); }
      b.disabled = false; b.textContent = b.dataset.img === "post" ? "Descargar imagen para post (4:5)" : "Descargar imagen para historia (9:16)";
    }));
  };
  ["#kDest", "#kSrc", "#kMed"].forEach(s => $(s).addEventListener("change", upd)); $("#kCamp").addEventListener("input", upd);
  upd();
}
function bajar(blob, nombre) { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ---------- marketing ---------- */
// ---------- Contenido para redes: Claude prepara historias, reels y carruseles; el dueño los aprueba y programa; Claude los publica ----------
const PUB_EST = { pendiente: ["Por revisar", "nuevo"], cambios: ["En cambios", "pagado"], aprobado: ["Aprobada", "confirmado"], publicando: ["Publicando…", "confirmado"],
  publicado: ["Publicada", "entregado"], error: ["Falló", "cancelado"], descartado: ["Descartada", "cancelado"] };
const RED_NOM = { instagram: "Instagram", facebook: "Facebook" };
// Formatos: pestaña, nombre, proporción de la vista previa, meta semanal y buenas prácticas
const FORMATOS = {
  historia: { tab: "historias", n: "Historias", uno: "Historia", ratio: "9/16", meta: 21, color: "#e1306c",
    guia: "3 al día. Revisa y aprueba." },
  reel: { tab: "reels", n: "Reels", uno: "Reel", ratio: "9/16", meta: 3, color: "#8b5cf6",
    guia: "3 por semana. Revisa y aprueba." },
  carrusel: { tab: "carruseles", n: "Posts", uno: "Post", ratio: "4/5", meta: 3, color: "#0e9fb3",
    guia: "2 a 3 por semana. Revisa y aprueba." },
};
const formatoDe = p => p.tipo === "historia" || p.tipo === "reel" ? p.tipo : "carrusel";
const FMT_ICO = { historia: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>', reel: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m10 8.5 5 3.5-5 3.5z"/>',
  carrusel: '<rect x="3" y="5" width="13" height="14" rx="2"/><path d="M19 7v10M22 9v6"/>' };
const fmtIc = f => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${FMT_ICO[f]}</svg>`;
// fechas: la base guarda UTC («2026-12-07 00:00:00»); el panel muestra y pide la hora local (Lima)
const deUTC = f => f ? new Date(f.replace(" ", "T") + "Z") : null;
const aInputLocal = d => { if (!d) return ""; const z = new Date(d - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 16); };
const deInputLocal = v => v ? new Date(v).toISOString() : "";
const diaLargo = d => d.toLocaleDateString("es-PE", { weekday: "short", day: "numeric", month: "short" });
const horaCorta = d => d.toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });
const cuando = d => `${diaLargo(d)} · ${horaCorta(d)}`;
const mismoDia = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const inicioSemana = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
// fecha en el calendario: la programada, la de publicación o (sin fecha y aprobada) «lo antes posible»
const fechaPub = p => p.estado === "publicado" ? deUTC(p.publicado_en || p.actualizado) : enPuntoLocal(deUTC(p.programado));
// Fecha + hora en punto (7 a. m. a 11 p. m.): Claude publica en punto, así la hora que eliges es la hora en que sale.
// El valor queda en un input oculto (formato de datetime-local) con la clase que se pida.
const HORAS_PUB = Array.from({ length: 17 }, (_, i) => i + 7);
const enPuntoLocal = d => { if (!d) return null; const x = new Date(d); if (x.getMinutes() || x.getSeconds()) { x.setHours(x.getHours() + 1, 0, 0, 0); }
  if (x.getHours() < 7) x.setHours(7, 0, 0, 0); if (x.getHours() > 23) { x.setDate(x.getDate() + 1); x.setHours(7, 0, 0, 0); } return x; };
const fhHTML = (cls, d) => { const x = enPuntoLocal(d), v = x ? aInputLocal(x) : "";
  return `<span class="fh"><input type="date" class="fh__d" value="${v.slice(0, 10)}" min="${aInputLocal(new Date()).slice(0, 10)}" aria-label="Día">
    <select class="fh__h" aria-label="Hora">${x ? "" : '<option value="">Hora</option>'}${HORAS_PUB.map(h => { const t = new Date(); t.setHours(h, 0, 0, 0);
      return `<option value="${String(h).padStart(2, "0")}" ${x && x.getHours() === h ? "selected" : ""}>${horaCorta(t)}</option>`; }).join("")}</select>
    <input type="hidden" class="${cls}" value="${v}"></span>`; };
const fhBind = root => $$(".fh", root).forEach(w => { const [d, h, o] = [$(".fh__d", w), $(".fh__h", w), $("input[type=hidden]", w)];
  const sync = () => { o.value = d.value && h.value ? `${d.value}T${h.value}:00` : ""; o.dispatchEvent(new Event("change")); };
  d.addEventListener("change", sync); h.addEventListener("change", sync); });
const fhSet = (o, v) => { const w = o.closest(".fh"); o.value = v; $(".fh__d", w).value = v.slice(0, 10); if (v) $(".fh__h", w).value = v.slice(11, 13); };
let PUBS = null;
async function cargarPubs() { const r = await api("publicaciones"); PUBS = r.lista; return PUBS; }

function previaPub(p) {
  const f = formatoDe(p), n = p.imagenes.length;
  if (f === "reel" && p.video) return `<div class="pub__fotos pub__fotos--vert"><figure><video src="${esc(p.video)}" poster="${esc(p.imagenes[0] || "")}" controls muted playsinline loop preload="none"></video><figcaption>${fmtIc("reel")} Reel</figcaption></figure></div>`;
  return `<div class="pub__fotos ${FORMATOS[f].ratio === "9/16" ? "pub__fotos--vert" : ""}" tabindex="0" aria-label="Imágenes">${p.imagenes.map((u, i) => `<figure><img src="${esc(u)}" alt="Imagen ${i + 1} de ${n}" loading="lazy"><figcaption>${n > 1 ? `${i + 1}/${n}` : fmtIc(f) + " " + FORMATOS[f].uno}</figcaption></figure>`).join("")}</div>`;
}
function tarjetaPub(p) {
  const [nom, cls] = PUB_EST[p.estado] || [p.estado, "cancelado"];
  const f = formatoDe(p), F = FORMATOS[f];
  const edita = ["pendiente", "cambios", "error"].includes(p.estado), redes = (p.redes || "").split(",");
  const prog = enPuntoLocal(deUTC(p.programado)), futuro = prog && prog > new Date();
  const n = p.imagenes.length;
  const reprogramable = edita || p.estado === "aprobado";
  return `<article class="pub pub--${f} pub--${esc(p.estado)}" data-id="${p.id}" id="pub-${p.id}">
    ${previaPub(p)}
    <div class="pub__info">
      <div class="pub__cab"><span class="fmt" style="--c:${F.color}">${fmtIc(f)} ${F.uno}</span><span class="est est--${cls}">${esc(nom)}</span><b>${esc(p.titulo || F.uno + " #" + p.id)}</b>
        ${f === "carrusel" && n > 1 ? `<span class="muted small">${n} imágenes</span>` : ""}</div>
      ${p.nota && p.estado === "cambios" ? `<p class="pub__nota">${ic("reloj")} <span><b>Pediste:</b> ${esc(p.nota)}</span></p>` : ""}
      ${p.error && p.estado === "error" ? `<p class="pub__nota pub__nota--mal">${ic("alerta")} <span>${esc(p.error)}</span></p>` : ""}
      ${f === "historia" ? `${p.texto ? `<p class="muted small pub__sin"><b>Nota interna:</b> ${esc(p.texto)}</p>` : ""}<textarea class="pub__txt" hidden>${esc(p.texto || "")}</textarea>`
        : `<label class="f"><span class="muted small">${f === "reel" ? "Texto del reel" : "Texto del post"}</span>
        <textarea class="pub__txt" rows="8" maxlength="2200" ${edita ? "" : "readonly"}>${esc(p.texto || "")}</textarea></label>`}
      <div class="pub__meta">${f === "historia" ? "<span></span>" : `<span class="muted small pub__cuenta"></span>`}
        <span class="pub__redes">${Object.entries(RED_NOM).map(([k, v]) => `<label class="chip ${redes.includes(k) ? "on" : ""}"><input type="checkbox" value="${k}" ${redes.includes(k) ? "checked" : ""} ${edita ? "" : "disabled"} hidden>${v}</label>`).join("")}</span></div>
      ${reprogramable ? `<div class="pub__prog"><label class="f"><span class="muted small">${ic("reloj")} Sale el</span>${fhHTML("pub__fecha", prog)}</label>
        <div class="pub__rapido">${[["hoy 12:00", 0, 12, 0], ["hoy 6:00 p. m.", 0, 18, 0], ["mañana 12:00", 1, 12, 0], ["mañana 6:00 p. m.", 1, 18, 0]].map(([t, dd, h, mi]) => `<button type="button" class="chip" data-rap="${dd},${h},${mi}">${t}</button>`).join("")}<button type="button" class="chip" data-rap="ya">ahora</button></div>
        ${p.estado === "aprobado" ? `<button class="btn btn--sm" data-acc="programar">Guardar hora</button>` : ""}</div>`
        : prog && p.estado !== "publicado" ? `<p class="muted small">${ic("reloj")} Programada para ${cuando(prog)}</p>` : ""}
      <div class="pub__acc">${
        edita ? `<button class="btn btn--p" data-acc="aprobar">${ic("ok")} <span class="pub__lbl">${p.estado === "error" ? "Reintentar" : "Aprobar"}</span></button>
          <button class="btn" data-acc="cambios">Cambiar</button><button class="btn btn--ghost" data-acc="descartar">Descartar</button>`
        : p.estado === "aprobado" ? `<span class="muted small">${futuro ? `Sale el <b>${cuando(prog)}</b>` : "Sale en menos de 1 hora"}</span><button class="btn btn--sm btn--ghost" data-acc="volver">Deshacer</button>`
        : p.estado === "publicado" ? `${p.ig_link ? `<a class="btn btn--sm" href="${esc(p.ig_link)}" target="_blank" rel="noopener">${ic("web")} Ver en Instagram</a>` : ""}${p.fb_link ? `<a class="btn btn--sm" href="${esc(p.fb_link)}" target="_blank" rel="noopener">${ic("web")} Ver en Facebook</a>` : ""}<span class="muted small">${p.publicado_en ? "Publicada " + hace(p.publicado_en) : ""}</span>`
        : p.estado === "descartado" ? `<button class="btn btn--sm" data-acc="volver">Recuperar</button>` : ""}</div>
      <div class="pub__pide" hidden><textarea rows="3" placeholder="¿Qué cambio? Ej.: «precio más grande»"></textarea>
        <div class="pub__acc"><button class="btn btn--p" data-acc="enviar-cambios">Enviar</button><button class="btn btn--ghost" data-acc="cancelar">Cancelar</button></div></div>
      ${p.revisado_por && p.estado !== "pendiente" ? `<p class="muted small">Revisó: ${esc(p.revisado_por)} · ${hace(p.revisado_en)}</p>` : ""}
    </div></article>`;
}
function bindPubs(cont, recargar) {
  $$(".pub", cont).forEach(el => {
    const id = el.dataset.id, txt = $(".pub__txt", el), cuenta = $(".pub__cuenta", el), fecha = $(".pub__fecha", el), lbl = $(".pub__lbl", el);
    const contar = () => { if (!cuenta) return; const h = (txt.value.match(/#[\p{L}\p{N}_]+/gu) || []).length; cuenta.textContent = `${txt.value.length}/2200 caracteres · ${h}/30 hashtags`; cuenta.classList.toggle("mal", txt.value.length > 2200 || h > 30); };
    contar(); txt.addEventListener("input", contar);
    const fechaCambio = () => { if (lbl && !/Reintentar/.test(lbl.textContent)) lbl.textContent = "Aprobar"; };
    fhBind(el); if (fecha) fecha.addEventListener("change", fechaCambio);
    $$("[data-rap]", el).forEach(b => b.addEventListener("click", () => {
      if (b.dataset.rap === "ya") fhSet(fecha, "");
      else { const [dd, h, mi] = b.dataset.rap.split(",").map(Number), d = new Date(); d.setDate(d.getDate() + dd); d.setHours(h, mi, 0, 0);
        if (d < new Date()) d.setDate(d.getDate() + 1); fhSet(fecha, aInputLocal(d)); }
      fechaCambio(); }));
    $$(".pub__redes input", el).forEach(i => i.addEventListener("change", () => i.parentElement.classList.toggle("on", i.checked)));
    const redes = () => $$(".pub__redes input:checked", el).map(i => i.value).join(",");
    const enviar = async (accion, extra = {}) => {
      $$("button", el).forEach(b => b.disabled = true);
      try { const r = await api("publicaciones/" + id, { method: "POST", body: { accion, ...extra } });
        const prog = deUTC(r.programado), fut = prog && prog > new Date();
        toast({ aprobar: fut ? `✅ Programada para ${cuando(prog)}` : "✅ Aprobada", cambios: "Enviado a Claude", descartar: "Descartada",
          volver: "Deshecho", programar: fut ? `Hora: ${cuando(prog)}` : "Sale ahora" }[accion] || "Guardado");
        if (accion !== "programar") PULSO.porRevisar = Math.max(0, (PULSO.porRevisar || 0) - (accion === "volver" ? -1 : 1));
        pulso(); recargar(); }
      catch (e) { toast(e.message); $$("button", el).forEach(b => b.disabled = false); }
    };
    const prog = () => fecha ? { programado: deInputLocal(fecha.value) } : {};
    $$("[data-acc]", el).forEach(b => b.addEventListener("click", () => {
      const a = b.dataset.acc, edits = txt.readOnly ? {} : { texto: txt.value, redes: redes() };
      if (a === "aprobar") { if (!redes()) return toast("Elige Instagram, Facebook o los dos");
        if (fecha && fecha.value && new Date(fecha.value) < new Date(Date.now() - 60000)) return toast("Esa hora ya pasó");
        return enviar("aprobar", { ...edits, ...prog() }); }
      if (a === "programar") return enviar("programar", prog());
      if (a === "cambios") { $(".pub__pide", el).hidden = false; $(".pub__pide textarea", el).focus(); return; }
      if (a === "cancelar") { $(".pub__pide", el).hidden = true; return; }
      if (a === "enviar-cambios") return enviar("cambios", { ...edits, nota: $(".pub__pide textarea", el).value });
      if (a === "descartar") { if (confirm("¿Descartar esta publicación?")) enviar("descartar"); return; }
      enviar(a);
    }));
  });
}

// Planificador: ritmo de la semana, calendario de 2 semanas y lo que falta revisar
async function vistaContenido() {
  shell("marketing", `<div class="top"><div><h1>Marketing</h1><p>Claude prepara, tú apruebas.</p></div></div>${pestanas("marketing", "contenido")}<div id="plan">${esqueleto(4)}</div>`);
  const L = await cargarPubs(), ahora = new Date();
  const ini = inicioSemana(ahora), fin = new Date(ini); fin.setDate(fin.getDate() + 7);
  const porRev = L.filter(p => ["pendiente", "cambios", "error"].includes(p.estado));
  const cola = L.filter(p => ["aprobado", "publicando"].includes(p.estado));
  const pub7 = L.filter(p => p.estado === "publicado" && fechaPub(p) > new Date(ahora - 7 * 864e5));
  // ritmo: publicadas + aprobadas + por revisar con fecha dentro de esta semana (lun–dom)
  const enSemana = (p, f) => formatoDe(p) === f && !["descartado"].includes(p.estado) && (() => { const d = fechaPub(p) || (p.estado === "aprobado" ? ahora : null); return d && d >= ini && d < fin; })();
  const ritmo = Object.entries(FORMATOS).map(([k, F]) => { const n = L.filter(p => enSemana(p, k)).length, pc = Math.min(1, n / F.meta);
    return `<a class="ritmo" href="#/marketing/${F.tab}" style="--c:${F.color}"><span>${fmtIc(k)} ${F.n}</span><b>${n}<small>/${F.meta}</small></b>
      <i><em style="width:${pc * 100}%"></em></i><span class="muted small">${n >= F.meta ? "✓ Meta cumplida" : `Faltan ${F.meta - n}`}</span></a>`; }).join("");
  // calendario: esta semana y la próxima
  const dias = Array.from({ length: 14 }, (_, i) => { const d = new Date(ini); d.setDate(d.getDate() + i); return d; });
  const sinFecha = cola.filter(p => !p.programado);
  const enDia = d => L.filter(p => p.estado !== "descartado").map(p => [p, fechaPub(p)]).filter(([, f]) => f && mismoDia(f, d)).sort((a, b) => a[1] - b[1]);
  const evento = ([p, f]) => { const fm = formatoDe(p), F = FORMATOS[fm];
    return `<a class="ev ev--${p.estado}" href="#/marketing/${F.tab}" data-ir="${p.id}" style="--c:${F.color}" title="${esc(F.uno + " · " + (p.titulo || "") + " · " + (PUB_EST[p.estado] || [p.estado])[0])}">
      ${p.imagenes[0] ? `<img src="${esc(p.imagenes[0])}" alt="" loading="lazy">` : ""}<span><b>${horaCorta(f)}</b> ${fmtIc(fm)}<br>${esc(p.titulo || F.uno)}</span></a>`; };
  const cal = `<div class="cal">${["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map(d => `<div class="cal__h">${d}</div>`).join("")}
    ${dias.map(d => { const evs = enDia(d), pasado = d < new Date(ahora.toDateString()), hoyD = mismoDia(d, ahora);
      const nHist = evs.filter(([p]) => formatoDe(p) === "historia").length;
      return `<div class="cal__d ${pasado ? "pasado" : ""} ${hoyD ? "cal__d--hoy" : ""} ${evs.length ? "" : "vacio-d"}"><div class="cal__n"><span><span class="cal__wd">${hoyD ? "Hoy" : d.toLocaleDateString("es-PE", { weekday: "long" })}</span> ${d.getDate()}${d.getDate() === 1 || d === dias[0] ? " " + d.toLocaleDateString("es-PE", { month: "short" }) : ""}</span>
        ${!pasado && nHist < 3 ? `<span class="cal__falta" title="La meta es 3 historias al día">${nHist ? `faltan ${3 - nHist}` : "sin historias"}</span>` : ""}</div>${evs.map(evento).join("")}</div>`; }).join("")}</div>`;
  const mini = p => { const fm = formatoDe(p), F = FORMATOS[fm];
    return `<a class="mini" href="#/marketing/${F.tab}" data-ir="${p.id}">${p.imagenes[0] ? `<img src="${esc(p.imagenes[0])}" alt="" loading="lazy">` : ""}<span><span class="fmt" style="--c:${F.color}">${fmtIc(fm)} ${F.uno}</span>
      <b>${esc(p.titulo || F.uno)}</b><span class="muted small">${p.programado ? cuando(enPuntoLocal(deUTC(p.programado))) : "Sin hora"} · ${(PUB_EST[p.estado] || [p.estado])[0]}</span></span></a>`; };
  $("#plan").innerHTML = `
    <div class="kpis">
      <div class="kpi"><b>${porRev.length}</b><span>Por revisar</span></div>
      <div class="kpi"><b>${cola.length}</b><span>En cola${sinFecha.length ? ` <small class="muted">(${sinFecha.length} sin hora)</small>` : ""}</span></div>
      <div class="kpi"><b>${pub7.length}</b><span>Publicadas (7 días)</span></div>
      <div class="kpi"><b>${L.filter(p => p.estado === "error").length}</b><span>Con error</span></div></div>
    ${coberturaHist(L)}
    <div class="ritmos">${ritmo}</div>
    ${porRev.length ? `<div class="panel"><h2>Por revisar <span class="muted">${porRev.length}</span></h2><div class="minis">${porRev.map(mini).join("")}</div></div>` : ""}
    <div class="panel"><h2>Próximos días</h2>${cal}
      <p class="leyenda muted small">${Object.values(FORMATOS).map(F => `<span style="--c:${F.color}"><i></i>${F.uno}</span>`).join("")}<span class="sep"></span><span class="lg-pend">Por revisar</span><span class="lg-apr">Aprobada</span><span class="lg-pub">Publicada</span></p></div>
    <details class="panel como"><summary><h2>¿Cómo funciona?</h2></summary><ol class="pasos">
      <li><b>Claude prepara</b> historias, reels y posts.</li>
      <li><b>Tú apruebas</b> (o tocas «Cambiar»).</li>
      <li><b>Claude publica</b> a su hora.</li></ol>
      <p class="muted small">¿Algo especial? Pídelo en el chat: «un reel de Navidad».</p></details>`;
  $$("#plan [data-ir]").forEach(a => a.addEventListener("click", () => { IR_PUB = a.dataset.ir; }));
}
let IR_PUB = null;
async function vistaFormato(fm) {
  const F = FORMATOS[fm];
  shell("marketing", `<div class="top"><div><h1>Marketing</h1><p>${F.guia}</p></div></div>${pestanas("marketing", F.tab)}<div id="pubs"><p class="cargando">Cargando…</p></div>`);
  const L = (await cargarPubs()).filter(p => formatoDe(p) === fm);
  const porFecha = (a, b) => (deUTC(a.programado) || new Date(8.64e15)) - (deUTC(b.programado) || new Date(8.64e15));
  const grupos = [["Por revisar", ["pendiente", "cambios", "error"], porFecha], ["En cola", ["aprobado", "publicando"], porFecha],
    ["Publicadas", ["publicado"], (a, b) => fechaPub(b) - fechaPub(a)], ["Descartadas", ["descartado"], null]];
  const html = grupos.map(([t, ests, ord]) => { const l = L.filter(p => ests.includes(p.estado)); if (!l.length) return "";
    if (ord) l.sort(ord);
    const lim = ests[0] === "publicado" ? l.slice(0, 12) : l;
    return ests[0] === "descartado" ? `<details class="pub__mas"><summary>${t} (${l.length})</summary>${l.map(tarjetaPub).join("")}</details>`
      : `<h2 class="pub__h">${t} <span class="muted">${l.length}</span></h2>${lim.map(tarjetaPub).join("")}`; }).join("");
  const porAprobar = L.filter(p => p.estado === "pendiente" && (!p.programado || deUTC(p.programado) > new Date()));
  $("#pubs").innerHTML = (porAprobar.length > 1 ? `<div class="pub__todas"><span><b>${porAprobar.length} por revisar</b> <span class="pub__todas-txt">· cada una sale a su hora</span></span>
      <button class="btn btn--p" id="aprobarTodas">${ic("ok")} Aprobar todas</button></div>` : "")
    + (html || vacio(`Nada por aquí. Pídele a Claude en el chat.`, "generador"));
  bindPubs($("#pubs"), () => vistaFormato(fm));
  $("#aprobarTodas")?.addEventListener("click", async e => {
    if (!confirm(`¿Aprobar las ${porAprobar.length}?`)) return;
    e.target.disabled = true; let ok = 0;
    for (const p of porAprobar) { try { await api("publicaciones/" + p.id, { method: "POST", body: { accion: "aprobar" } }); ok++; e.target.textContent = `Aprobando… ${ok}/${porAprobar.length}`; } catch {} }
    toast(`✅ ${ok} aprobadas: salen a su hora`); PULSO.porRevisar = Math.max(0, (PULSO.porRevisar || 0) - ok); pulso(); vistaFormato(fm);
  });
  if (IR_PUB) { const el = $("#pub-" + IR_PUB); IR_PUB = null; if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("pub--foco"); } }
}
/* ---------- Historias: imagen grande, 3 botones y cola automática según el horario (⚙) ---------- */
const hora12 = h => { const [a, b] = h.split(":").map(Number), d = new Date(); d.setHours(a, b, 0, 0); return horaCorta(d); };
const diaRel = d => { const m = new Date(); m.setDate(m.getDate() + 1); return mismoDia(d, new Date()) ? "Hoy" : mismoDia(d, m) ? "Mañana" : diaLargo(d); };
const cuandoRel = d => d ? `${diaRel(d)} · ${horaCorta(d)}` : "En cola";
function verImagen(src) {
  const v = document.createElement("div"); v.className = "visor"; v.innerHTML = `<img src="${esc(src)}" alt=""><button class="cerrar" aria-label="Cerrar">×</button>`;
  v.addEventListener("click", () => v.remove()); document.body.append(v);
}
// ¿Hasta cuándo hay historias aprobadas? Avisa si la cola está vacía, corta o demasiado larga
function coberturaHist(L) {
  const cola = L.filter(p => formatoDe(p) === "historia" && ["aprobado", "publicando"].includes(p.estado) && p.programado).map(p => enPuntoLocal(deUTC(p.programado))).sort((a, b) => a - b);
  if (!cola.length) return `<a class="cober mal" href="#/marketing/historias">${ic("alerta")}<span><b>Cola vacía.</b> Aprueba historias para no quedarte sin publicar.</span></a>`;
  const hasta = cola[cola.length - 1], dias = (hasta - Date.now()) / 864e5, n = cola.length;
  if (dias < 1) return `<a class="cober reg" href="#/marketing/historias">${ic("alerta")}<span><b>Solo hasta ${cuandoRel(hasta).toLowerCase()}.</b> Aprueba más para mañana.</span></a>`;
  if (dias > 7) return `<a class="cober reg" href="#/marketing/historias">${ic("reloj")}<span><b>${n} en cola, hasta ${cuandoRel(hasta).toLowerCase()}.</b> Las últimas pueden quedar viejas.</span></a>`;
  return `<a class="cober bien" href="#/marketing/historias">${ic("ok")}<span><b>Tienes historias hasta ${cuandoRel(hasta).toLowerCase()}</b> · ${n} en cola</span></a>`;
}
// Próximas horas del horario (para los atajos de 📌 Fijar)
function proximasHoras(horas, n) {
  const out = []; for (let d = 0; out.length < n && d < 10; d++) for (const h of horas) { const [a, b] = h.split(":").map(Number), x = new Date();
    x.setDate(x.getDate() + d); x.setHours(a, b, 0, 0); if (x > new Date(Date.now() + 60e3) && out.length < n) out.push(x); }
  return out;
}
let HSEC = null;
async function vistaHistorias() {
  const y = scrollY;
  shell("marketing", `<div class="top top--h"><div><h1>Historias</h1><p id="hHoras">&nbsp;</p></div>
      <button class="btn tuerca" id="tuerca" aria-label="Horario de historias">${ic("ajustes")}<span>Horario</span></button></div>
    ${pestanas("marketing", "historias")}<div id="pubs"><p class="cargando">Cargando…</p></div>`);
  const [todas, { horas }] = await Promise.all([cargarPubs(), api("historias/horas")]);
  const L = todas.filter(p => formatoDe(p) === "historia");
  $("#hHoras").textContent = "Salen a las " + horas.map(hora12).join(" · ").replace(/ (a|p)\. m\./g, "$1m");
  $("#tuerca").addEventListener("click", () => ajustesHoras(horas));
  const rev = L.filter(p => ["pendiente", "cambios", "error"].includes(p.estado)).sort((a, b) => a.id - b.id);
  const cola = L.filter(p => ["aprobado", "publicando"].includes(p.estado)).sort((a, b) => (deUTC(a.programado) || 8.64e15) - (deUTC(b.programado) || 8.64e15));
  const pubs = L.filter(p => p.estado === "publicado").sort((a, b) => fechaPub(b) - fechaPub(a)).slice(0, 30);
  const desc = L.filter(p => p.estado === "descartado").slice(0, 30);
  if (IR_PUB) { const q = L.find(p => +p.id === +IR_PUB); if (q) HSEC = ["aprobado", "publicando"].includes(q.estado) ? "cola" : q.estado === "publicado" ? "pub" : q.estado === "descartado" ? "desc" : "rev"; }
  const tarjeta = p => `<article class="hcard" id="pub-${p.id}" data-id="${p.id}">
      <button class="hcard__img" data-ver="${esc(p.imagenes[0] || "")}" aria-label="Ver grande"><img src="${esc(p.imagenes[0] || "")}" alt="${esc(p.titulo || "Historia")}" loading="lazy">
        ${p.estado === "cambios" ? `<span class="hcard__tag">✎ En cambios${p.nota ? ": " + esc(p.nota) : ""}</span>` : p.estado === "error" ? `<span class="hcard__tag mal">Falló${p.error ? ": " + esc(p.error) : ""}</span>` : ""}</button>
      <div class="hcard__bar">
        <button class="hb hb--no" data-acc="descartar">✕<span>Descartar</span></button>
        <button class="hb" data-acc="cambios">✎<span>Cambiar</span></button>
        <button class="hb hb--si" data-acc="aprobar">✓<span>${p.estado === "error" ? "Reintentar" : "Aprobar"}</span></button></div>
      <div class="hcard__pide" hidden><textarea rows="2" placeholder="¿Qué cambio? Ej.: «precio más grande»"></textarea>
        <div class="hcard__pacc"><button class="btn btn--ghost" data-acc="cancelar">Cancelar</button><button class="btn btn--p" data-acc="enviar">Enviar a Claude</button></div></div>
    </article>`;
  const libres = cola.filter(p => p.estado === "aprobado" && !p.fijada);
  const fila = p => { const i = libres.indexOf(p); return `<div class="cola__f ${p.fijada ? "fija" : ""}" id="pub-${p.id}" data-id="${p.id}">
      <button class="cola__img" data-ver="${esc(p.imagenes[0] || "")}"><img src="${esc(p.imagenes[0] || "")}" alt="" loading="lazy"></button>
      <div class="cola__t"><b>${p.estado === "publicando" ? "Publicando…" : (p.fijada ? "📌 " : "") + cuandoRel(enPuntoLocal(deUTC(p.programado)))}</b><span>${p.fijada ? "Fijada: no se mueve" : esc(p.titulo || "Historia")}</span></div>
      ${p.estado === "aprobado" ? `<div class="cola__acc">
        ${p.fijada ? `<button class="ancho" data-fijar="soltar" title="Soltar: vuelve a la cola">Soltar</button>` : `
        <button data-mov="primero" title="Ponerla primero" aria-label="Ponerla primero" ${i > 0 ? "" : "disabled"}>⇈</button>
        <button data-mov="subir" title="Subir" aria-label="Subir" ${i > 0 ? "" : "disabled"}>↑</button>
        <button data-mov="bajar" title="Bajar" aria-label="Bajar" ${i < libres.length - 1 ? "" : "disabled"}>↓</button>
        <button data-fijar="fijar" title="Fijar a una hora" aria-label="Fijar a una hora">📌</button>`}
        <button data-acc="volver" title="Sacar de la cola" aria-label="Sacar de la cola">✕</button></div>` : ""}</div>`; };
  // Secciones: Por revisar · En cola · Publicadas · Descartadas (recuerda la última elegida)
  const SEC = [["rev", "Por revisar", rev.length], ["cola", "En cola", cola.length], ["pub", "Publicadas", pubs.length], ["desc", "Descartadas", desc.length]];
  if (!HSEC) HSEC = rev.length ? "rev" : "cola";
  const cuerpo = {
    rev: (rev.length < 10 ? `<p class="muted small hmeta">Claude mantiene siempre 10 por revisar · faltan ${10 - rev.length}, llegan en la próxima hora.</p>` : "")
      + (rev.length ? `<button class="btn btn--block tinder-ir" data-tinder="0">▶ Revisar ${rev.length === 1 ? "la historia" : `las ${rev.length}`}<small>Desliza → aprobar · ← descartar</small></button>
      <div class="hpub hpub--rev">${rev.map((p, i) => `<button data-tinder="${i}"><img src="${esc(p.imagenes[0] || "")}" alt="" loading="lazy">${p.estado === "cambios" ? "<span>✎ En cambios</span>" : p.estado === "error" ? "<span>Falló</span>" : ""}</button>`).join("")}</div>
      ${rev.length > 1 ? `<p class="hcab"><span class="muted small">¿Te gustan todas?</span><button class="btn btn--sm" id="aprobarTodas">${ic("ok")} Aprobar todas</button></p>` : ""}`
      : `<div class="vacio">${ic("ok")}Nada por revisar por ahora.</div>`),
    cola: cola.length ? `<div class="cola">${cola.map(fila).join("")}</div>` : `<div class="vacio">${ic("reloj")}Vacía. Lo que apruebes se pone aquí, en la próxima hora libre.</div>`,
    pub: pubs.length ? `<div class="hpub">${pubs.map(p => `<a ${p.ig_link ? `href="${esc(p.ig_link)}" target="_blank" rel="noopener"` : ""}><img src="${esc(p.imagenes[0] || "")}" alt="" loading="lazy"><span>${cuandoRel(fechaPub(p))}</span></a>`).join("")}</div>` : `<div class="vacio">${ic("web")}Todavía no hay publicadas.</div>`,
    desc: desc.length ? `<div class="hpub">${desc.map(p => `<button data-recuperar="${p.id}"><img src="${esc(p.imagenes[0] || "")}" alt="" loading="lazy"><span>↺ Recuperar</span></button>`).join("")}</div>` : `<div class="vacio">${ic("ok")}No hay descartadas.</div>`,
  };
  $("#pubs").innerHTML = `${coberturaHist(L)}
    <div class="hsec" role="tablist">${SEC.map(([k, n, c]) => `<button role="tab" data-sec="${k}" class="${k === HSEC ? "on" : ""}" aria-selected="${k === HSEC}">${n}<b>${c}</b></button>`).join("")}</div>
    ${cuerpo[HSEC]}
`;
  scrollTo(0, y);
  const otra = () => vistaHistorias();
  $$("[data-sec]").forEach(b => b.addEventListener("click", () => { HSEC = b.dataset.sec; scrollTo(0, 0); otra(); }));
  const accion = async (id, accion, extra = {}) => {
    const r = await api("publicaciones/" + id, { method: "POST", body: { accion, ...extra } });
    if (accion !== "programar") PULSO.porRevisar = Math.max(0, (PULSO.porRevisar || 0) - (accion === "volver" ? -1 : 1));
    return r;
  };
  $$("[data-ver]").forEach(b => b.addEventListener("click", () => b.dataset.ver && verImagen(b.dataset.ver)));
  $$("[data-tinder]").forEach(b => b.addEventListener("click", () => revisar(rev, +b.dataset.tinder, accion, otra)));
  $$(".hcard").forEach(el => {
    const id = el.dataset.id, pide = $(".hcard__pide", el);
    $$("[data-acc]", el).forEach(b => b.addEventListener("click", async () => {
      const a = b.dataset.acc;
      if (a === "cambios") { pide.hidden = false; $("textarea", pide).focus(); return; }
      if (a === "cancelar") { pide.hidden = true; return; }
      el.classList.add("saliendo"); $$("button", el).forEach(x => x.disabled = true);
      try {
        const deshacer = ["Deshacer", async () => { try { await accion(id, "volver"); toast("Deshecho"); pulso(); otra(); } catch (e) { toast(e.message); } }];
        if (a === "aprobar") { const r = await accion(id, "aprobar"); toast(`✅ Sale ${cuandoRel(deUTC(r.programado)).toLowerCase()}`, deshacer); }
        if (a === "descartar") { await accion(id, "descartar"); toast("Descartada", deshacer); }
        if (a === "enviar") { await accion(id, "cambios", { nota: $("textarea", pide).value }); toast("Enviado a Claude"); }
        pulso(); otra();
      } catch (e) { toast(e.message); el.classList.remove("saliendo"); $$("button", el).forEach(x => x.disabled = false); }
    }));
  });
  const orden = libres.map(p => +p.id);
  $$(".cola__f").forEach(el => {
    const id = +el.dataset.id;
    $$("[data-mov]", el).forEach(b => b.addEventListener("click", async () => {
      const i = orden.indexOf(id), o = orden.slice(); o.splice(i, 1);
      o.splice(b.dataset.mov === "primero" ? 0 : b.dataset.mov === "subir" ? i - 1 : i + 1, 0, id);
      try { await api("historias/orden", { method: "POST", body: { ids: o } }); toast(b.dataset.mov === "primero" ? "Ahora es la primera" : "Orden cambiado"); otra(); } catch (e) { toast(e.message); }
    }));
    $("[data-fijar]", el)?.addEventListener("click", async b => {
      if (b.currentTarget.dataset.fijar === "soltar") { try { await accion(id, "soltar"); toast("Soltada: vuelve a la cola"); otra(); } catch (e) { toast(e.message); } return; }
      const p = cola.find(x => +x.id === id); fijarHora(p, horas, async iso => { const r = await accion(id, "fijar", { programado: iso }); toast(`📌 Fijada: ${cuandoRel(deUTC(r.programado)).toLowerCase()}`); otra(); });
    });
    $("[data-acc=volver]", el)?.addEventListener("click", async () => { try { await accion(id, "volver"); toast("Sacada de la cola: vuelve a «Por revisar»"); pulso(); otra(); } catch (e) { toast(e.message); } });
  });
  $$("[data-recuperar]").forEach(b => b.addEventListener("click", async () => { try { await accion(b.dataset.recuperar, "volver"); toast("Recuperada"); otra(); } catch (e) { toast(e.message); } }));
  $("#aprobarTodas")?.addEventListener("click", async e => {
    if (!confirm(`¿Aprobar las ${rev.length}? Se ponen en cola en este orden.`)) return;
    e.target.disabled = true; let ok = 0;
    for (const p of rev) { try { await accion(p.id, "aprobar"); ok++; e.target.textContent = `Aprobando… ${ok}/${rev.length}`; } catch {} }
    toast(`✅ ${ok} en cola`); pulso(); otra();
  });
  if (IR_PUB) { const el = $("#pub-" + IR_PUB); IR_PUB = null; if (el) { el.scrollIntoView({ block: "center" }); el.classList.add("pub--foco"); } }
}
/* Revisión tipo Tinder: una historia a pantalla completa; → aprueba, ← descarta, ✎ pide cambios. Con «Deshacer». */
function revisar(lista, desde, accion, alCerrar) {
  const pila = lista.slice(desde).concat(lista.slice(0, desde));
  let hechas = 0, ocupado = false;
  const total = pila.length;
  const v = document.createElement("div"); v.className = "tinder";
  v.innerHTML = `<div class="tinder__top"><div class="tinder__barras"></div><div class="tinder__fila"><span class="tinder__n"></span><button class="tinder__x" aria-label="Cerrar">×</button></div></div>
    <div class="tinder__pila"></div>
    <div class="tinder__pide" hidden><textarea rows="2" placeholder="¿Qué cambio? Ej.: «precio más grande»"></textarea><div><button class="btn" data-t="cancelar">Cancelar</button><button class="btn btn--p" data-t="enviar">Enviar a Claude</button></div></div>
    <div class="tinder__bot"><button class="tb tb--no" data-t="descartar" aria-label="Descartar">✕</button><button class="tb tb--ed" data-t="cambios" aria-label="Pedir cambios">✎</button><button class="tb tb--si" data-t="aprobar" aria-label="Aprobar">✓</button></div>`;
  document.body.append(v); document.body.style.overflow = "hidden";
  const cerrar = () => { v.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", tecla); alCerrar(); };
  const pintar = () => {
    $(".tinder__barras", v).innerHTML = Array.from({ length: total }, (_, i) => `<i class="${i < hechas ? "ok" : i === hechas ? "on" : ""}"></i>`).join("");
    $(".tinder__n", v).textContent = pila.length ? `${hechas + 1} de ${total}` : "";
    const [a, b] = pila;
    $(".tinder__pila", v).innerHTML = !a ? `<div class="tinder__fin">${ic("ok")}<b>¡Listo! Revisaste todo.</b><button class="btn btn--p" data-t="cola">Ver la cola</button></div>`
      : `${b ? `<div class="tcard tcard--atras"><img src="${esc(b.imagenes[0] || "")}" alt=""></div>` : ""}
        <div class="tcard" id="tc"><img src="${esc(a.imagenes[0] || "")}" alt="${esc(a.titulo || "Historia")}" draggable="false">
          ${a.estado === "cambios" ? `<span class="tcard__tag">✎ En cambios${a.nota ? ": " + esc(a.nota) : ""}</span>` : a.estado === "error" ? `<span class="tcard__tag mal">Falló${a.error ? ": " + esc(a.error) : ""}</span>` : ""}
          <span class="tsello tsello--si">APROBAR</span><span class="tsello tsello--no">DESCARTAR</span></div>`;
    $(".tinder__bot", v).hidden = !a;
    $("[data-t=cola]", v)?.addEventListener("click", () => { HSEC = "cola"; cerrar(); });
    if (a) arrastre($("#tc", v));
  };
  const decidir = async (acc, extra = {}) => {
    const p = pila[0]; if (!p || ocupado) return; ocupado = true;
    const c = $("#tc", v); if (c) { c.style.transition = "transform .3s ease-out, opacity .3s"; c.style.transform = acc === "aprobar" ? "translateX(120vw) rotate(18deg)" : acc === "descartar" ? "translateX(-120vw) rotate(-18deg)" : "translateY(-110vh)"; c.style.opacity = ".6"; }
    try {
      const r = await accion(p.id, acc, extra);
      await new Promise(ok => setTimeout(ok, 180));
      pila.shift(); hechas++; pintar(); pulso();
      const deshacer = ["Deshacer", async () => { try { await accion(p.id, "volver"); pila.unshift(p); hechas--; pintar(); pulso(); } catch (e) { toast(e.message); } }];
      if (acc === "aprobar") toast(`✅ Sale ${cuandoRel(enPuntoLocal(deUTC(r.programado))).toLowerCase()}`, deshacer);
      else if (acc === "descartar") toast("Descartada", deshacer); else toast("Enviado a Claude");
    } catch (e) { toast(e.message); pintar(); }
    ocupado = false;
  };
  function arrastre(c) {
    let x0 = null, y0 = 0, dx = 0, movio = false;
    c.addEventListener("pointerdown", e => { x0 = e.clientX; y0 = e.clientY; dx = 0; movio = false; c.setPointerCapture(e.pointerId); c.style.transition = "none"; });
    c.addEventListener("pointermove", e => { if (x0 === null) return; dx = e.clientX - x0; if (Math.abs(dx) > 6 || Math.abs(e.clientY - y0) > 6) movio = true;
      c.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
      $(".tsello--si", c).style.opacity = Math.max(0, Math.min(1, dx / 90)); $(".tsello--no", c).style.opacity = Math.max(0, Math.min(1, -dx / 90)); });
    const fin = () => { if (x0 === null) return; x0 = null;
      if (dx > 90) return decidir("aprobar"); if (dx < -90) return decidir("descartar");
      c.style.transition = "transform .2s"; c.style.transform = ""; $$(".tsello", c).forEach(s => s.style.opacity = 0);
      if (!movio) verImagen($("img", c).src); };
    c.addEventListener("pointerup", fin); c.addEventListener("pointercancel", fin);
  }
  const pide = $(".tinder__pide", v);
  v.addEventListener("click", e => { const t = e.target.closest("[data-t]")?.dataset.t; if (!t) return;
    if (t === "aprobar" || t === "descartar") decidir(t);
    if (t === "cambios") { pide.hidden = false; $("textarea", pide).value = ""; $("textarea", pide).focus(); }
    if (t === "cancelar") pide.hidden = true;
    if (t === "enviar") { const n = $("textarea", pide).value.trim(); if (!n) return toast("Escribe qué cambio quieres"); pide.hidden = true; decidir("cambios", { nota: n }); } });
  $(".tinder__x", v).addEventListener("click", cerrar);
  function tecla(e) { if (!pide.hidden) return; if (e.key === "ArrowRight") decidir("aprobar"); if (e.key === "ArrowLeft") decidir("descartar"); if (e.key === "Escape") cerrar(); }
  document.addEventListener("keydown", tecla);
  pintar();
}
function fijarHora(p, horas, guardar) {
  const d = document.createElement("div"); d.className = "hoja"; const ahora = p.programado ? deUTC(p.programado) : new Date();
  d.innerHTML = `<form role="dialog" aria-label="Fijar historia"><h2>📌 Fijar a una hora</h2>
    <p class="muted small">Esta historia se queda en su hora aunque muevas las demás. Ideal para ofertas o fechas especiales.</p>
    <div class="hoja__rap">${proximasHoras(horas, 9).map(x => `<button type="button" class="chip" data-t="${aInputLocal(x)}">${cuandoRel(x)}</button>`).join("")}</div>
    <label class="f"><span>U otro día y hora</span>${fhHTML("fh-v", ahora)}</label>
    <div class="hoja__acc"><button type="button" class="btn" id="cerrarF">Cancelar</button><button class="btn btn--p">📌 Fijar</button></div></form>`;
  document.body.append(d);
  fhBind(d);
  $$("[data-t]", d).forEach(b => b.addEventListener("click", () => { fhSet($(".fh-v", d), b.dataset.t); $$("[data-t]", d).forEach(x => x.classList.toggle("on", x === b)); }));
  $("#cerrarF", d).addEventListener("click", () => d.remove());
  d.addEventListener("click", e => { if (e.target === d) d.remove(); });
  $("form", d).addEventListener("submit", async e => { e.preventDefault(); const v = $(".fh-v", d).value; if (!v) return toast("Elige el día y la hora");
    try { await guardar(deInputLocal(v)); d.remove(); } catch (er) { toast(er.message); } });
}
function ajustesHoras(horas) {
  const d = document.createElement("div"); d.className = "hoja";
  const filaH = h => `<div class="hoja__h"><select>${HORAS_PUB.map(x => { const t = new Date(); t.setHours(x, 0, 0, 0); const v = String(x).padStart(2, "0") + ":00";
    return `<option value="${v}" ${v === h.slice(0, 2) + ":00" ? "selected" : ""}>${horaCorta(t)}</option>`; }).join("")}</select><button type="button" class="icon-btn" data-quitar aria-label="Quitar">✕</button></div>`;
  d.innerHTML = `<form role="dialog" aria-label="Horario de historias"><h2>${ic("reloj")} Horario de historias</h2>
    <p class="muted small">Lo que apruebas sale en la próxima hora libre, en orden, a la hora exacta.</p>
    <div id="hh">${horas.map(filaH).join("")}</div>
    <button type="button" class="btn btn--block" id="masH">+ Agregar hora</button>
    <div class="hoja__acc"><button type="button" class="btn" id="cerrarH">Cancelar</button><button class="btn btn--p">Guardar</button></div></form>`;
  document.body.append(d);
  const bind = () => $$("[data-quitar]", d).forEach(b => b.onclick = () => { if ($$("#hh select", d).length > 1) b.parentElement.remove(); });
  bind();
  $("#masH", d).addEventListener("click", () => { $("#hh", d).insertAdjacentHTML("beforeend", filaH("21:00")); bind(); });
  $("#cerrarH", d).addEventListener("click", () => d.remove());
  d.addEventListener("click", e => { if (e.target === d) d.remove(); });
  $("form", d).addEventListener("submit", async e => {
    e.preventDefault();
    try { await api("historias/horas", { method: "POST", body: { horas: $$("#hh select", d).map(i => i.value).filter(Boolean) } });
      d.remove(); toast("Horario guardado · cola reacomodada"); vistaHistorias(); } catch (er) { toast(er.message); }
  });
}
function vistaKit() {
  shell("marketing", `<div class="top"><div><h1>Marketing</h1><p>Enlace, QR, textos e imágenes listos.</p></div></div>${pestanas("marketing", "kit")}${kitHTML()}`);
  bindKit();
}
function vistaAnuncios() {
  const feed = (url, t, paso) => `<div class="panel"><h2>${t}</h2><div class="kit-link" style="margin-bottom:8px"><input readonly value="${url}"><button class="btn btn--sm" data-feed="${url}">${ic("copiar")} Copiar</button></div><p class="muted small">${paso}</p></div>`;
  shell("marketing", `<div class="top"><div><h1>Marketing</h1><p>Conéctalos una vez y se actualizan solos.</p></div></div>${pestanas("marketing", "anuncios")}
    <div class="cols">${feed(`${SITIO}/feeds/meta.csv`, "Meta · Instagram y Facebook", "Administrador de ventas → Catálogo → Orígenes de datos → «Feed de datos» → «Programado» → pega este enlace (cada día).")}
    ${feed(`${SITIO}/feeds/google.xml`, "Google Shopping", "Merchant Center → Productos → Fuentes de datos → «Recuperación programada» → pega este enlace.")}</div>`);
  $$("[data-feed]").forEach(b => b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(b.dataset.feed); toast("Enlace copiado"); } catch {} }));
}
async function vistaMarketing() {
  shell("marketing", `<div class="top"><h1>Marketing</h1></div>${pestanas("marketing", "analisis")}<p class="cargando">Cargando…</p>`);
  const r = await api("marketing?dias=" + DIAS);
  const nombre = s => (BY[s] && BY[s].n) || s;
  const tasa = (a, b) => b ? pct(a / b) : "—";
  const vis = r.dia.reduce((a, d) => a + d.sesiones, 0), ped = r.dia.reduce((a, d) => a + d.pedidos, 0);
  const smax = Math.max(1, ...r.dia.map(d => d.sesiones));
  const inter = Object.fromEntries(r.interaccion.map(x => [x.probo, x]));
  const conP = inter[1] || { sesiones: 0, pedidos: 0 }, sinP = inter[0] || { sesiones: 0, pedidos: 0 };
  const U = r.uso;
  const bloque = (t, html, nota = "") => `<div class="panel"><h2>${t}</h2>${html}${nota ? `<p class="muted small" style="margin-top:8px">${nota}</p>` : ""}</div>`;
  const vacio = `<p class="vacio">Aún no hay datos en este periodo.</p>`;
  // productos: ordenar por vistas, marcar oportunidades
  const prods = r.productos.slice().sort((a, b) => b.vieron - a.vieron);
  shell("marketing", `
    <div class="top"><h1>Marketing</h1>${rangoSeg()}</div>${pestanas("marketing", "analisis")}
    <div class="kpis">
      <div class="kpi"><b>${vis}</b><span>Visitas</span></div>
      <div class="kpi"><b>${ped}</b><span>Pedidos web</span></div>
      <div class="kpi"><b>${tasa(ped, vis)}</b><span>Conversión</span></div>
      <div class="kpi"><b>${tasa(conP.pedidos, conP.sesiones)}</b><span>Si probó pared/3D <small class="muted">(sin probar: ${tasa(sinP.pedidos, sinP.sesiones)})</small></span></div>
    </div>
    ${bloque("Visitas por día", r.dia.length ? `<div class="serie">${r.dia.map(d => `<div title="${esc(d.dia)}: ${d.sesiones} visitas, ${d.pedidos} pedidos" style="height:${(d.sesiones / smax) * 100}%"><i style="height:${d.sesiones ? (d.pedidos / d.sesiones) * 100 : 0}%;min-height:${d.pedidos ? 3 : 0}px"></i></div>`).join("")}</div>` : vacio,
      "Gris: visitas · Verde: la parte de esas visitas que envió un pedido")}
    <div class="panel"><h2>Embudo por fuente</h2>${r.embudoFuente.length ? `<table class="tabla"><tr><th>Fuente</th><th class="n">Visitas</th><th class="n">Vieron cuadro</th><th class="n">Agregaron</th><th class="n">Pidieron</th><th class="n">Conversión</th></tr>
      ${r.embudoFuente.map(f => `<tr><td>${esc(f.fuente)}</td><td class="n">${f.visitas}</td><td class="n">${f.vieron}</td><td class="n">${f.agregaron}</td><td class="n">${f.pidieron}</td><td class="n">${tasa(f.pidieron, f.visitas)}</td></tr>`).join("")}</table>` : vacio}
      <p class="muted small" style="margin-top:8px">Usa enlaces con <code>?utm_source=instagram&amp;utm_campaign=…</code> en tus publicaciones y anuncios para verlos separados aquí.</p></div>
    <div class="panel"><h2>Cuadros: interés vs. ventas</h2>${prods.length ? `<div style="overflow-x:auto"><table class="tabla"><tr><th>Cuadro</th><th class="n">Lo vieron</th><th class="n">Probaron pared/3D</th><th class="n">Agregaron</th><th class="n">Pedidos</th><th class="n">Vendidos</th><th class="n">Vista → pedido</th><th></th></tr>
      ${prods.map(x => { const conv = x.vieron ? x.pedidos / x.vieron : 0;
        const flag = x.vieron >= 10 && conv < .02 ? '<span class="est est--pagado">Mucho interés, pocas ventas</span>' : x.pedidos >= 2 && conv >= .1 ? '<span class="est est--entregado">Estrella</span>' : "";
        return `<tr><td>${esc(nombre(x.s))}</td><td class="n">${x.vieron}</td><td class="n">${x.probaron}</td><td class="n">${x.agregaron}</td><td class="n">${x.pedidos}</td><td class="n">${x.vendidos || 0}</td><td class="n">${x.vieron ? pct(conv) : "—"}</td><td>${flag}</td></tr>`; }).join("")}</table></div>` : vacio}
      <p class="muted small" style="margin-top:8px">«Mucho interés, pocas ventas»: revisa precio, fotos o descripción. «Estrella»: úsalo en anuncios.</p></div>
    <div class="cols">
      ${bloque("Fuentes y campañas", r.fuentes.length ? `<table class="tabla"><tr><th>Fuente / medio / campaña</th><th class="n">Visitas</th><th class="n">Agregaron</th><th class="n">Pedidos</th></tr>
        ${r.fuentes.map(f => `<tr><td>${esc(f.fuente)}${f.medio ? ` <span class="muted">/ ${esc(f.medio)}</span>` : ""}${f.campana ? `<br><span class="muted small">${esc(f.campana)}</span>` : ""}</td><td class="n">${f.sesiones}</td><td class="n">${f.agregaron}</td><td class="n">${f.pedidos}</td></tr>`).join("")}</table>` : vacio)}
      ${bloque("Lo que buscan", r.busquedas.length ? `<table class="tabla"><tr><th>Búsqueda</th><th class="n">Veces</th><th></th></tr>
        ${r.busquedas.map(b => `<tr><td>${esc(b.termino)}</td><td class="n">${b.veces}</td><td>${b.min_resultados === 0 ? '<span class="est est--pagado">Sin resultados</span>' : ""}</td></tr>`).join("")}</table>` : vacio,
        "«Sin resultados» = lo buscan y no lo tienes: ideas para el generador de productos.")}
      ${bloque("Dispositivos", r.disp.length ? `<table class="tabla"><tr><th>Dispositivo</th><th class="n">Visitas</th><th class="n">Pedidos</th><th class="n">Conversión</th></tr>
        ${r.disp.map(d => `<tr><td>${esc(d.disp)}</td><td class="n">${d.sesiones}</td><td class="n">${d.pedidos}</td><td class="n">${tasa(d.pedidos, d.sesiones)}</td></tr>`).join("")}</table>` : vacio)}
      ${bloque("Ciudades (aproximado)", r.regiones.length ? `<table class="tabla"><tr><th>Ciudad / región</th><th class="n">Visitas</th><th class="n">Pedidos</th></tr>
        ${r.regiones.map(d => `<tr><td>${esc(d.region)}</td><td class="n">${d.sesiones}</td><td class="n">${d.pedidos}</td></tr>`).join("")}</table>` : vacio)}
      ${bloque("Herramientas de la web", `<table class="tabla">${[["ver_pared", "Vieron «En tu pared»"], ["ver_3d", "Abrieron el 3D"], ["realidad_aumentada", "Usaron realidad aumentada"], ["personalizar", "Personalizaron"], ["zoom", "Usaron el zoom"], ["ver_foto", "Vieron fotos de ambiente"], ["ayuda_inicio", "Abrieron «Ayúdame a elegir»"], ["ayuda_resultado", "Terminaron la guía"], ["search", "Buscaron"], ["filtrar", "Filtraron el catálogo"], ["contacto_whatsapp", "Escribieron por WhatsApp (botón)"]].map(([k, t]) => `<tr><td>${t}</td><td class="n">${U[k] || 0}</td></tr>`).join("")}</table>`)}
      ${bloque("Compartidos", r.compartir.length ? `<table class="tabla"><tr><th>Cómo</th><th class="n">Veces</th></tr>${r.compartir.map(c => `<tr><td>${esc(c.metodo)}</td><td class="n">${c.veces}</td></tr>`).join("")}</table>` : vacio)}
    </div>
    ${bloque("Páginas más visitadas", r.paginas.length ? `<table class="tabla"><tr><th>Página</th><th class="n">Vistas</th><th class="n">Personas</th></tr>
      ${r.paginas.map(x => `<tr><td><a href="${esc(x.pagina)}" target="_blank" rel="noopener">${esc(x.pagina)}</a></td><td class="n">${x.vistas}</td><td class="n">${x.personas}</td></tr>`).join("")}</table>` : vacio)}
    <div class="panel" id="suscriptores"><h2>Suscriptores</h2><p class="cargando">Cargando…</p></div>`);
  bindRango(vistaMarketing);
  // Correos de «Suscríbete a nuestra red de clientes»
  api("suscriptores").then(s => {
    const el = $("#suscriptores"); if (!el) return;
    const csv = "correo,fecha,pagina,fuente,campana\n" + s.lista.map(x => [x.correo, x.fecha, x.pagina, x.fuente, x.campana].map(v => `"${String(v || "").replace(/"/g, '""')}"`).join(",")).join("\n");
    el.innerHTML = `<h2>Suscriptores <span class="muted">(${s.total})</span></h2>${s.lista.length ? `<div style="overflow-x:auto;max-height:420px"><table class="tabla"><tr><th>Correo</th><th>Fecha</th><th>Página</th><th>Fuente</th></tr>
      ${s.lista.map(x => `<tr><td>${esc(x.correo)}</td><td>${esc((x.fecha || "").slice(0, 16))}</td><td>${esc(x.pagina || "")}</td><td>${esc(x.fuente || "directo")}${x.campana ? ` <span class="muted small">/ ${esc(x.campana)}</span>` : ""}</td></tr>`).join("")}</table></div>
      <p style="margin-top:10px"><a class="btn btn--sm" download="suscriptores.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent("\ufeff" + csv)}">Descargar CSV</a></p>` : vacio}
      <p class="muted small" style="margin-top:8px">Correos que dejaron en «Suscríbete a nuestra red de clientes».</p>`;
  }).catch(() => {});
}

/* ---------- productos y creación de cuadros ---------- */
// Estilos de imagen con IA (el prompt real se arma en el servidor)
const ESTILOS_IA = {
  oscuro: { n: "Fotográfico oscuro", cuantas: 2, ayuda: "Foto en blanco y negro, fondo negro y luz dramática. Ideal para animales, retratos y paisajes.", ej: "Ej.: puma andino mirando de frente, entre la niebla" },
  claro: { n: "Minimalista claro", cuantas: 2, ayuda: "Fondo blanco, líneas finas y mucho espacio libre. Ideal para símbolos y diseños sencillos.", ej: "Ej.: cruz minimalista delgada negra, centrada" },
  tipografico: { n: "Tipográfico", cuantas: 2, ayuda: "Para cuadros con palabras. Usa un modelo que escribe mejor las letras y gasta más cuota diaria de IA. Revisa la ortografía antes de publicar.", ej: "Ej.: cruz delgada negra; en vez de la línea horizontal debe decir «JESUCRISTO»" },
};
const PRECIO_STD = x => x.o === "triptico" ? CAT.config.precio.triptico : x.o === "diptico" ? CAT.config.precio.diptico : CAT.config.precio.pieza;
const colNom = id => (CAT.colecciones.find(c => c.id === id) || {}).nombre || id;
const imgDe = (x, thumb) => x.m ? `/media/${x.s}/${thumb ? "t" : "obra"}${["triptico", "diptico"].includes(x.o) ? "-1" : ""}.webp?v=${encodeURIComponent(x.m)}`
  : x.i ? `/img/cuadros/${thumb ? "t/" : ""}${x.s}${["triptico", "diptico"].includes(x.o) ? "-1" : ""}.webp` : "/img/favicon.svg";
let FILPROD = "todos", BUSPROD = "";
async function recargarCatalogo() {
  try { const t = await (await fetch("/data.js?f=" + Date.now(), { cache: "no-store" })).text();
    const c = JSON.parse(t.slice(t.indexOf("window.CATALOGO=") + 16, t.lastIndexOf(";")));
    CAT.productos = c.productos; Object.keys(BY).forEach(k => delete BY[k]); c.productos.forEach(x => (BY[x.s] = x)); } catch {}
}
async function listaProductos() {
  const { productos: filas } = await api("productos");
  const fila = Object.fromEntries(filas.map(f => [f.slug, f]));
  const todos = CAT.productos.map(x => ({ x, f: fila[x.s] }));
  filas.filter(f => !BY[f.slug]).forEach(f => todos.push({ x: { ...f.datos, s: f.slug }, f }));
  return todos.map(({ x, f }) => ({ x, f, estado: !f ? "web" : f.estado === "publicado" ? (f.base ? "modificado" : "nuevo") : f.estado }));
}
async function vistaProductos() {
  shell("productos", `<div class="top"><div><h1>Productos</h1><p>Tus cuadros en la web. Crea nuevos, cambia precios y textos, u ocúltalos.</p></div>
    <button class="btn btn--p" id="crear">+ Nuevo cuadro</button></div>${pestanas("productos", "catalogo")}
    <div class="filtros" id="fp">${[["todos", "Todos"], ["web", "Originales"], ["nuevo", "Creados por ti"], ["modificado", "Editados"], ["borrador", "Borradores"], ["oculto", "Ocultos"]].map(([k, n]) => `<button class="chip ${k === FILPROD ? "on" : ""}" data-f="${k}">${n}<small data-c="${k}"></small></button>`).join("")}</div>
    <input type="search" id="bp" placeholder="Buscar cuadro por nombre o colección" value="${esc(BUSPROD)}" style="margin-bottom:14px">
    <div class="prods" id="prods">${'<div class="sk" style="height:250px"></div>'.repeat(8)}</div>`);
  $("#crear").addEventListener("click", () => location.hash = "#/productos/nuevo");
  $$("#fp .chip").forEach(b => b.addEventListener("click", () => { FILPROD = b.dataset.f; vistaProductos(); }));
  let tt; $("#bp").addEventListener("input", e => { clearTimeout(tt); tt = setTimeout(() => { BUSPROD = e.target.value; pintar(); }, 150); });
  let todos = await listaProductos();
  const norm = t => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const pintar = () => {
    const cnt = {}; todos.forEach(p => { cnt[p.estado] = (cnt[p.estado] || 0) + 1; }); cnt.todos = todos.length;
    $$("#fp [data-c]").forEach(sm => sm.textContent = cnt[sm.dataset.c] || "");
    const q = norm(BUSPROD);
    const l = todos.filter(p => (FILPROD === "todos" || p.estado === FILPROD) && (!q || norm(`${p.x.n} ${colNom(p.x.c)}`).includes(q)));
    const etiqueta = { web: "", nuevo: '<span class="est est--entregado">En la web · creado por ti</span>', modificado: '<span class="est est--entregado">En la web · editado</span>', borrador: '<span class="est est--nuevo">Borrador</span>', oculto: '<span class="est est--cancelado">Oculto</span>' };
    $("#prods").innerHTML = l.length ? l.map(({ x, estado }) => `<button class="prod" data-s="${esc(x.s)}">
      <span class="prod__img"><img src="${imgDe(x, true)}" alt="" loading="lazy"></span>
      <span class="prod__info"><b>${esc(x.n)}</b><small>${esc(colNom(x.c))} · ${x.q ? "Cotizar" : "S/ " + (x.pr || PRECIO_STD(x)) + (x.pr ? " (especial)" : "")}</small>${etiqueta[estado]}</span></button>`).join("") : vacio("No hay cuadros con ese filtro.", "productos");
    $$("#prods .prod").forEach(b => b.addEventListener("click", () => { const p = todos.find(t => t.x.s === b.dataset.s); editorProducto(p, async () => { await recargarCatalogo(); todos = await listaProductos(); pintar(); }); }));
  };
  pintar();
}

// Convierte una imagen (URL o dataURL) en las variantes que usa la web.
// Mismo estándar que tools/normalizar.py: obra en 1200 × 1800 (horizontal 1800 × 1200), miniatura de 600 (840) px
const IMG_STD = { obra: [1200, 1800], mini: [600, 840], minLado: 1000 };
async function variantes(src, horizontal) {
  const im = await cargarImg(src);
  const toBlob = (c, tipo, q) => new Promise(ok => c.toBlob(ok, tipo, q));
  const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  const iw = im.naturalWidth, ih = im.naturalHeight, hz = iw > ih * 1.05;
  const [bw, bh] = hz ? [IMG_STD.obra[1], IMG_STD.obra[0]] : IMG_STD.obra;
  const s = Math.min(1, bw / iw, bh / ih);
  const [w1, h1] = [Math.round(iw * s), Math.round(ih * s)]; const [c1, g1] = lienzo(w1, h1); g1.imageSmoothingQuality = "high"; g1.drawImage(im, 0, 0, w1, h1);
  const obra = await toBlob(c1, "image/webp", .84);
  const tw = Math.min(iw, horizontal ? IMG_STD.mini[1] : IMG_STD.mini[0]), th = Math.round(tw * ih / iw); const [c2, g2] = lienzo(tw, th); g2.imageSmoothingQuality = "high"; g2.drawImage(im, 0, 0, tw, th);
  const t = await toBlob(c2, "image/webp", .74);
  return { obra, t, im };
}
async function imagenOG(im, x, horizontal) {
  const W = 1200, H = 630; const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  await document.fonts.load("600 46px Inter");
  g.fillStyle = "#0b0b0b"; g.fillRect(0, 0, W, H);
  const rg = g.createRadialGradient(380, 300, 40, 380, 300, 520); rg.addColorStop(0, "#302c26"); rg.addColorStop(1, "#0b0b0b"); g.fillStyle = rg; g.fillRect(0, 0, W, H);
  const fh = horizontal ? 380 : 470, fw = Math.round(fh * (horizontal ? 65 / 45 : 45 / 65)), x0 = 380 - fw / 2, y0 = (H - fh) / 2;
  g.save(); g.shadowColor = "rgba(0,0,0,.75)"; g.shadowBlur = 40; g.shadowOffsetY = 20; g.fillStyle = "#0e0e0e"; g.fillRect(x0, y0, fw, fh); g.restore();
  const mx = 0, my = 0, iw = fw - 2 * mx, ih = fh - 2 * my, s = Math.max(iw / im.naturalWidth, ih / im.naturalHeight), sw = iw / s, sh = ih / s;
  g.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) / 2, sw, sh, x0 + mx, y0 + my, iw, ih);
  const tx = 720; g.fillStyle = "#96928a"; g.font = "500 20px Inter"; g.fillText("CUADROS FINOS", tx, 150);
  g.fillStyle = "#f3f1ec"; g.font = "600 44px Inter"; let y = 205;
  envolver(g, (x.n || "").toUpperCase(), 440).slice(0, 3).forEach(l => { g.fillText(l, tx, y); y += 54; });
  g.fillStyle = "#96928a"; g.font = "400 24px Inter"; y += 6; envolver(g, x.f || "", 440).slice(0, 3).forEach(l => { g.fillText(l, tx, y); y += 32; });
  const pr = x.q ? null : x.pr || PRECIO_STD(x); if (pr) { g.fillStyle = "#f3f1ec"; g.font = "600 40px Inter"; g.fillText("S/ " + pr, tx, Math.min(y + 50, 520)); }
  g.fillStyle = "#96928a"; g.font = "400 20px Inter"; g.fillText("Hecho en Lima · Envío a todo el Perú", tx, 560);
  return new Promise(ok => c.toBlob(ok, "image/jpeg", .86));
}
async function subir(clave, blob) {
  const r = await fetch("/api/admin/media/" + clave, { method: "PUT", body: blob, headers: { "content-type": blob.type }, credentials: "same-origin" });
  const d = await r.json(); if (!d.ok) throw new Error(d.error || "No se pudo subir la imagen");
}
function vistaPrevia(src, horizontal) {
  const w = (CAT.paredes || {}).sala;
  const marco = `<span class="mp-marco ${horizontal ? "h" : ""}">${src ? `<img src="${esc(src)}" alt="">` : `<span class="mp-vacio">Sin imagen</span>`}</span>`;
  return `<div class="mp"><div class="mp-obra">${marco}</div>${w ? `<div class="mp-pared"><img src="/img/ambiente/${w.img}.webp" alt="">
    <div class="mp-cuadro ${horizontal ? "h" : ""}" style="left:${w.cx}%;top:${w.cy}%;width:${w.cm * (horizontal ? 65 : 45)}%">${src ? `<img src="${esc(src)}" alt="">` : ""}</div><span>Vista a escala real · lienzo de 45 × 65 cm</span></div>` : ""}</div>`;
}
function editorProducto(p, alGuardar) {
  const esNuevo = !p, x0 = p ? { ...p.x } : { n: "", f: "", c: CAT.colecciones[0].id, a: ["sala"], o: "vertical", nw: 1 };
  let imagen = p ? imgDe(x0, false) : null, imagenNueva = null;
  const d = document.createElement("div"); d.className = "drawer";
  const colOpts = CAT.colecciones.map(c => `<option value="${c.id}" ${c.id === x0.c ? "selected" : ""}>${esc(c.nombre)}</option>`).join("");
  const subsDe = c => ((CAT.colecciones.find(k => k.id === c) || {}).subs || []);
  d.innerHTML = `<section role="dialog" aria-modal="true" aria-label="${esNuevo ? "Nuevo cuadro" : esc(x0.n)}" class="ancho">
    <div class="dhead"><div class="fila"><div><h1>${esNuevo ? "Nuevo cuadro" : esc(x0.n)}</h1><p class="muted small">${esNuevo ? "Sube tu imagen o créala con IA, completa los datos y publícalo." : p.estado === "web" ? "Cuadro de la web. Los cambios se publican al instante." : "Estado: " + esc(p.estado)}</p></div><button class="cerrar" aria-label="Cerrar">×</button></div></div>
    <div class="dbody editor">
      <div class="ed-col">
        <div class="sec"><h3>1 · Imagen</h3>
          <div class="seg" id="modo" style="margin-bottom:12px"><button data-m="ia" class="${esNuevo ? "on" : ""}">Crear con IA</button><button data-m="subir" class="${esNuevo ? "" : "on"}">Subir imagen</button></div>
          <div id="m-ia" ${esNuevo ? "" : "hidden"}>
            <div class="f"><span>Estilo</span><div class="seg" id="estilo" role="group" aria-label="Estilo de la imagen">${Object.entries(ESTILOS_IA).map(([k, e], i) => `<button type="button" data-e="${k}" class="${i ? "" : "on"}">${e.n}</button>`).join("")}</div></div>
            <p class="muted small" id="estilo-ayuda" style="margin:4px 0 10px">${ESTILOS_IA.oscuro.ayuda}</p>
            <label class="f"><span>Describe el cuadro</span><textarea id="idea" rows="3" placeholder="${ESTILOS_IA.oscuro.ej}"></textarea></label>
            <label class="check" style="margin:8px 0"><input type="checkbox" id="color"> <span>Con algo de color (tonos tierra)</span></label>
            <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--p" id="gen">✨ Generar 2 opciones</button><button class="btn" id="sugerir">Sugerir nombre y frase</button></div>
            <p class="muted small" id="entendio" hidden></p>
            <div class="opciones" id="opciones"></div>
            <p class="muted small">Usa la IA de Cloudflare. Cada imagen tarda unos segundos. ¿La hiciste en ChatGPT? Descárgala y usa «Subir imagen».</p>
          </div>
          <div id="m-subir" ${esNuevo ? "hidden" : ""}>
            <label class="subir"><input type="file" id="archivo" accept="image/*"><span>${ic("productos")}<b>Elegir imagen</b><small>JPG, PNG o WebP · vertical 2:3 recomendado · mínimo 1000 px de alto</small></span></label>
          </div>
        </div>
        <div class="sec"><h3>2 · Datos</h3>
          <div class="grid2">
            <label class="f" style="grid-column:1/-1"><span>Nombre</span><input id="n" value="${esc(x0.n)}" placeholder="Puma · Andes" maxlength="80"></label>
            <label class="f" style="grid-column:1/-1"><span>Frase corta</span><input id="f" value="${esc(x0.f)}" placeholder="El que cuida la montaña." maxlength="160"></label>
            <label class="f"><span>Colección</span><select id="c">${colOpts}</select></label>
            <label class="f"><span>Subcolección</span><select id="u"></select></label>
            <label class="f"><span>Formato</span><select id="o"><option value="vertical" ${x0.o === "vertical" ? "selected" : ""}>Vertical (30 × 37)</option><option value="horizontal" ${["horizontal", "panoramico"].includes(x0.o) ? "selected" : ""}>Horizontal (37 × 30)</option>${["triptico", "diptico"].includes(x0.o) ? `<option value="${x0.o}" selected>${x0.o === "triptico" ? "Tríptico" : "Díptico"}</option>` : ""}</select></label>
            <label class="f"><span>Precio (vacío = estándar S/ ${PRECIO_STD(x0)})</span><input id="pr" type="number" min="1" value="${x0.pr || ""}" placeholder="${PRECIO_STD(x0)}"></label>
          </div>
          <div style="margin-top:10px"><span class="small" style="font-weight:500;color:var(--fg2)">Va bien en</span>
            <div class="checks">${["sala", "dormitorio", "oficina", "comedor"].map(a => `<label class="check"><input type="checkbox" name="a" value="${a}" ${(x0.a || []).includes(a) ? "checked" : ""}> <span>${a[0].toUpperCase() + a.slice(1)}</span></label>`).join("")}</div></div>
          <div class="checks" style="margin-top:6px"><label class="check"><input type="checkbox" id="t" ${x0.t ? "checked" : ""}> <span>Marcar como «Más pedido»</span></label><label class="check"><input type="checkbox" id="nw" ${x0.nw ? "checked" : ""}> <span>Marcar como «Nuevo»</span></label></div>
          <label class="f" style="margin-top:10px"><span>Descripción para la ficha (opcional)</span><textarea id="dd" rows="3" placeholder="Si lo dejas vacío, se arma sola con la frase, la medida y el precio.">${esc(x0.d || "")}</textarea></label>
        </div>
      </div>
      <div class="ed-col"><div class="sec" style="position:sticky;top:12px"><h3>Vista previa</h3><div id="prev">${vistaPrevia(imagen, ["horizontal", "panoramico"].includes(x0.o))}</div></div></div>
      <div class="guardar">
        <button class="btn btn--p" id="publicar">${p && p.estado !== "borrador" ? "Guardar y publicar" : "Publicar en la web"}</button>
        <button class="btn" id="borrador">Guardar borrador</button>
        ${(() => { const extra = [
          p && p.estado !== "borrador" ? `<a href="/cuadro/${esc(x0.s)}/" target="_blank" rel="noopener">${ic("web")} Ver en la web</a>` : "",
          p && p.estado !== "oculto" && !esNuevo ? `<button type="button" id="ocultar">Ocultar de la web</button>` : "",
          p && p.estado === "oculto" ? `<button type="button" id="mostrar">Volver a mostrar</button>` : "",
          p && p.f && p.estado !== "web" ? `<button type="button" id="restaurar" class="peligro">${p.f.base ? "Deshacer cambios" : "Eliminar cuadro"}</button>` : ""].filter(Boolean);
          return extra.length ? `<details class="menu-mas"><summary class="btn btn--ghost" title="Más acciones" aria-label="Más acciones">${ic("mas")}</summary><div class="menu-lista">${extra.join("")}</div></details>` : ""; })()}
      </div>
    </div></section>`;
  document.body.append(d);
  const cerrar = () => { d.remove(); if (location.hash === "#/productos/nuevo") history.replaceState(null, "", "#/productos"), render(); };
  d.addEventListener("click", e => { if (e.target === d || e.target.closest(".cerrar")) cerrar(); });
  const pintarSubs = () => { const ss = subsDe($("#c", d).value); $("#u", d).innerHTML = ss.length ? ss.map(([k, n]) => `<option value="${k}" ${k === x0.u ? "selected" : ""}>${esc(n)}</option>`).join("") : `<option value="">—</option>`; };
  pintarSubs(); $("#c", d).addEventListener("change", pintarSubs);
  const horiz = () => $("#o", d).value === "horizontal";
  const prev = () => $("#prev", d).innerHTML = vistaPrevia(imagenNueva || imagen, horiz());
  $("#o", d).addEventListener("change", prev);
  $$("#modo button", d).forEach(b => b.addEventListener("click", () => { $$("#modo button", d).forEach(z => z.classList.toggle("on", z === b)); $("#m-ia", d).hidden = b.dataset.m !== "ia"; $("#m-subir", d).hidden = b.dataset.m !== "subir"; }));
  $("#archivo", d).addEventListener("change", e => { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = async () => { imagenNueva = r.result; prev(); const im = await cargarImg(r.result); const lado = Math.min(im.naturalWidth, im.naturalHeight); toast(lado < IMG_STD.minLado ? `⚠️ Imagen chica (${im.naturalWidth}×${im.naturalHeight}): se verá borrosa al ampliar. Lo ideal es 1200×1800.` : "Imagen lista"); }; r.readAsDataURL(f); });
  let estilo = "oscuro";
  const cuantas = () => ESTILOS_IA[estilo].cuantas;
  const textoGen = otras => `✨ Generar ${otras ? "otras " : ""}${cuantas()}${otras ? "" : " opciones"}`;
  $$("#estilo button", d).forEach(b => b.addEventListener("click", () => {
    estilo = b.dataset.e; $$("#estilo button", d).forEach(z => z.classList.toggle("on", z === b));
    $("#estilo-ayuda", d).textContent = ESTILOS_IA[estilo].ayuda; $("#idea", d).placeholder = ESTILOS_IA[estilo].ej;
    const g = $("#gen", d); if (!g.disabled) g.textContent = textoGen(!!$(".opcion", d));
  }));
  $("#gen", d).addEventListener("click", async () => {
    const idea = $("#idea", d).value.trim(); if (!idea) return toast("Describe el cuadro primero");
    const b = $("#gen", d); b.disabled = true; b.textContent = "Entendiendo la idea…";
    const op = $("#opciones", d), en = $("#entendio", d); const n = cuantas();
    op.innerHTML = '<div class="sk"></div>'.repeat(n); en.hidden = true;
    // 1) La IA entiende la idea una vez: la traduce al inglés y separa el texto a escribir y el fondo pedido
    let q = { escena: idea, texto: "", fondo: "" };
    try { q = await api("ia/prompt", { method: "POST", body: { idea } }); }
    catch (e) { if (/cuota/i.test(e.message)) { op.innerHTML = `<p class="err">${esc(e.message)}</p>`; b.disabled = false; b.textContent = textoGen(false); return; } }
    en.innerHTML = `La IA entendió: <i>${esc(q.escena)}</i>${q.texto ? ` · Texto: <b>«${esc(q.texto)}»</b>` : ""}${q.fondo ? ` · Fondo ${esc(q.fondo)}` : ""}`; en.hidden = false;
    if (q.texto && estilo !== "tipografico") toast("Pediste texto: el estilo Tipográfico lo escribe mucho mejor");
    // 2) Las imágenes, en paralelo
    b.textContent = "Generando…";
    const res = await Promise.allSettled(Array.from({ length: n }, () => api("ia/imagen", { method: "POST", body: { idea, escena: q.escena, texto: q.texto, fondo: q.fondo, estilo, color: $("#color", d).checked } })));
    const ok = res.filter(r => r.status === "fulfilled").map(r => r.value.imagen);
    op.innerHTML = ok.length ? ok.map((src, i) => `<button class="opcion" data-i="${i}"><img src="${src}" alt="Opción ${i + 1}"></button>`).join("") : `<p class="err">${esc((res.find(r => r.status === "rejected") || {}).reason?.message || "No se pudo generar")}</p>`;
    $$(".opcion", op).forEach(o => o.addEventListener("click", () => { $$(".opcion", op).forEach(z => z.classList.toggle("on", z === o)); imagenNueva = ok[+o.dataset.i]; prev(); }));
    if (ok.length && !$("#n", d).value.trim()) $("#sugerir", d).click();
    b.disabled = false; b.textContent = textoGen(ok.length > 0);
  });
  $("#sugerir", d).addEventListener("click", async () => {
    const idea = $("#idea", d).value.trim() || $("#n", d).value.trim(); if (!idea) return toast("Escribe la idea o el nombre");
    const b = $("#sugerir", d); b.disabled = true; b.textContent = "Pensando…";
    try { const r = await api("ia/textos", { method: "POST", body: { idea } });
      if (r.nombre) $("#n", d).value = r.nombre; if (r.frase) $("#f", d).value = r.frase;
      if (r.coleccion) { $("#c", d).value = r.coleccion; pintarSubs(); }
      if (r.ambientes && r.ambientes.length) $$('[name="a"]', d).forEach(c => c.checked = r.ambientes.includes(c.value));
      if (r.descripcion && !$("#dd", d).value.trim()) $("#dd", d).value = r.descripcion;
      toast("Textos sugeridos: revísalos y ajústalos");
    } catch (e) { toast(e.message); }
    b.disabled = false; b.textContent = "Sugerir nombre y frase";
  });
  const datos = () => ({ n: $("#n", d).value.trim(), f: $("#f", d).value.trim(), c: $("#c", d).value, u: $("#u", d).value, o: $("#o", d).value,
    pr: $("#pr", d).value ? +$("#pr", d).value : undefined, a: $$('[name="a"]:checked', d).map(c => c.value), t: $("#t", d).checked, nw: $("#nw", d).checked,
    d: $("#dd", d).value.trim(), i: x0.i || !!imagenNueva, m: x0.m, q: x0.q, p: x0.p, k: x0.k });
  async function guardar(estado) {
    const dt = datos();
    if (!dt.n) return toast("Ponle un nombre al cuadro");
    if (esNuevo && !imagenNueva) return toast("Falta la imagen: créala con IA o súbela");
    const btns = $$(".guardar .btn, .guardar .menu-lista button", d); btns.forEach(b => b.disabled = true);
    try {
      let slug = x0.s;
      if (esNuevo) { const r = await api("productos", { method: "POST", body: { nuevo: true, datos: { ...dt, i: 0 }, estado: "borrador" } }); slug = r.slug; }
      if (imagenNueva) {
        toast("Preparando imágenes…");
        const { obra, t, im } = await variantes(imagenNueva, horiz());
        const og = await imagenOG(im, dt, horiz());
        await subir(`${slug}/obra.webp`, obra); await subir(`${slug}/t.webp`, t); await subir(`${slug}/og.jpg`, og);
        dt.m = Date.now().toString(36); dt.i = true;
      }
      await api("productos", { method: "POST", body: { slug, datos: dt, estado } });
      toast(estado === "publicado" ? "¡Publicado! Ya está en la web." : "Borrador guardado");
      cerrar(); if (alGuardar) alGuardar(); else vistaProductos();
    } catch (e) { toast(e.message); btns.forEach(b => b.disabled = false); }
  }
  $("#publicar", d).addEventListener("click", () => guardar("publicado"));
  $("#borrador", d).addEventListener("click", () => guardar("borrador"));
  $("#ocultar", d)?.addEventListener("click", async () => { await api("productos/" + x0.s, { method: "PATCH", body: { estado: "oculto" } }); toast("Oculto de la web"); cerrar(); alGuardar && alGuardar(); });
  $("#mostrar", d)?.addEventListener("click", async () => { await api("productos/" + x0.s, { method: "PATCH", body: { estado: "publicado" } }); toast("Visible otra vez"); cerrar(); alGuardar && alGuardar(); });
  $("#restaurar", d)?.addEventListener("click", async () => { if (!confirm(p.f.base ? "¿Deshacer los cambios y dejarlo como estaba en la web?" : "¿Eliminar este cuadro del panel?")) return;
    await api("productos/" + x0.s, { method: "DELETE" }); toast("Listo"); cerrar(); alGuardar && alGuardar(); });
}

/* ---------- desarrollo: equipo, cuenta e integraciones ---------- */
const topDes = (t, sub) => `<div class="top"><div><h1>Desarrollo</h1><p>${sub}</p></div><button class="btn btn--sm" id="salir">Cerrar sesión</button></div>${pestanas("desarrollo", t)}`;
const bindSalir = () => $("#salir").addEventListener("click", async () => { await api("logout", { method: "POST" }); YO = null; location.hash = ""; render(); });
async function vistaEquipo() {
  const { usuarios } = await api("usuarios");
  shell("desarrollo", `${topDes("equipo", "Quién entra al panel.")}
    <div class="cols"><div class="panel"><h2>Equipo con acceso</h2>
      <table class="tabla">${usuarios.map(u => `<tr><td>${esc(u.nombre || "")}<br><span class="muted small">${esc(u.email)} · ${esc(u.rol === "admin" ? "Administrador" : "Equipo")}</span></td>
        <td class="n">${u.email !== YO.email && YO.rol === "admin" ? `<button class="btn btn--sm" data-del="${esc(u.email)}">Quitar</button>` : ""}</td></tr>`).join("")}</table></div>
      ${YO.rol === "admin" ? `<div class="panel"><h2>Dar acceso</h2><form id="fu" style="display:grid;gap:8px"><input name="nombre" placeholder="Nombre" required><input name="email" type="email" placeholder="correo@ejemplo.com" required>
        <select name="rol"><option value="equipo">Equipo (ventas y logística)</option><option value="admin">Administrador</option></select>
        <button class="btn btn--p">Dar acceso</button><p class="muted small" id="tmp"></p></form></div>` : ""}</div>`);
  bindSalir();
  $$("[data-del]").forEach(b => b.addEventListener("click", async () => { if (confirm("¿Quitar el acceso de " + b.dataset.del + "?")) { await api("usuarios/" + encodeURIComponent(b.dataset.del), { method: "DELETE" }); vistaEquipo(); } }));
  $("#fu")?.addEventListener("submit", async e => {
    e.preventDefault();
    try { const r = await api("usuarios", { method: "POST", body: Object.fromEntries(new FormData(e.target)) });
      $("#tmp").textContent = `Listo. Contraseña temporal: ${r.temporal} — pásasela y que la cambie en Desarrollo → Mi cuenta.`; }
    catch (er) { toast(er.message); }
  });
}
function vistaCuenta() {
  shell("desarrollo", `${topDes("cuenta", `${esc(YO.nombre || "")} · ${esc(YO.email)}`)}
    <div class="panel" style="max-width:480px"><h2>Cambiar mi contraseña</h2><form id="fc" style="display:grid;gap:8px">
      <input name="actual" type="password" placeholder="Contraseña actual" required autocomplete="current-password">
      <input name="nueva" type="password" placeholder="Nueva (mínimo 10 caracteres)" minlength="10" required autocomplete="new-password">
      <button class="btn btn--p">Cambiar</button></form></div>`);
  bindSalir();
  $("#fc").addEventListener("submit", async e => { e.preventDefault(); try { await api("clave", { method: "POST", body: Object.fromEntries(new FormData(e.target)) }); toast("Contraseña cambiada"); e.target.reset(); } catch (er) { toast(er.message); } });
}
async function vistaIntegraciones() {
  shell("desarrollo", `${topDes("integraciones", "Estado del sistema y conexiones.")}<p class="cargando">Revisando…</p>`);
  let r = {}; try { r = await api("sistema"); } catch {}
  const M = (CAT.config && CAT.config.medicion) || {};
  const fila = (ok, t, d) => `<tr><td><span class="luz ${ok === true ? "v" : ok === false ? "r" : "g"}" style="display:inline-block"></span></td><td><b>${t}</b><br><span class="muted small">${d}</span></td></tr>`;
  shell("desarrollo", `${topDes("integraciones", "Estado del sistema y conexiones.")}
    <div class="cols">
      <div class="panel"><h2>Sistema</h2><table class="tabla integ">
        ${fila(!!r.db, "Base de datos", r.db ? `${r.pedidos} pedidos · ${r.productos} cuadros del panel · ${r.eventos} eventos medidos` : "Sin conexión")}
        ${fila(!!r.ia, "IA de Cloudflare", r.ia ? "Imágenes (FLUX) y textos (Llama) disponibles" : "No conectada")}
        ${fila(!!r.sesion, "Sesiones seguras", r.sesion ? "Clave de sesión configurada" : "Falta SESSION_SECRET")}
        ${fila(r.ultimoEvento ? true : null, "Medición propia", r.ultimoEvento ? `Último evento: ${esc(r.ultimoEvento.replace("T", " ").slice(0, 16))}` : "Aún no llegan visitas")}
      </table></div>
      <div class="panel"><h2>Medición externa</h2><table class="tabla integ">
        ${fila(M.ga4 ? true : null, "Google Analytics 4", M.ga4 ? esc(M.ga4) : "Sin ID · se activa al poner el ID")}
        ${fila(M.metaPixel ? true : null, "Meta Pixel", M.metaPixel ? esc(M.metaPixel) : "Sin ID · necesario para anuncios con conversión")}
        ${fila(M.clarity ? true : null, "Microsoft Clarity", M.clarity ? esc(M.clarity) : "Sin ID · grabaciones y mapas de calor")}
      </table><p class="muted small" style="margin-top:8px">Pásame los IDs y los activo; solo cargan con el permiso del visitante.</p></div>
      <div class="panel"><h2>Archivos públicos</h2><table class="tabla integ">
        ${[["/sitemap.xml", "Mapa del sitio (Google)"], ["/feeds/meta.csv", "Catálogo Meta"], ["/feeds/google.xml", "Catálogo Google"], ["/llms.txt", "Guía para buscadores con IA"], ["/robots.txt", "Robots"]].map(([u, t]) => `<tr><td colspan="2"><a href="${u}" target="_blank" rel="noopener">${t}</a><br><span class="muted small">${SITIO}${u}</span></td></tr>`).join("")}
      </table></div>
    </div>`);
  bindSalir();
}

/* ---------- rutas ---------- */
async function render() {
  if (!YO) return arrancar();
  await pulso(true);
  const [, sec, arg] = location.hash.split("/");
  try {
    // enlaces antiguos
    const ANT = { resumen: "#/dashboard", pedidos: "#/ventas", entregas: "#/logistica", ajustes: "#/desarrollo", generador: "#/productos/nuevo" };
    if (ANT[sec]) { history.replaceState(null, "", ANT[sec]); return render(); }
    if (sec === "pedido" && arg) return vistaPedido(arg);
    if (sec === "ventas") return vistaPedidos();
    if (sec === "logistica") return vistaEntregas();
    if (sec === "marketing") { if (arg === "publicaciones") { history.replaceState(null, "", "#/marketing"); return render(); }
      const fm = Object.keys(FORMATOS).find(k => FORMATOS[k].tab === arg);
      return fm === "historia" ? vistaHistorias() : fm ? vistaFormato(fm) : arg === "analisis" ? vistaMarketing() : arg === "kit" ? vistaKit() : arg === "anuncios" ? vistaAnuncios() : vistaContenido(); }
    if (sec === "productos") { if (arg === "nuevo") { if (!$(".prods")) await vistaProductos(); $$(".tabs a").forEach(a => a.classList.toggle("on", a.getAttribute("href") === "#/productos/nuevo")); if (!$(".drawer")) editorProducto(null); return; } return vistaProductos(); }
    if (sec === "desarrollo") return arg === "cuenta" ? vistaCuenta() : arg === "integraciones" ? vistaIntegraciones() : vistaEquipo();
    return vistaResumen();
  } catch (e) { if (YO) app.innerHTML = `<p class="cargando">${esc(e.message)}</p>`; }
}
async function arrancar() {
  try {
    const r = await fetch("/api/admin/estado", { credentials: "same-origin" }).then(r => r.json());
    if (!r.ok) { app.innerHTML = `<p class="cargando">El panel aún no está conectado a la base de datos (${esc(r.error || "")}).</p>`; return; }
    if (r.necesitaSetup) return vistaIngreso(true);
    if (!r.usuario) return vistaIngreso(false);
    YO = r.usuario; await pulso(true); render();
  } catch { app.innerHTML = `<p class="cargando">No se pudo conectar con el servidor.</p>`; }
}
addEventListener("hashchange", () => { $$(".hoja,.visor,.tinder").forEach(d => d.remove()); document.body.style.overflow = ""; if (!location.hash.startsWith("#/pedido/")) $$(".drawer").forEach(d => d.remove()); render(); });
arrancar();
