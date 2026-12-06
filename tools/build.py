#!/usr/bin/env python3
"""Genera el sitio estático de Cuadros Finos a partir de data/catalogo.json.

Uso:  python3 tools/build.py
Crea: index.html, 404.html, cuadro/<slug>/index.html, una página por colección y ambiente,
      data.js, sitemap.xml, robots.txt, llms.txt, llms-full.txt, manifest.webmanifest y _headers.
Para cambiar de dominio, edita config.sitio en data/catalogo.json y vuelve a ejecutarlo.
"""
import datetime, hashlib, html, json, os, re, shutil, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = json.load(open(os.path.join(ROOT, "data", "catalogo.json"), encoding="utf-8"))
C = CAT["config"]
SITE = C["sitio"].rstrip("/")
P = C["precio"]
HOY = datetime.date.today().isoformat()
PRODS = CAT["productos"]
for i, x in enumerate(PRODS):
    x["idx"] = i
BY = {x["s"]: x for x in PRODS}
COLS = CAT["colecciones"]
PORTADA = CAT["portada"]
PAREDES = CAT["paredes"]
COL = {c["id"]: c for c in COLS}
VIRT = CAT["virtuales"]
AMB = CAT["ambientes"]
AMB_BY = {a["id"]: a for a in AMB}

e = lambda s: html.escape(str(s), quote=True)
soles = lambda n: f"S/ {n:,.2f}" if n != int(n) else f"S/ {int(n):,}"


def piezas(x): return 3 if x["o"] == "triptico" else 2 if x["o"] == "diptico" else 1
def es_h(x): return x["o"] in ("horizontal", "panoramico")
def precio(x):
    if x.get("q"): return None
    return P["triptico"] if x["o"] == "triptico" else P["diptico"] if x["o"] == "diptico" else P["pieza"]
def precio_total(x):
    b = precio(x)
    return None if b is None else b + (P["personalizar"] if x.get("p") else 0)
def medida(x):
    if x["o"] == "triptico": return "Tríptico: 3 lienzos de 45 × 65 cm"
    if x["o"] == "diptico": return "Díptico: 2 lienzos de 45 × 65 cm"
    return "Lienzo de 65 × 45 cm (horizontal)" if es_h(x) else "Lienzo de 45 × 65 cm"
def sub_nombre(x):
    for k, n in COL[x["c"]]["subs"]:
        if k == x["u"]: return n
    return ""
def purl(x): return f"/cuadro/{x['s']}/"
def img_main(x): return f"/img/cuadros/{x['s']}.webp" if piezas(x) == 1 else f"/img/cuadros/{x['s']}-1.webp"
def img_og(x): return f"/img/og/{x['s']}.jpg"
def ambientes_txt(x): return ", ".join(a.capitalize() for a in x["a"])
# pts: puntaje del cuadro (1 a 10) ordena dentro de cada grupo; baja: tentativa de baja, al final de las listas
def rank(x):
    return (0 if x.get("t") else 10) + (0 if x.get("nw") else 3) + (0 if x.get("i") else 20) + (15 if x["c"] == "papa" else 0) + (8 if x.get("baja") else 0) + (10 - x.get("pts", 7)) / 5 + x["idx"] / 1000
NUEVOS_TAG_MAX = 8  # la etiqueta «Nuevo» solo en los más recientes (la colección Nuevos los muestra todos)
VFILTRO = {"top": lambda x: x.get("t"), "nuevos": lambda x: x.get("nw"), "personalizados": lambda x: x.get("p")}
NUEVO_TAG = {x["s"] for x in [y for y in PRODS if y.get("nw") and y.get("i") and not y.get("t") and not y.get("baja")][:NUEVOS_TAG_MAX]}


def precio_txt(x):
    if x.get("q"): return "Cotizar"
    return f"Desde {soles(tamanos_lienzo(x)[0]['precio'])}"   # todos los cuadros se venden en lienzo (config.lienzo)


def descripcion(x):
    """Texto natural de cada cuadro (sirve para la ficha, Google y asistentes de IA)."""
    col = COL[x["c"]]
    partes = [f"{x['f']}"]
    ts = tamanos_lienzo(x)
    medidas = ", ".join(f"{t['ancho']} × {t['alto']}" for t in ts[:-1]) + f" y {ts[-1]['ancho']} × {ts[-1]['alto']} cm"
    if x["o"] in ("triptico", "diptico"):
        partes.append(f"{'Tríptico de tres' if x['o'] == 'triptico' else 'Díptico de dos'} lienzos de {medidas} cada uno, con bastidor de madera, listos para colgar.")
    else:
        partes.append(f"Cuadro en lienzo canvas con bastidor de madera, de {medidas} (ancho × alto), hecho a pedido en Lima y listo para colgar.")
    partes.append(f"De la colección {col['nombre']}{(' · ' + sub_nombre(x)) if sub_nombre(x) and len(col['subs']) > 1 else ''}; va bien en {ambientes_txt(x).lower()}.")
    if x.get("p"):
        partes.append(f"Personalizable ({x['p'].lower()}): te enviamos la vista previa por WhatsApp antes de imprimir.")
    t = precio_total(x)
    partes.append("Precio a cotizar por WhatsApp." if t is None else f"Desde {soles(ts[0]['precio'])}. Envío gratis a todo el Perú y en Lima pagas al recibir.")
    return " ".join(partes)


def meta_desc(x):
    t = precio_total(x)
    p = "Cotiza por WhatsApp" if t is None else soles(t)
    s = f"{x['n']}: {x['f']} {medida(x)}, listo para colgar. {p}. Hecho a pedido en Lima, envío gratis a todo el Perú."
    return s if len(s) <= 158 else s[:155].rsplit(" ", 1)[0] + "…"


# ---------- piezas de HTML que replica app.js ----------
def pf(x, lazy=True, thumb=False, scene=False, prog=False):
    """prog: muestra primero la miniatura (ya está en caché si vienes del catálogo) y app.js la cambia por la obra grande (data-full)."""
    ld = ' loading="lazy" decoding="async"' if lazy else ""
    base = "/img/cuadros/t/" if thumb or prog else "/img/cuadros/"
    full = lambda f: f' data-full="/img/cuadros/{f}"' if prog else ""
    n = piezas(x)
    if n > 1:
        inner = "".join(
            f'<span class="pf"><img src="{base}{x["s"]}-{i + 1}.webp"{full(x["s"] + "-" + str(i + 1) + ".webp")} alt="{e(x["n"]) + " (panel " + str(i + 1) + ")" }"{ld}></span>'
            for i in range(n))
        return inner if scene else f'<span class="set">{inner}</span>'
    cls = "pf" + (" pf--h" if es_h(x) else "")
    if not x.get("i"):
        return f'<span class="{cls}"><span class="ph"><b>{e(x["n"])}</b><i>Vista previa<br>por WhatsApp</i></span></span>'
    return f'<span class="{cls}"><img src="{base}{x["s"]}.webp"{full(x["s"] + ".webp")} alt="{e(x["n"])} — cuadro en lienzo"{ld}></span>'


def nombre_html(n):
    """«Tríptico Foco · Disciplina · Ejecución» → «Tríptico Foco» + línea secundaria. Solo en nombres largos con «·»."""
    if len(n) <= 22 or " · " not in n: return e(n)
    a, b = n.split(" · ", 1)
    return f'{e(a)}<span class="t-sub"><span class="sr"> · </span>{e(b)}</span>'


def card(x, mini=False, add=None):
    """Tarjeta del catálogo: obra, nombre y precio (sin etiquetas ni frase, como la galería de referencia). Igual que card() en app.js."""
    add = "" if (x.get("q") or (mini if add is None else not add)) else f'<button class="card__add" data-add="{x["s"]}" aria-label="Agregar a mi selección: {e(x["n"])}">+</button>'
    return (f'<article class="card{"" if mini else " rv"}" data-s="{x["s"]}"><div class="card__stage">{pf(x, thumb=True)}{add}</div>'
            f'<h3>{nombre_html(x["n"])}</h3><span class="card__price">{precio_txt(x)}</span>'
            f'<a class="card__open" href="{purl(x)}" aria-label="Ver {e(x["n"])}"></a></article>')


def thumb(slug):
    x = BY[slug]
    return f"/img/cuadros/t/{slug}.webp" if piezas(x) == 1 else f"/img/cuadros/t/{slug}-1.webp"


def circulos(items, actual="", label="Categorías"):
    """Fila de círculos con foto (categorías), deslizable en el celular. items: [(url, slug de la imagen, nombre)]."""
    def uno(u, sl, n):
        on = u == actual
        # Foto propia del círculo (tools/circulos.py, recortada en lo que representa la categoría); si no hay, la miniatura del cuadro
        f = f"img/circulos/{u.strip('/').replace('/', '-') or 'inicio'}.webp"
        src = f"/{f}?v={ver(f)}" if os.path.exists(os.path.join(ROOT, f)) else thumb(sl)
        return (f'<a class="circ{" is-on" if on else ""}" href="{u}"{" aria-current=" + chr(34) + "page" + chr(34) if on else ""}>'
                f'<span class="circ__img"><img src="{src}" alt="" loading="lazy" width="96" height="96"></span><span class="circ__t">{e(n)}</span></a>')
    return f'<nav class="circs" aria-label="{e(label)}"><div class="circs__row">{"".join(uno(*i) for i in items)}</div></nav>'


def circulos_todos():
    return ([(f'/{c["url"]}/', c["img"], c["nombre"]) for c in COLS]
            + [(f'/{PERS["url"]}/', PERS["img"], "Personalizados")]
            + [(f'/{a["url"]}/', a["img"], a["nombre"]) for a in AMB if a["id"] != "comedor"])


def circulos_pagina(path):
    """En Sala, Oficina y Dormitorio (y sus subcategorías) los círculos son sus subcategorías; en el resto, los temas de la portada."""
    sc = seccion_de(path)
    if sc:
        return circulos([(sc["url"], AMB_BY[sc["id"]]["img"] if sc["id"] in AMB_BY else sc["subs"][0][2], f"Todo {sc['nombre'].lower()}")] + circulos_de(sc["subs"]),
                        actual=path, label=f"Cuadros para {sc['nombre'].lower()}")
    return circulos(circulos_portada(), actual=path)


def cinta():
    """Franja en movimiento bajo la portada (quieta si se prefiere menos movimiento)."""
    msgs = ["Hecho a pedido en Lima", "Envío gratis a todo el Perú", f"Lienzos desde {soles(P['pieza'])}", "Listo para colgar", "En Lima pagas al recibir", "Si llega dañado, se repone"]
    g = '<div class="cinta__g" aria-hidden="true">' + "".join(f"<span>{e(m)}</span>" for m in msgs) + "</div>"
    return f'<div class="cinta"><p class="sr">{e(" · ".join(msgs))}</p><div class="cinta__in">{g}{g}</div></div>'


def vitrina(titulo, bajada, items, href="", n=8, sid="", mas="Ver más"):
    """Rejilla con título centrado y «Ver más», como las vitrinas por tema de la referencia."""
    items = items[:n]
    if not items: return ""
    tid = (sid or re.sub(r"[^a-z]", "", titulo.lower())[:16]) + "T"
    head = (f'<header class="vit__head"><h2 id="{tid}">{e(titulo)}</h2>' + (f"<p>{e(bajada)}</p>" if bajada else "") + "</header>") if titulo else ""
    lab = f'aria-labelledby="{tid}"' if titulo else 'aria-label="Cuadros destacados"'
    sec_id = f' id="{sid}"' if sid else ""
    grid_id = f' id="{sid}Grid"' if sid else ""
    pie = f'<div class="vit__more"><a class="vit__link" href="{href}">{e(mas)}</a></div>' if href else ""
    return (f'\n    <section class="sec vit"{sec_id} {lab}>\n      <div class="wrap">{head}\n'
            f'        <div class="cards cards--vit"{grid_id}>{"".join(card(x) for x in items)}</div>{pie}\n      </div>\n    </section>')


def jsonld(obj): return f'<script type="application/ld+json">{json.dumps(obj, ensure_ascii=False, separators=(",", ":"))}</script>'


def h(path=""): return path if path.startswith("http") else SITE + path


# ---------- recursos con versión (caché larga) ----------
def ver(f):
    return hashlib.md5(open(os.path.join(ROOT, f), "rb").read()).hexdigest()[:8]


ORG = {
    "@type": ["Store", "LocalBusiness"], "@id": h("/#tienda"), "name": C["marca"], "url": h("/"),
    "image": h("/img/og/inicio.jpg"), "logo": h("/img/icon-512.png"),
    "telephone": "+" + C["whatsapp"], "priceRange": f"S/ {P['pieza']} – S/ {P['triptico']}",
    "currenciesAccepted": "PEN", "paymentAccepted": "Yape, Plin, transferencia, tarjeta",
    "address": {"@type": "PostalAddress", "addressLocality": "Lima", "addressRegion": "Lima", "addressCountry": "PE"},
    "areaServed": {"@type": "Country", "name": "Perú"},
    "description": "Cuadros decorativos en lienzo canvas, hechos a pedido en Lima y enviados a todo el Perú. Pedidos por WhatsApp.",
    "contactPoint": {"@type": "ContactPoint", "telephone": "+" + C["whatsapp"], "email": C["correo"], "contactType": "sales", "availableLanguage": "es", "areaServed": "PE"},
    "email": C["correo"],
    "knowsAbout": ["cuadros decorativos", "cuadros en lienzo", "cuadros canvas", "cuadros en blanco y negro", "cuadros personalizados", "decoración de interiores"],
}
# Perfiles oficiales (Instagram, Facebook, TikTok…): config.redes en data/catalogo.json → sameAs (Google une la marca con ellos)
if C.get("redes"): ORG["sameAs"] = [u for u in C["redes"].values() if u] if isinstance(C["redes"], dict) else list(C["redes"])
# Política de devoluciones: solo si el dueño la define en config.devoluciones (no se inventa).
#   {"dias": 7}  → plazo para devolver;  {"dias": 0} → no se aceptan devoluciones (hecho a pedido)
DEVOL = None
if isinstance(C.get("devoluciones"), dict):
    _d = C["devoluciones"].get("dias", 0)
    DEVOL = {"@type": "MerchantReturnPolicy", "applicableCountry": "PE",
             "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow" if _d else "https://schema.org/MerchantReturnNotPermitted"}
    if _d:
        DEVOL.update({"merchantReturnDays": _d, "returnMethod": "https://schema.org/ReturnByMail"})
        # "costo": "FreeReturn" o "ReturnShippingFees" — solo si el dueño lo define
        if C["devoluciones"].get("costo"): DEVOL["returnFees"] = "https://schema.org/" + C["devoluciones"]["costo"]
    ORG["hasMerchantReturnPolicy"] = DEVOL


FUENTES = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@112,300;112,400;112,500&family=Cormorant+Garamond:ital,wght@0,500;1,400;1,500&family=Inter:wght@300;400;500;600&display=swap"


def head(title, desc, path, og_img="/img/og/inicio.jpg", ld=(), preload="", og_type="website", robots="index,follow"):
    t = title if (C["marca"] in title or len(f"{title} | {C['marca']}") > 65) else f"{title} | {C['marca']}"
    return f'''<!doctype html>
<html lang="es-PE">
<head>
  <meta charset="utf-8">
  {f'<meta name="google-site-verification" content="{C["medicion"]["googleVerificacion"]}">' if C.get("medicion", {}).get("googleVerificacion") else ""}
  <script>if(location.hostname==="cuadrosfinos.pages.dev")location.replace("https://cuadrosfinos.plantify.pe"+location.pathname+location.search+location.hash)</script>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>{e(t)}</title>
  <meta name="description" content="{e(desc)}">
  <meta name="robots" content="{robots},max-image-preview:large">
  <link rel="canonical" href="{h(path)}">
  <link rel="alternate" hreflang="es-PE" href="{h(path)}">
  <link rel="alternate" hreflang="es" href="{h(path)}">
  <link rel="alternate" hreflang="x-default" href="{h(path)}">
  <meta name="geo.region" content="PE-LIM"><meta name="geo.placename" content="Lima, Perú">
  <meta property="og:site_name" content="{C['marca']}">
  <meta property="og:locale" content="es_PE">
  <meta property="og:type" content="{og_type}">
  <meta property="og:title" content="{e(title)}">
  <meta property="og:description" content="{e(desc)}">
  <meta property="og:url" content="{h(path)}">
  <meta property="og:image" content="{h(og_img)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="theme-color" content="#0b0b0b">
  <link rel="icon" href="/img/favicon.svg?v={ver('img/favicon.svg')}" type="image/svg+xml">
  <link rel="apple-touch-icon" href="/img/icon-180.png?v={ver('img/icon-180.png')}">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preload" as="style" href="{FUENTES}">
  <link rel="stylesheet" href="{FUENTES}" media="print" onload="this.media='all'"><noscript><link rel="stylesheet" href="{FUENTES}"></noscript>
  <link rel="stylesheet" href="/styles.css?v={ver('styles.css')}">
  {preload}
  {"".join(jsonld(o) for o in ld)}
</head>'''


def n_amb(a): return len([x for x in PRODS if a["id"] in x["a"]])
def n_col(c): return len([x for x in PRODS if x["c"] == c["id"]])
PERS = next(v for v in VIRT if v["id"] == "personalizados")


def nav_menu():
    """Menú: «Por ambiente» y «Por tema» se despliegan (en el celular se ven abiertos, en dos grupos)."""
    li = lambda u, n, k=None: f'<a href="{u}">{e(n)}{f"<small>{k}</small>" if k is not None else ""}</a>'
    tem = "".join(li(f'/{c["url"]}/', c["nombre"], n_col(c)) for c in COLS) + li(f'/{PERS["url"]}/', "Personalizados", len([x for x in PRODS if x.get("p")]))
    dd = lambda i, t, h, links, extra="": (f'<div class="nav__grp"><button class="nav__dd" aria-expanded="false" aria-controls="dd{i}">{t}</button>'
                                         f'<div class="nav__panel nav__panel--{i.lower()}" id="dd{i}"><p class="nav__ph">{h}</p><div class="nav__list">{links}</div>{extra}</div></div>')
    return (f'<button class="nav__search" data-open-search aria-label="Buscar cuadros"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Busca: león, Jesús, abogado…</button>'
            + "".join(dd(sc["id"].capitalize(), sc["nombre"], f"Cuadros para {sc['nombre'].lower()}",
                         "".join(li(u, n) for n, u, _ in sc["subs"]) + li(sc["url"], f"Todo para {sc['nombre'].lower()}")) for sc in secciones())
            + dd("Tem", "Por tema", "¿Qué te gusta?", tem)
            + '<a class="nav__top" href="/cuadros/">Todos los cuadros</a>'
            + '<div class="nav__help"><a href="/#como">Cómo se pide</a><a href="/#faq">Preguntas</a></div>')


def site_nav():
    """Menú del sitio (la ficha del cuadro sigue con nav_menu()): enlaces de texto en línea, como la referencia.
    En el celular se abre con el botón y suma el resto de temas."""
    lnk = lambda u, n, cls="": (f'<a class="{cls}" href="{u}">' if cls else f'<a href="{u}">') + f"{e(n)}</a>"
    secs = secciones()
    def drop(sc):
        # En escritorio, el submenú se abre al pasar el mouse (como Sala · Escritório · Quarto de la referencia); en el celular va abajo, en «Más temas».
        return (f'<div class="nav__drop">{lnk(sc["url"], sc["nombre"], "nav__top")}<div class="nav__sub"><div class="nav__subin">'
                + "".join(lnk(u, n) for n, u, _ in sc["subs"]) + lnk(sc["url"], f"Todo para {sc['nombre'].lower()}", "nav__all") + "</div></div></div>")
    prin = [("/cuadros-religiosos/", "Religiosos"), ("/cuadros-motivacionales/", "Motivacionales"), (f"/{PERS['url']}/", "Personalizados"), ("/cuadros/", "Todos los cuadros")]
    grupos = [(sc["nombre"], [(u, n) for n, u, _ in sc["subs"]]) for sc in secs]
    grupos.append(("Más temas", [(f'/{c["url"]}/', c["nombre"]) for c in COLS if c["url"] not in ("cuadros-religiosos", "cuadros-motivacionales")]
                   + [("/mas-pedidos/", "Más pedidos"), ("/nuevos/", "Nuevos"), ("/regalos/", "Regalos")]))
    return ('<button class="nav__search" data-open-search aria-label="Buscar cuadros"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>Busca: león, Jesús, abogado…</button>'
            + "".join(drop(sc) for sc in secs)
            + "".join(lnk(u, n, "nav__top") for u, n in prin)
            + '<div class="nav__more">' + "".join(f'<p class="nav__ph">{e(t)}</p><div class="nav__list">' + "".join(lnk(u, n) for u, n in ls) + "</div>" for t, ls in grupos) + "</div>"
            + '<div class="nav__help"><a href="/#como">Cómo se pide</a><a href="/#faq">Preguntas</a></div>')


def header(page):
    return f'''<body data-page="{page["tipo"]}"{"".join(f' data-{k}="{e(v)}"' for k, v in page.get("data", {}).items())}>
  <a class="skip" href="#main">Saltar al contenido</a>
  <div class="topbar"><div class="wrap topbar__in"><span>Envío gratis a todo el Perú<span class="topbar__extra"> · En Lima pagas al recibir</span></span><a class="topbar__chip" href="/mas-pedidos/">Más pedidos</a></div></div>
  <header class="nav nav--site" id="nav">
    <div class="wrap nav__in">
      <a href="/" class="brand" aria-label="{C['marca']}, inicio"><img class="brand__logo" src="/img/marca/logo-blanco.svg?v={ver('img/marca/logo-blanco.svg')}" alt="" width="157" height="40"></a>
      <nav class="nav__links nav__links--flat" id="navLinks" aria-label="Principal">{site_nav()}</nav>
      <div class="nav__actions">
        <button class="icon-btn" id="openSearch" aria-label="Buscar cuadro" aria-keyshortcuts="/"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button>
        <button class="icon-btn icon-btn--bag" id="openBag" aria-label="Mi selección" aria-controls="bag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><span class="icon-btn__lbl">Mi selección</span><span class="badge" id="bagCount" hidden>0</span></button>
        <button class="nav__toggle" id="navToggle" aria-label="Abrir menú" aria-expanded="false" aria-controls="navLinks"><span></span><span></span></button>
      </div>
    </div>
  </header>'''


ICONO_RED = {
    "instagram": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
}


def redes_html():
    """Íconos con enlace a los perfiles de config.redes (los que tienen ícono)."""
    r = C.get("redes") or {}
    if not isinstance(r, dict): return ""
    a = "".join(f'<a href="{e(u)}" target="_blank" rel="noopener" aria-label="{C["marca"]} en {k.capitalize()}">{ICONO_RED[k]}</a>' for k, u in r.items() if u and k in ICONO_RED)
    return f'<div class="social">{a}</div>' if a else ""


def footer():
    cols = "".join(f'<a href="/{c["url"]}/">{e(c["nombre"])}</a>' for c in COLS)
    amb = "".join(f'<a href="/{a["url"]}/">Cuadros para {a["nombre"].lower()}</a>' for a in AMB)
    return f'''
  <footer class="footer">
    <div class="wrap footer__grid">
      <div class="footer__brand">
        <a href="/" class="brand"><img class="brand__logo" src="/img/marca/logo-negro.svg?v={ver('img/marca/logo-negro.svg')}" alt="{C['marca']}" width="157" height="40" loading="lazy"></a>
        <p>Cuadros decorativos en lienzo, hechos a pedido en Lima y enviados a todo el Perú.</p>{redes_html()}
      </div>
      <nav aria-label="Dudas"><h2 class="footer__h">Dudas</h2>
        <a href="/#como">Cómo se pide y envíos</a>
        <a href="/#faq">Preguntas frecuentes</a>
        <a href="/guias/que-tamano-de-cuadro-elegir/">Cómo elegir el tamaño</a>
        <a href="/guias/">Guías para decorar</a>
        <a href="#" data-wa="Hola, tengo una consulta sobre los cuadros.">Escríbenos</a>
        <h2 class="footer__h footer__h--2">Programas</h2>
        <a href="/empresas/">Empresas y oficinas</a>
        <a href="/cuadros-para-profesionales/">Por profesión</a>
        <a href="/regalos/">Cuadros para regalar</a>
      </nav>
      <nav aria-label="Colecciones"><h2 class="footer__h">Colecciones</h2>{cols}<a href="/cuadros-personalizados/">Personalizados</a><a href="/mas-pedidos/">Más pedidos</a><a href="/nuevos/">Nuevos</a></nav>
      <nav aria-label="Ideas"><h2 class="footer__h">Ideas</h2>{amb}{"".join(f'<a href="{u}">{e(n)}</a>' for n, u in [("Cuadros de león", "/cuadros-de-leon/"), ("Cuadros de paisajes", "/cuadros-de-paisajes/"), ("Animales con traje", "/cuadros-de-animales-con-traje/"), ("Cuadros infantiles", "/cuadros-infantiles/"), ("Cuadros para parejas", "/cuadros-para-parejas/")])}<a href="/cuadros-de-3-piezas/">Cuadros de 3 piezas</a><a href="/mapa/">Mapas de tu ciudad</a><a href="/tienda-de-cuadros-en-lima/">Tienda de cuadros en Lima</a></nav>
      <div class="footer__sup"><h2 class="footer__h">Atención</h2>
        <a class="footer__c" href="#" data-wa="Hola, quiero hacer un pedido de cuadros."><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1.3-3.9A8 8 0 1 1 8 19z"/></svg><span><small>WhatsApp</small>{C['whatsappVisible']}</span></a>
        <a class="footer__c" href="mailto:{C['correo']}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><span><small>Correo</small>{C['correo']}</span></a>
        <p class="footer__c"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span><small>Taller</small>Lima, Perú · envío gratis a todo el país</span></p>
      </div>
    </div>
    <div class="wrap footer__pay"><h2 class="footer__h">Formas de pago</h2><span class="pay"><b>Yape</b><b>Plin</b><b>Visa</b><b>Mastercard</b><b>Transferencia</b><b>Contra entrega en Lima</b></span></div>
    <div class="wrap footer__legal"><a class="footer__libro" href="/libro-de-reclamaciones/"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h6M8 11h6"/></svg>Libro de Reclamaciones</a><a href="/privacidad/">Política de privacidad</a></div>
    <div class="wrap footer__bottom"><span>© {datetime.date.today().year} {C['marca']} · Cuadros decorativos en lienzo hechos a pedido en Lima</span></div>
  </footer>'''


def room_for(x):
    """Ambiente inicial de la vista en pared según dónde va bien el cuadro."""
    for a in x["a"]:
        if a in PAREDES: return a
    return "estudio" if "oficina" in x["a"] else "sala"


def scene_html(x, room, lazy=True, ident=False, thumb=False):
    """Cuadro colocado a escala sobre una foto real de pared vacía."""
    w = PAREDES[room]
    art = pf(x, lazy=lazy, thumb=thumb, scene=True) if x else ""
    meas = ("" if not x else "3 × (45 × 65 cm)" if x["o"] == "triptico" else "2 × (45 × 65 cm)" if x["o"] == "diptico" else "65 × 45 cm" if es_h(x) else "45 × 65 cm")
    ids = (' id="pScene"', ' id="pSceneBg"', ' id="pSceneArt"', ' id="pMeasure"') if ident else ("", "", "", "")
    ld = ' loading="lazy"' if lazy else ""
    return (f'<div class="scene"{ids[0]} style="--cx:{w["cx"]};--cy:{w["cy"]};--cm:{w["cm"]};--gap:{w["gap"]}">'
            f'<img class="scene__bg"{ids[1]} src="/img/ambiente/{w["img"]}.webp" alt="Pared de {w["nombre"].lower()} con el cuadro a escala"{ld}>'
            f'<div class="scene__art"{ids[2]}>{art}</div><span class="scene__measure"{ids[3]}>{meas}</span></div>')


def fotos(x):
    return list(x.get("fotos") or [])


def views_html(x):
    """Miniaturas: la obra, la vista en pared y las fotos reales."""
    obra = f'/img/cuadros/t/{x["s"]}.webp' if piezas(x) == 1 else f'/img/cuadros/t/{x["s"]}-1.webp'
    thumb_obra = f'<img src="{obra}" alt="" loading="lazy">' if x.get("i") else '<span class="view__ph"></span>'
    out = [f'<button class="view is-on" role="tab" id="tabObra" aria-selected="true" aria-controls="pStage" data-tab="obra">{thumb_obra}<span>Obra</span></button>',
           f'<button class="view" role="tab" id="tabPared" aria-selected="false" aria-controls="pWall" data-tab="pared"><img src="/img/ambiente/t/pared-{room_for(x)}.webp" alt="" loading="lazy"><span>En tu pared</span></button>',
           f'<button class="view view--3d" role="tab" aria-selected="false" aria-controls="p3d" data-tab="3d"><span class="view__3d" aria-hidden="true">3D</span><span>3D · AR</span></button>']
    for f, alt in fotos(x):
        out.append(f'<button class="view" role="tab" aria-selected="false" aria-controls="pPhoto" data-tab="foto" data-src="/img/ambiente/{f}.webp" data-alt="{e(alt)}"><img src="/img/ambiente/t/{f}.webp" alt="" loading="lazy"><span class="sr">{e(alt)}</span></button>')
    return "".join(out)


def set_html(x):
    """En un cuadro suelto que forma parte de un tríptico: «Completa el tríptico». En el tríptico: «Cada uno por separado»."""
    tri = next((t for t in PRODS if x["s"] in t.get("set", [])), None)
    if tri:
        piezas_ = [BY[s] for s in tri["set"]]
        suelto = sum(precio_total(y) for y in piezas_); ahorro = suelto - precio_total(tri)
        thumbs = "".join(f'<span class="pd__set-p">{pf(y, thumb=True)}</span>' for y in piezas_)
        nombres = ", ".join(y["n"].split(" · ")[0] for y in piezas_[:-1]) + " y " + piezas_[-1]["n"].split(" · ")[0]
        return (f'<a class="pd__set" href="{purl(tri)}"><span class="pd__set-art">{thumbs}</span><span class="pd__set-txt"><small>Completa el tríptico</small>'
                f'<b>{e(nombres)} por {soles(precio_total(tri))}</b><span>Los 3 juntos, listos para colgar con su separación →</span></span></a>')
    if x.get("set"):
        links = " · ".join(f'<a href="{purl(BY[s])}">{e(BY[s]["n"])}</a>' for s in x["set"])
        return f'<p class="pd__set-solo">¿Solo uno? Cada cuadro por separado a {soles(P["pieza"])}: {links}</p>'
    return ""


def buybar(x):
    """Barra de compra fija en el celular: aparece cuando los botones principales no están a la vista."""
    add = "" if x.get("q") else '<button class="bb__add" id="bbAdd" type="button" aria-label="Agregar a mi selección">+</button>'
    precio_ = "Cotizar" if precio_total(x) is None else soles(precio_total(x))
    return (f'<div class="bb" id="buyBar" aria-hidden="true"><span class="bb__img">{pf(x, thumb=True)}</span>'
            f'<span class="bb__txt"><b>{e(x["n"])}</b><small>{precio_}</small></span>{add}'
            f'<a class="btn btn--wa bb__wa" id="bbWa" href="{e(wa_url(f"Hola, me interesa el cuadro {x[chr(110)]} ({h(purl(x))})."))}" target="_blank" rel="noopener">{"Cotizar" if x.get("q") else "Pedir por WhatsApp"}</a></div>')


def pd_markup(x=None, page=False, combo=""):
    """Ficha del cuadro. Vacía dentro del diálogo; llena en /cuadro/<slug>/."""
    g = lambda f, d="": f(x) if x else d
    stage = g(lambda x: pf(x, lazy=False, prog=True))
    scene_art = g(lambda x: pf(x, lazy=False, scene=True, prog=True))
    measure = g(lambda x: "3 × (45 × 65 cm)" if x["o"] == "triptico" else "2 × (45 × 65 cm)" if x["o"] == "diptico" else "65 × 45 cm" if es_h(x) else "45 × 65 cm")
    col = g(lambda x: f"Colección {COL[x['c']]['nombre']}" + (f" · {sub_nombre(x)}" if sub_nombre(x) and len(COL[x['c']]['subs']) > 1 else ""))
    price = g(lambda x: "Cotiza por WhatsApp" if precio_total(x) is None else soles(precio_total(x)))
    note = g(lambda x: "Recuerdo de la visita del Papa: precio a consultar." if x.get("q") else
             (f"Incluye personalización (+ {soles(P['personalizar'])}). En lienzo y con envío gratis." if x.get("p") else f"{medida(x)}. Listo para colgar."))
    fields = g(lambda x: "".join(
        f'<label class="field"><span>{e(l)}</span><input name="f{i}" data-label="{e(l)}" placeholder="{e(ph)}"{"" if "opcional" in l.lower() else " required"}></label>'
        for i, (l, ph) in enumerate(x.get("k") or [])))
    title_tag = "h1" if page else "h2"
    desc = g(lambda x: f'<p class="pd__desc">{e(descripcion(x)[len(x["f"]):].strip() if descripcion(x).startswith(x["f"]) else descripcion(x))}</p>') if page else '<p class="pd__desc" id="pDesc" hidden></p>'
    return f'''
    <div class="pd">
      <div class="pd__media">
        <div class="pd__stage" id="pStage" role="tabpanel" aria-labelledby="tabObra">{stage}</div>
        <figure class="pd__photo" id="pPhoto" role="tabpanel" hidden><img id="pPhotoImg" alt=""><figcaption id="pPhotoCap"></figcaption></figure>
        <div class="pd__wall" id="pWall" role="tabpanel" aria-labelledby="tabPared" hidden>
          {scene_html(x, g(lambda x: room_for(x), "sala"), lazy=True, ident=True)}
          <div class="wall-ctrl">
            <div class="seg" id="sceneRoom" role="radiogroup" aria-label="Ambiente">{"".join(f'<button role="radio" aria-checked="{str(k == g(room_for, "sala")).lower()}" data-v="{k}">{e(v["nombre"])}</button>' for k, v in PAREDES.items())}</div>
            <p class="wall-note">Foto real a escala: cada lienzo mide {g(lambda x: "65 × 45" if es_h(x) else "45 × 65", "45 × 65")} cm.</p>
          </div>
        </div>
        <div class="pd__3d" id="p3d" role="tabpanel" aria-label="Cuadro en 3D" hidden>
          <div class="mv-wrap" id="mvWrap"><p class="mv-loading">Cargando el cuadro en 3D…</p></div>
          <p class="wall-note" id="p3dNote">Gíralo con el dedo o el mouse. En el celular, toca <b>Ver en mi pared</b> y apunta la cámara a la pared: aparece a tamaño real.</p>
        </div>
        <button class="zoom-btn" id="pZoom" aria-label="Ampliar imagen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg></button>
        <div class="views" id="pViews" role="tablist" aria-label="Vistas del cuadro">{g(views_html)}</div>
      </div>
      <div class="pd__info">
        <p class="kicker" id="pCol">{e(col)}</p>
        <{title_tag} id="pTitle">{g(lambda x: nombre_html(x["n"]))}</{title_tag}>
        <p class="pd__phrase" id="pPhrase">{e(g(lambda x: x["f"]))}</p>
        <p class="pd__price" id="pPrice">{price}</p>
        <p class="muted small" id="pPriceNote">{e(note)}</p>
        <form class="pd__opt" id="pFields"{"" if (x and x.get("p")) else " hidden"}>
          <p class="label">Personalización <span class="muted">+ {soles(P["personalizar"])}</span></p>
          <div id="pFieldList">{fields}</div>
          <p class="muted small" id="pPersNote">Mira la vista previa mientras escribes. Te mandamos la final por WhatsApp antes de imprimir.</p>
        </form>
        <div class="pd__buy" id="pBuy">
          <button class="btn btn--light btn--block" id="pAdd"{" hidden" if (x and x.get("q")) else ""}>Agregar a mi selección</button>
          <a class="btn btn--wa btn--block" id="pWa" href="{e(wa_url(f"Hola, me interesa el cuadro {x['n']} ({h('/cuadro/' + x['s'] + '/')})." if x else "Hola, quiero hacer un pedido de cuadros."))}" target="_blank" rel="noopener">{"Cotizar por WhatsApp" if (x and x.get("q")) else "Pedir este por WhatsApp"}</a>
        </div>
        <p class="pd__pack" id="pPack"{"" if (x and not x.get("p") and not x.get("pr") and piezas(x) == 1) else " hidden"}><b>Lleva 3 por {soles(P["triptico"])}</b> combinando los que quieras</p>
        <ul class="pd__trust">
          <li id="pEta"><b>Envío gratis</b> · listo en 4 a 6 días hábiles en Lima</li>
          <li><b>Pagas al confirmar</b> · Yape, Plin, transferencia o tarjeta</li>
          <li><b>Si llega dañado, se repone</b> · ¿es regalo? avísanos</li>
        </ul>
        {combo}
        {g(lambda x: set_html(x)) if page else ""}
        <dl class="pd__specs">
          <div><dt>Medida</dt><dd id="pSize">{e(g(medida, "Lienzo de 45 × 65 cm"))}</dd></div>
          <div><dt>Acabado</dt><dd>Lienzo canvas en bastidor de madera, listo para colgar</dd></div>
          <div><dt>Va bien en</dt><dd id="pRooms">{e(g(ambientes_txt))}</dd></div>
          <div><dt>Entrega</dt><dd>{C['entrega']}</dd></div>
          <div><dt>Garantía</dt><dd>Si llega dañado, se repone</dd></div>
        </dl>
        {desc}
        <div class="share" id="pShareBox">
          <p class="label">Compartir este cuadro</p>
          <div class="share__row">
            <a class="share__btn share__btn--wa" id="shWa" href="#" target="_blank" rel="noopener" aria-label="Compartir por WhatsApp"><svg viewBox="0 0 32 32" aria-hidden="true" class="fill"><path d="M16 3C9 3 3.3 8.7 3.3 15.7c0 2.5.7 4.8 2 6.9L3 29l6.6-2.2c2 1.1 4.2 1.7 6.4 1.7 7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.2c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1.3 1.3-3.8-.3-.4a10.4 10.4 0 1 1 9 4.7z"/></svg>WhatsApp</a>
            <a class="share__btn" id="shFb" href="#" target="_blank" rel="noopener" aria-label="Compartir en Facebook"><svg viewBox="0 0 24 24" aria-hidden="true" class="fill"><path d="M13.6 21v-7.4h2.5l.4-3h-2.9V8.8c0-.9.3-1.4 1.5-1.4h1.5V4.7c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.2H8.2v3h2.5V21z"/></svg>Facebook</a>
            <button class="share__btn" id="shCopy" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="1"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg><span>Copiar enlace</span></button>
            <button class="share__btn" id="pShare" type="button" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg>Más</button>
          </div>
        </div>
      </div>
    </div>'''


def overlays(with_product_dialog=False):
    pdlg = f'''
  <dialog class="modal" id="product" aria-labelledby="pTitle">
    <button class="modal__close" data-close aria-label="Cerrar">×</button>
    {pd_markup()}
    <div class="pd__related"><h2 class="kicker">Combinan con este</h2><div class="cards cards--mini" id="pRelated"></div><a class="link-arrow" id="pPage" href="/">Ver la página del cuadro</a></div>
  </dialog>''' if with_product_dialog else ""
    return f'''
  <a class="wa-float" href="#" data-wa="Hola, quiero ayuda con un cuadro." aria-label="Escríbenos por WhatsApp"><svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" class="fill"><path d="M16 3C9 3 3.3 8.7 3.3 15.7c0 2.5.7 4.8 2 6.9L3 29l6.6-2.2c2 1.1 4.2 1.7 6.4 1.7 7 0 12.7-5.7 12.7-12.7S23 3 16 3zm0 23.2c-2 0-4-.6-5.7-1.6l-.4-.2-3.9 1.3 1.3-3.8-.3-.4a10.4 10.4 0 1 1 9 4.7zm5.7-7.8c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-1 1.2-.4.2-.7.1a8.5 8.5 0 0 1-4.2-3.7c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.5 1.1 2.9 1.2 3.1 2.1 3.2 5.1 4.5c1.9.8 2.6.9 3.6.7.6-.1 1.8-.7 2-1.4s.3-1.3.2-1.4l-.5-.3z"/></svg></a>
  {pdlg}
  <aside class="drawer" id="bag" aria-hidden="true" inert>
    <div class="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="bagTitle">
      <header class="drawer__head"><h2 id="bagTitle">Mi selección</h2><button class="modal__close" data-close-bag aria-label="Cerrar selección">×</button></header>
      <div class="drawer__body" id="bagList"></div>
      <footer class="drawer__foot" id="bagFoot" hidden>
        <details class="bag-det" id="bagDet"><summary>Datos de entrega <span class="muted">(opcional)</span></summary>
        <form class="bag-form" id="bagForm" autocomplete="on">
          <label class="field"><span>Distrito o ciudad de entrega</span><input name="lugar" id="bagLugar" placeholder="Ej.: Surco, Lima · Arequipa" autocomplete="address-level2"></label>
          <label class="field"><span>Forma de pago</span><select name="pago" id="bagPago"><option value="">Lo veo por WhatsApp</option><option>Yape</option><option>Plin</option><option>Transferencia</option><option>Tarjeta</option></select></label>
          <label class="check"><input type="checkbox" id="bagRegalo"> <span>Es para regalo</span></label>
        </form>
        </details>
        <div class="bag-total bag-total--dsc" id="bagDsc" hidden><span>Descuento por cantidad</span><strong id="bagDscN"></strong></div>
        <div class="bag-total"><span>Total</span><strong id="bagTotal">S/ 0</strong></div>
        <p class="muted small" id="bagEta">Envío y pago se confirman por WhatsApp. No pagas nada en la web.</p>
        <a class="btn btn--wa btn--block" id="bagWa" href="{e(wa_url("Hola, quiero hacer un pedido de cuadros."))}" target="_blank" rel="noopener">Enviar pedido por WhatsApp</a>
        <button class="link-btn small" id="bagShare">Compartir mi selección</button>
      </footer>
    </div>
    <div class="drawer__scrim" data-close-bag></div>
  </aside>
  <dialog class="modal modal--quiz" id="quiz" aria-labelledby="qTitle">
    <button class="modal__close" data-close aria-label="Cerrar">×</button>
    <div class="quiz"><p class="kicker" id="qStep">Te ayudo a elegir</p><h2 id="qTitle">¿Es para ti o para regalar?</h2><div class="quiz__opts" id="qOpts"></div><div class="quiz__res" id="qRes" hidden></div></div>
  </dialog>
  <dialog class="modal modal--search" id="search" aria-label="Buscar cuadros">
    <form class="search search--big" role="search" action="/" method="get">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <label class="sr" for="sq">Buscar</label><input type="search" id="sq" name="q" placeholder="¿Qué buscas? león, fe, mar, abogado…" autocomplete="off">
    </form>
    <div class="search__res" id="sRes" role="list"></div>
  </dialog>
  <dialog class="zoom" id="zoom" aria-label="Imagen ampliada"><button class="modal__close" data-close aria-label="Cerrar">×</button><div class="zoom__stage" id="zoomStage"><img id="zoomImg" alt=""></div><p class="zoom__hint">Toca la imagen para acercar</p></dialog>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <script src="/data.js?v={ver('data.js')}-2" defer></script>
  <script src="/personaliza.js?v={ver('personaliza.js')}" defer></script>
  <script src="/medicion.js?v={ver('medicion.js')}" defer></script>
  <script src="/app.js?v={ver('app.js')}" defer></script>
</body>
</html>
'''


LIMITE = {"home": 12, "landing": 24}


def chips_tema(items_all, preset_col):
    """Fila «Tema»: las colecciones y Personalizados (Más pedidos y Nuevos solo si la página es esa)."""
    ch = [("", "Todos", len(items_all))] + [(c["id"], c["nombre"], n_col(c)) for c in COLS] + [("personalizados", "Personalizados", len([x for x in PRODS if x.get("p")]))]
    if preset_col in ("top", "nuevos"):
        v = next(v for v in VIRT if v["id"] == preset_col); ch.insert(1, (v["id"], v["nombre"], len([x for x in PRODS if VFILTRO[v["id"]](x)])))
    return "".join(f'<button class="chip" role="tab" data-col="{i}" aria-selected="{"true" if i == preset_col else "false"}">{e(n)}<small>{k}</small></button>' for i, n, k in ch)


FORMATOS = [("", "Todos"), ("v", "Verticales"), ("h", "Horizontales"), ("3", "3 piezas"), ("2", "2 piezas")]
FMT = {"v": lambda x: x["o"] == "vertical", "h": lambda x: x["o"] in ("horizontal", "panoramico"), "3": lambda x: x["o"] == "triptico", "2": lambda x: x["o"] == "diptico"}


def chips_formato(items):
    """Fila «Formato» (como Verticales · Horizontales · 2 y 3 piezas de la referencia). app.js actualiza los conteos."""
    out = ""
    for i, n in FORMATOS:
        k = len(items) if not i else len([x for x in items if FMT[i](x)])
        out += f'<button class="chip{" is-zero" if not k else ""}" data-fmt="{i}" aria-pressed="{"true" if not i else "false"}">{e(n)}<small>{k}</small></button>'
    return out


def catalog_section(title, kicker, items, preset_col="", preset_room="", h_tag="h2", limite=12, lead="", sub=""):
    items = sorted(items, key=rank)
    sugerencias = "".join(f'<a class="pill" href="/{c["url"]}/">{e(c["nombre"])}</a>' for c in COLS[:6])
    cards = "".join(card(x).replace('<article class="card rv"', '<article class="card rv" hidden', 1) if i >= limite else card(x) for i, x in enumerate(items))
    resto = max(0, len(items) - limite)
    cuenta = f"{len(items)} cuadros" if len(items) == len(PRODS) else f"{len(items)} de {len(PRODS)} cuadros"
    return f'''
    <section class="sec" id="catalogo" aria-labelledby="catTitle" data-limite="{limite}">
      <div class="wrap">
        <header class="cat__head"><p class="kicker">{kicker}</p><{h_tag} id="catTitle">{title}</{h_tag}>
          {f'<p class="cat__sub">{e(sub)}</p>' if sub else ""}{f'<p class="cat__lead clamp">{e(lead)}</p>' if lead else ""}<p class="cat__n">{len(items)} cuadros disponibles</p>
          <p class="cat__help">¿Dudas con el tamaño? <a class="u" href="/cuadro/tigre-en-el-agua/" data-tab="pared">Míralo a escala en una pared</a> o <button class="link-btn" data-open-quiz>déjate ayudar a elegir</button>.</p></header>
        <div class="filters">
          <label class="search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span class="sr">Buscar en el catálogo</span><input type="search" id="q" placeholder="Busca: león, Jesús, abogado, Machu Picchu…" autocomplete="off" enterkeyhint="search"></label>
          <div class="filters__more" id="filtersMore">
          <div class="filters__grp"><span class="filters__lbl" id="lblTema">Tema</span><div class="filters__row" id="colFilters" role="tablist" aria-labelledby="lblTema">{chips_tema(PRODS, preset_col)}</div></div>
          <div class="filters__row filters__row--sub" id="subFilters" aria-label="Subtema"></div>
          <div class="filters__grp"><span class="filters__lbl" id="lblFmt">Formato</span><div class="filters__row" id="fmtFilters" role="group" aria-labelledby="lblFmt">{chips_formato(items)}</div></div>
          <button class="btn btn--light btn--sm filters__done" id="filtersDone" type="button">Ver <span id="filtersDoneN">{len(items)}</span> cuadros</button>
          </div>
          <div class="filters__foot">
            <button class="filters__toggle" id="filtersToggle" type="button" aria-expanded="false" aria-controls="filtersMore"><span>Filtrar</span><b id="filtersSum">Todos</b><i aria-hidden="true"></i></button>
            <p class="filters__count" id="count" aria-live="polite">{cuenta}</p>
            <button class="link-btn small" id="resetFilters" hidden>Quitar filtros</button>
            <label class="select select--sm"><span>Ordenar</span><select id="sort"><option value="">Más pedidos</option><option value="nuevo">Nuevos primero</option><option value="precio">Precio: menor a mayor</option><option value="az">A–Z</option></select></label>
          </div>
        </div>
        <div class="cards" id="grid">{cards}</div>
        <noscript><style>#grid .card[hidden]{{display:block!important}}#more{{display:none}}</style></noscript>
        <div class="more"><button class="btn btn--line" id="more"{"" if resto else " hidden"}>Ver más cuadros <small id="moreN">quedan {resto}</small></button></div>
        <div class="empty" id="empty" hidden><p>No encontramos <b id="emptyQ">ese cuadro</b>.</p><p class="muted small">Prueba con un tema:</p><div class="pills pills--center">{sugerencias}</div>
          <p><button class="link-btn" id="clearFilters">Ver todos los cuadros</button> · <a href="#" class="u" data-wa="Hola, busco un cuadro que no encuentro en el catálogo:">pídenos uno a medida por WhatsApp</a></p></div>
      </div>
    </section>'''


def explorar():
    """Bloque de la portada para encontrar el cuadro: buscador, ambientes y temas, todo a la vista."""
    tile = lambda u, src, n, k: f'<a class="tile" href="{u}"><span class="tile__img"><img src="{src}" alt="" loading="lazy" width="56" height="56"></span><span class="tile__txt"><b>{e(n)}</b><small>{k} cuadros</small></span></a>'
    tem = "".join(tile(f'/{c["url"]}/', f'/img/cuadros/t/{c["img"]}.webp', c["nombre"], n_col(c)) for c in COLS)
    return f'''
    <section class="sec explore" id="colecciones" aria-labelledby="expTitle">
      <div class="wrap">
        <header class="sec__head sec__head--stack"><p class="kicker">Encuentra tu cuadro</p><h2 id="expTitle">¿Qué cuadro buscas?</h2></header>
        <button class="explore__search" data-open-search><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><span>Busca: león, Jesús, abogado…</span></button>
        <h3 class="explore__h">¿Qué te gusta?</h3>
        <div class="tiles">{tem}</div>
        <div class="explore__more"><a class="pill" href="/mas-pedidos/">Más pedidos</a><a class="pill" href="/nuevos/">Nuevos</a><a class="pill" href="/{PERS["url"]}/">Personalizados</a><a class="pill" href="/cuadros/">Todos los cuadros</a><button class="pill pill--light" data-open-quiz>Ayúdame a elegir</button></div>
      </div>
    </section>'''


FAQ = [
    ("¿Cuánto cuesta un cuadro en lienzo?", f"Desde {soles(P['pieza'])} el lienzo de 45 × 65 cm y {soles(P['triptico'])} el tríptico de 3 lienzos. También hay 65 × 95 y 95 × 135 cm. Personalizar con nombre, fecha o lugar suma {soles(P['personalizar'])}."),
    ("¿Cuánto demora?", "Se hace a pedido en 4 a 6 días hábiles en Lima. A provincia se suma el tiempo de la agencia. El envío es gratis."),
    ("¿Hacen envíos a provincia?", "Sí, y el envío es gratis a todo el Perú (Arequipa, Trujillo, Cusco, Piura, Chiclayo y más), por agencia y con esquineros. Si llega dañado, se repone."),
    ("¿Cómo se pide?", "Eliges uno o varios cuadros y los pides por WhatsApp; ahí confirmamos la dirección y el pago (Yape, Plin, transferencia o tarjeta). No pagas nada en la web."),
    ("¿Cómo funcionan los personalizados?", "Escribes los datos (apellido, ciudad, fecha) al pedir. Te enviamos la vista previa por WhatsApp y solo imprimimos cuando nos das el OK."),
    ("¿Qué tamaño tiene un cuadro?", "Tres medidas en lienzo: 45 × 65, 65 × 95 y 95 × 135 cm (en los horizontales se giran). El tríptico son 3 lienzos de la medida que elijas."),
    ("¿Hacen pedidos para empresas u oficinas?", "Sí. Escríbenos con la cantidad y el tipo de ambiente y te armamos una propuesta."),
]
if isinstance(C.get("devoluciones"), dict):
    _dd = C["devoluciones"].get("dias", 0)
    FAQ.append(("¿Puedo devolver un cuadro?", f"Sí, tienes {_dd} días desde que lo recibes. Escríbenos por WhatsApp y coordinamos la devolución. Y si llega dañado, se repone." if _dd
                else "Como cada cuadro se hace a pedido, no aceptamos devoluciones; pero si llega dañado, se repone."))


def faq_html(items, h="h2"):
    det = "".join(f'<details{" open" if i == 0 else ""}><summary>{e(q)}</summary><p>{e(a)}</p></details>' for i, (q, a) in enumerate(items))
    return f'''
    <section class="sec" id="faq" aria-labelledby="faqTitle">
      <div class="wrap faq">
        <header class="sec__head sec__head--stack"><p class="kicker">Preguntas frecuentes</p><{h} id="faqTitle">Lo que nos preguntan</{h}>
          <p class="muted">¿Otra duda? <a href="#" class="u" data-wa="Hola, tengo una consulta sobre los cuadros.">Escríbenos por WhatsApp</a>.</p></header>
        <div class="faq__list">{det}</div>
      </div>
    </section>'''


def faq_ld(items):
    return {"@context": "https://schema.org", "@type": "FAQPage",
            "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in items]}


def crumbs_ld(items):
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": n, "item": h(u)} for i, (n, u) in enumerate(items)]}


def crumbs_html(items):
    lis = "".join((f'<li data-i="{i}"><a href="{u}">{e(n)}</a></li>' if i < len(items) - 1 else f'<li data-i="{i}" aria-current="page">{e(n)}</li>') for i, (n, u) in enumerate(items))
    return f'<nav class="crumbs wrap" aria-label="Ruta"><ol>{lis}</ol></nav>'


def itemlist_ld(items, name):
    return {"@context": "https://schema.org", "@type": "ItemList", "name": name, "numberOfItems": len(items),
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": h(purl(x)), "name": x["n"]} for i, x in enumerate(items)]}


def cta():
    return '''
    <section class="cta"><div class="wrap cta__in"><h2>¿No sabes cuál elegir?</h2><p>Si es para tu pared, te armo la combinación y te digo a qué altura colgarla. Si es regalo, te digo cuál según la persona.</p>
      <div class="hero__cta"><button class="btn btn--light" data-open-quiz>Ayúdame a elegir</button><a class="btn btn--line" href="#" data-wa="Hola, quiero ayuda para elegir un cuadro.">Hablar con un asesor</a></div></div></section>'''


def wa_url(msg):
    return f"https://wa.me/{C['whatsapp']}?text={urllib.parse.quote(msg)}"


def wa_links(content):
    """Pone el enlace real de WhatsApp en cada <a data-wa> para que funcione aunque el JavaScript no cargue."""
    def fix(m):
        tag = m.group(0)
        msg = html.unescape(re.search(r'data-wa="([^"]*)"', tag).group(1))
        tag = tag.replace('href="#"', f'href="{e(wa_url(msg))}"', 1)
        if "target=" not in tag:
            tag = tag[:-1] + ' target="_blank" rel="noopener">'
        return tag
    return re.sub(r'<a [^>]*data-wa="[^"]*"[^>]*>', fix, content)


def h1_largo(content):
    """Títulos largos un poco más chicos (h1--l / h1--xl) para que no pasen de 2 líneas. No se aplica a la ficha (pdp.js)."""
    if "/pdp.js" in content: return content
    def fix(m):
        attrs, txt = m.group(1), m.group(2)
        n = len(re.sub(r"<[^>]+>", "", html.unescape(txt)).strip())
        cls = "h1--xl" if n > 37 else "h1--l" if n > 26 else ""
        if not cls: return m.group(0)
        attrs = re.sub(r'class="([^"]*)"', lambda c: f'class="{c.group(1)} {cls}"', attrs, 1) if 'class="' in attrs else attrs + f' class="{cls}"'
        return f"<h1{attrs}>{txt}</h1>"
    return re.sub(r"<h1([^>]*)>(.*?)</h1>", fix, content, flags=re.S)


def write(path, content):
    content = h1_largo(wa_links(content))
    full = os.path.join(ROOT, path.lstrip("/"))
    os.makedirs(os.path.dirname(full), exist_ok=True)
    open(full, "w", encoding="utf-8").write(content)


# ---------- páginas ----------
def resenas_html():
    """Reseñas de clientes reales (data/catalogo.json → "resenas": [{"t": texto, "n": nombre, "l": ciudad, "s": slug opcional, "e": estrellas 1–5 opcional}]).
    Sin reseñas, la sección no aparece."""
    rs = CAT.get("resenas") or []
    if not rs: return ""
    estrellas = lambda r: f'<p class="rev__stars" aria-label="{int(r["e"])} de 5">{"★" * int(r["e"])}</p>' if r.get("e") else ""
    items = "".join(f'<figure class="rev">{estrellas(r)}<blockquote>“{e(r["t"])}”</blockquote>'
                    f'<figcaption><b>{e(r["n"])}</b>{" · " + e(r["l"]) if r.get("l") else ""}'
                    f'{f" · <a href=\"{purl(BY[r[chr(115)]])}\">{e(BY[r[chr(115)]][chr(110)])}</a>" if r.get("s") in BY else ""}</figcaption></figure>' for r in rs[:6])
    return f'''
    <section class="sec sec--tight" id="resenas" aria-labelledby="revTitle"><div class="wrap">
      <header class="sec__head"><div><p class="kicker">Lo que dicen nuestros clientes</p><h2 id="revTitle">Ya cuelgan en sus casas</h2></div></header>
      <div class="revs">{items}</div>
    </div></section>'''


def build_home():
    top = [x for x in sorted(PRODS, key=lambda x: x["idx"]) if x.get("t")] + [x for x in PRODS if x.get("nw") and x.get("i")][:4]
    # Cada foto lleva su propio mensaje (etiqueta, título, bajada y botón) y, si tiene, su versión vertical para celular
    TIT0, SUB0, CTA0 = "Cuadros que dicen quién vive aquí", "Lienzos hechos a mano en Lima", "Ver colección"
    def slide(i, sl):
        src = f'/img/ambiente/{sl["img"]}.webp?v={ver("img/ambiente/" + sl["img"] + ".webp")}'
        mob = f'<source media="(max-width: 700px)" srcset="/img/ambiente/{sl["img_m"]}.webp?v={ver("img/ambiente/" + sl["img_m"] + ".webp")}">' if sl.get("img_m") else ""
        datos = (f' data-pie="{e(sl["pie"])}" data-url="{sl["url"]}" data-tit="{e(sl.get("titulo", TIT0))}" data-sub="{e(sl.get("sub", SUB0))}"'
                 f' data-cta="{e(sl.get("cta", CTA0))}" data-href="{sl.get("href", "/cuadros/")}"')
        img = (f'<img class="hero__slide{" is-on" if i == 0 else ""}" src="{src}" alt="{e(sl["alt"])}" style="--pos:{sl["pos"]}"{datos}'
               f'{" fetchpriority=\"high\"" if i == 0 else " loading=\"lazy\""}>')
        return f'<picture>{mob}{img}</picture>' if mob else img
    slides = "".join(slide(i, sl) for i, sl in enumerate(PORTADA))
    S0 = PORTADA[0]
    dots = "".join(f'<button role="tab" aria-selected="{"true" if i == 0 else "false"}" aria-label="Foto {i + 1}: {e(sl["pie"])}" data-i="{i}"></button>' for i, sl in enumerate(PORTADA))
    ALT_CASA = {"lienzo-sala": "Lienzo El Amor de Cristo sobre el sofá de una sala", "lienzo-oficina": "Lienzo El Amor de Cristo en una oficina",
                "lienzo-consola": "Lienzo El Amor de Cristo sobre una consola con flores", "lienzo-mesa": "Lienzo El Amor de Cristo junto a una mesa auxiliar",
                "lienzo-medidas": "Las tres medidas del lienzo a escala junto a una persona"}
    en_casa = "".join(f'<a class="home-shot rv" href="/cuadro/el-amor-de-cristo/"><img src="/img/ambiente/t/{f}.webp" alt="{e(ALT_CASA.get(f, "Cuadro en lienzo en una casa"))}" loading="lazy"></a>' for f in CAT["enCasa"])
    website = {"@context": "https://schema.org", "@type": "WebSite", "@id": h("/#web"), "name": C["marca"], "url": h("/"), "inLanguage": "es-PE",
               "publisher": {"@id": h("/#tienda")},
               "potentialAction": {"@type": "SearchAction", "target": {"@type": "EntryPoint", "urlTemplate": h("/cuadros/?q={search_term_string}")}, "query-input": "required name=search_term_string"}}
    # Vitrinas por tema (como la referencia: título centrado, rejilla y «Ver más»)
    con_img = [x for x in sorted(PRODS, key=rank) if x.get("i") and not x.get("q")]
    vitrina_top = [x for x in con_img if not x.get("baja")][:20]
    nuevos = [x for x in PRODS if x.get("nw") and x.get("i") and not x.get("baja")]
    de = lambda cid: [x for x in con_img if x["c"] == cid]
    temas = "".join(vitrina(t, b, it, href, sid=sid) for t, b, it, href, sid in [
        ("Cuadros religiosos", "La fe que acompaña la casa: Cristo, la Virgen y los santos en lienzo, para la sala, el comedor o el dormitorio.", de("fe"), "/cuadros-religiosos/", "fe"),
        ("Cuadros motivacionales", "León, águila y lobo: fuerza, disciplina y foco en la pared de la oficina o el despacho.", de("poder"), "/cuadros-motivacionales/", "poder"),
        ("Cuadros de 3 piezas", "Trípticos y dípticos que llenan la pared larga sobre el sofá o detrás del escritorio.", [x for x in con_img if x["o"] in ("triptico", "diptico")], "/cuadros-de-3-piezas/", "piezas"),
        ("Para profesionales", "Para el consultorio, el estudio o el regalo de graduación: la profesión dicha con una obra.", de("oficio"), "/cuadros-para-profesionales/", "oficio"),
        ("Cuadros personalizados", f"Tu ciudad, tu apellido, tu fecha o tu cielo (+ {soles(P['personalizar'])}). Te mandamos la vista previa por WhatsApp antes de imprimir.", [x for x in con_img if x.get("p")], f"/{PERS['url']}/", "personalizados"),
        ("Cuadros abstractos", "Formas, texturas y colores tierra para darle calma y carácter a cualquier pared.", de("abstracto"), "/cuadros-abstractos/", "abstracto"),
        ("Perú y geometría", "Machu Picchu, nuestras ciudades y el cielo: paisajes y trazos para quien quiere algo distinto.", de("lugares") + de("cosmos"), "/cuadros-de-peru-y-ciudades/", "lugares"),
    ])
    # Filas por profesión (en la referencia, una fila deslizable por artista)
    profs = [p for p in json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8"))["profesiones"]]
    filas = ""
    for pr in profs[:6]:
        its = [BY[s] for s in pr["s"] if s in BY and BY[s].get("i")][:8]
        if len(its) < 4: continue
        filas += (f'<div class="fila"><header class="fila__head"><h3>{e(pr["nombre"])}</h3><a class="vit__link" href="/cuadros-para-{pr["id"]}/">Ver todos</a></header>'
                  f'<div class="cards cards--scroll cards--fila">{"".join(card(x) for x in its)}</div></div>')
    seo = ''.join(f'<a href="/{a["url"]}/">cuadros para {a["nombre"].lower()}</a>, ' for a in AMB[:-1]) + f'y <a href="/{AMB[-1]["url"]}/">cuadros para {AMB[-1]["nombre"].lower()}</a>'
    body = f'''
  <main id="main">
    <section class="hero hero--ref" aria-label="Portada">
      <div class="hero__slides" id="heroSlides">{slides}</div>
      <div class="hero__shade" aria-hidden="true"></div>
      <div class="wrap hero__in">
        <div class="hero__copy">
          <a class="hero__cap" id="heroCap" href="{PORTADA[0]["url"]}"><span class="sr">En la foto: </span><b id="heroCapTxt">{e(PORTADA[0]["pie"])}</b></a>
          <p class="hero__title" id="heroTit">{e(S0.get("titulo", TIT0))}</p>
          <p class="hero__sub" id="heroSub">{S0.get("sub", SUB0)}</p>
          <div class="hero__cta"><a href="{S0.get("href", "/cuadros/")}" class="btn btn--light" id="heroCta">{e(S0.get("cta", CTA0))}</a><button type="button" class="btn btn--line" data-open-quiz>Ayúdame a elegir</button></div>
        </div>
        <div class="hero__dots" role="tablist" aria-label="Fotos de portada"{" hidden" if len(PORTADA) < 2 else ""}>{dots}</div>
      </div>
    </section>
    {cinta()}

    <section class="intro" aria-labelledby="introT">
      <div class="wrap">
        <h1 id="introT">Cuadros decorativos en lienzo</h1>
        <p>Hechos a pedido en Lima, listos para colgar y con envío gratis a todo el Perú. ¿No sabes cuál? <button class="link-btn" data-open-quiz>Te ayudamos a elegir</button>.</p>
      </div>
      <div class="wrap">{circulos(circulos_portada())}</div>
    </section>
{vitrina("", "", vitrina_top, "/cuadros/", n=20, sid="top", mas="Ver todos los cuadros")}
{resenas_html()}
    <section class="sec sec--tight" aria-labelledby="wallTitle">
      <div class="wrap">
        <div class="wall-card">
          <div class="wall-card__copy">
            <p class="kicker">Míralo en tu pared · gratis</p><h2 id="wallTitle">Antes de pedir, míralo colgado</h2>
            <p class="clamp">Cada cuadro se coloca a escala real en fotos de una sala, un dormitorio, una oficina y un escritorio. Sin sorpresas al colgarlo: así se ve cada medida.</p>
            <a class="btn btn--light" href="/cuadro/tigre-en-el-agua/" data-tab="pared">Probar con un cuadro</a>
          </div>
          <div class="wall-card__scene" aria-hidden="true"><span class="wall-card__mira"></span>
            {scene_html(BY["triptico-fuerza-vision-lealtad"], "sala", thumb=True)}
          </div>
        </div>
      </div>
    </section>
{vitrina("Nuevos", "Cuadros nuevos en el catálogo: recién salidos del taller, en las tres medidas de lienzo.", nuevos, "/nuevos/", sid="nuevos")}
    <section class="craft craft--dark" id="como" aria-labelledby="craftTitle">
      <div class="wrap craft__grid">
        <div class="craft__copy">
          <p class="kicker">Quién hace tus cuadros</p><h2 id="craftTitle">El taller detrás de tu pared</h2>
          <p class="clamp">No revendemos: imprimimos la obra en lienzo canvas, la tensamos a mano en su bastidor de madera y la protegemos con esquineros para el viaje. Se pide en tres pasos, sin registrarte:</p>
          <ol class="steps steps--compact">
            <li><span>01</span><div><h3>Elige</h3><p>Guarda los que te gusten en tu selección y míralos en tu pared.</p></div></li>
            <li><span>02</span><div><h3>Pide</h3><p>Con pago al recibir en Lima, o por WhatsApp con Yape, Plin, transferencia o tarjeta.</p></div></li>
            <li><span>03</span><div><h3>Recíbelo listo</h3><p>En 4 a 6 días hábiles en Lima, con envío gratis a todo el Perú.</p></div></li>
          </ol>
        </div>
        <div class="craft__media">
          <img class="craft__big rv" src="/img/ambiente/taller.webp" alt="Tensado a mano de un lienzo en su bastidor en el taller" loading="lazy">
          <img class="craft__sm rv" src="/img/lienzo/el-amor-de-cristo/vistas-lateral-trasera.webp" alt="El canto del lienzo y el bastidor de madera, de cerca" loading="lazy">
        </div>
      </div>
      <div class="wrap">
        <div class="spec">
          <div class="spec__item"><strong>3 medidas</strong><span>45 × 65, 65 × 95 y 95 × 135 cm. Vertical u horizontal.</span></div>
          <div class="spec__item"><strong>Lienzo canvas</strong><span>En bastidor de madera, listo para colgar.</span></div>
          <div class="spec__item"><strong>Trípticos</strong><span>3 lienzos iguales con separación, ideal sobre un sofá.</span></div>
          <div class="spec__item"><strong>Garantía</strong><span>Si llega dañado, se repone.</span></div>
        </div>
      </div>
    </section>
{temas}
    <section class="sec filas" aria-labelledby="filasT">
      <div class="wrap">
        <header class="vit__head vit__head--left"><p class="kicker">Por profesión</p><h2 id="filasT">Un cuadro para cada oficio</h2><p>Desliza para ver cada colección.</p></header>
        {filas}
      </div>
    </section>
    <section class="sec sec--tight" aria-labelledby="casaTitle">
      <div class="wrap">
        <header class="vit__head"><h2 id="casaTitle">Así se ven en casa</h2><p>En salas, oficinas y dormitorios.</p></header>
        <div class="home-shots">{en_casa}</div>
      </div>
    </section>

    <section class="sec sec--tight recent" id="recent" hidden aria-labelledby="recentTitle"><div class="wrap">
      <header class="sec__head"><div><p class="kicker">Para retomar</p><h2 id="recentTitle">Vistos recientemente</h2></div><button class="link-btn small" id="recentClear">Borrar historial</button></header>
      <div class="cards cards--scroll" id="recentGrid"></div>
    </div></section>
{faq_html(FAQ)}
    <section class="seo-txt" aria-label="Sobre {C['marca']}">
      <div class="wrap seo-txt__in">
        <h2>Cuadros decorativos en lienzo, hechos en Lima</h2>
        <p>En {C['marca']} cada cuadro se imprime en lienzo canvas y se tensa a mano en un bastidor de madera en nuestro taller de Lima. Llega listo para colgar, en tres medidas (45 × 65, 65 × 95 y 95 × 135 cm), con envío gratis a todo el Perú y, en Lima, pagas al recibir.</p>
        <h2>Cuadros para sala, dormitorio, oficina y comedor</h2>
        <p>Tenemos {seo}. Sobre el sofá funciona un <a href="/cuadros-de-3-piezas/">cuadro de 3 piezas</a>; en el despacho, los <a href="/cuadros-motivacionales/">cuadros motivacionales</a> y los <a href="/cuadros-para-profesionales/">cuadros por profesión</a>; y en el comedor, los <a href="/cuadros-religiosos/">cuadros religiosos</a> como La Última Cena.</p>
        <h2>¿Por qué elegir {C['marca']}?</h2>
        <p>Porque cada cuadro se hace a pedido y lo puedes ver a escala en tu pared antes de pedirlo. Si no sabes qué tamaño elegir, usa la <a href="/guias/que-tamano-de-cuadro-elegir/">calculadora de tamaño</a> o <a href="#" data-wa="Hola, quiero ayuda para elegir un cuadro.">escríbenos por WhatsApp</a> y te armamos la combinación.</p>
      </div>
    </section>
  </main>'''
    page = head(f"{C['marca']} · Cuadros en lienzo en Lima",
                f"{len(PRODS)} cuadros en lienzo, listos para colgar: desde {soles(P['pieza'])}, tríptico {soles(P['triptico'])}. Hechos a pedido en Lima, envío gratis a todo el Perú.",
                "/", ld=[{"@context": "https://schema.org", **ORG}, website, faq_ld(FAQ), itemlist_ld(top, "Los cuadros más pedidos")],
                preload=f'<link rel="preload" as="image" href="/img/ambiente/{PORTADA[0]["img"]}.webp?v={ver("img/ambiente/" + PORTADA[0]["img"] + ".webp")}" fetchpriority="high">')
    write("index.html", page + header({"tipo": "home"}) + body + footer() + overlays())


def build_todos():
    """Catálogo completo en su propia página: buscador, filtros y todos los cuadros (antes vivía al medio de la portada)."""
    path = "/cuadros/"
    crumbs = [("Inicio", "/"), ("Todos los cuadros", path)]
    items = sorted(PRODS, key=rank)
    faqs = [FAQ[0], FAQ[1], FAQ[2], FAQ[3]]
    body = f'''
  <main id="main">
    {crumbs_html(crumbs)}
    <div class="wrap">{circulos(circulos_portada())}</div>
{catalog_section("Todos los cuadros", "Catálogo completo", PRODS, h_tag="h1", limite=LIMITE["landing"], lead="Cuadros en lienzo para la sala, el despacho y el dormitorio. Hechos a pedido en Lima y listos para colgar.")}
{faq_html(faqs)}
  </main>'''
    desc = (f"Cuadros en lienzo: animales, religiosos, abstractos, Perú y personalizados. "
            f"Desde {soles(P['pieza'])}, tríptico {soles(P['triptico'])}. Envío gratis a todo el Perú.")
    ld = [crumbs_ld(crumbs), {"@context": "https://schema.org", "@type": "CollectionPage", "name": "Todos los cuadros", "url": h(path), "description": desc,
                              "isPartOf": {"@id": h("/#web")}, "about": {"@id": h("/#tienda")}}, itemlist_ld(items, "Todos los cuadros"), faq_ld(faqs)]
    page = head(f"Todos los cuadros en lienzo · {C['marca']}", desc, path, ld=ld)
    write(path + "index.html", page + header({"tipo": "todos"}) + body + footer() + overlays())
    return path


# ---------- cruces ambiente × tema (páginas en build_mas.py; aquí se definen para enlazarlas desde las colecciones) ----------
SLUG_COL = {"poder": "motivacionales", "fe": "religiosos", "abstracto": "abstractos", "botanico": "botanicos", "lugares": "peru-y-ciudades", "cosmos": "geometria-sagrada", "oficio": "profesionales"}


def busquedas():
    """Búsquedas frecuentes y categorías por tema. Sus cuadros: la lista "s" (curada) más los que llevan su id en "g" (grupos del catálogo)."""
    out = []
    for b in json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8")).get("busquedas", []):
        extra = [x["s"] for x in sorted(PRODS, key=rank) if b["id"] in x.get("g", []) and x["s"] not in b["s"] and x.get("i")]
        out.append({**b, "s": [s_ for s_ in b["s"] if s_ in BY] + extra})
    return out


_VECES = {}


def veces(slug):
    """En cuántas categorías (búsquedas por tema y profesiones) está un cuadro."""
    if not _VECES:
        D = json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8"))
        for lst in [b["s"] for b in busquedas()] + [p["s"] for p in D["profesiones"]]:
            for s_ in set(lst): _VECES[s_] = _VECES.get(s_, 0) + 1
        _VECES["_"] = 0
    return _VECES.get(slug, 0)


def propios_primero(items):
    """Que cada categoría abra con sus cuadros propios: los que están en pocas categorías van primero
    (en su orden), los comodines que se repiten en muchas (Horizonte, Olivo…) van al final."""
    return sorted(items, key=lambda x: veces(x["s"]) > 4)


def hermanas_html(path):
    """Bloque de texto con enlaces a las demás categorías del mismo ambiente (como el texto SEO de la referencia)."""
    sc = seccion_de(path)
    if not sc: return ""
    otras = [(n, u) for n, u, _ in sc["subs"] if u != path]
    nom = lambda n: n if n.startswith(("León", "Papa")) else n[0].lower() + n[1:]
    links = ", ".join(f'<a class="u" href="{u}">{e(nom(n))}</a>' for n, u in otras[:-1]) + f' y <a class="u" href="{otras[-1][1]}">{e(nom(otras[-1][0]))}</a>'
    return (f'<h2 class="sub-h">Más cuadros para {e(sc["nombre"].lower())}</h2>'
            f'<p class="lead-txt">En <a class="u" href="{sc["url"]}">cuadros para {e(sc["nombre"].lower())}</a> también encuentras {links}. '
            f'Todos en lienzo, hechos a pedido en Lima y con envío gratis a todo el Perú.</p>')


def secciones():
    """Menú por ambiente (Sala / Oficina / Dormitorio) con sus subcategorías, como Sala · Escritório · Quarto de la referencia."""
    return json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8")).get("secciones", [])


def circulos_de(lista):
    """[[nombre, url, slug]] de data/crecimiento.json → [(url, slug, nombre)] para circulos(); omite las de cuadros sin foto."""
    return [(u, sl, n) for n, u, sl in lista if sl in BY and BY[sl].get("i")]


def circulos_portada():
    D = json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8"))
    return circulos_de(D["circulosPortada"]) if D.get("circulosPortada") else circulos_todos()


def seccion_de(path):
    """La sección (Sala, Oficina, Dormitorio) a la que pertenece una página, o None."""
    for sc in secciones():
        if sc["url"] == path or any(u == path for _, u, _ in sc["subs"]): return sc
    return None


def cruces():
    """[(ambiente, colección, path, h1, cuadros)] con al menos 4 cuadros con foto."""
    out = []
    for a in AMB:
        for c in COLS:
            if c["id"] not in SLUG_COL: continue
            items = sorted([x for x in PRODS if x["c"] == c["id"] and a["id"] in x["a"] and x.get("i")], key=rank)
            if len(items) < 4: continue
            h1 = f"{c['h1Corto'] if c.get('h1Corto') else c['nombre']} para {a['nombre'].lower()}"
            out.append((a, c, f"/{a['url']}/{SLUG_COL[c['id']]}/", h1[0].upper() + h1[1:], items))
    return out


def landing(kind, obj, items):
    path = f"/{obj['url']}/"
    crumbs = [("Inicio", "/"), (obj.get("h1Corto") or obj["h1"], path)]
    preset = {"col": obj["id"]} if kind in ("col", "virt") else {"room": obj["id"]}
    n = len(items)
    con_precio = [x for x in items if precio(x)]
    rango = f"desde {soles(min(precio(x) for x in con_precio))}" if con_precio else "a cotizar"
    ejemplos = ", ".join(x["n"] for x in sorted(items, key=rank)[:4])
    intro = (f"{n} cuadros en lienzo, {rango}, hechos a pedido en Lima en 4 a 6 días hábiles y enviados a todo el Perú. "
             f"Entre los más pedidos: {ejemplos}. Puedes verlos a escala en tu pared antes de pedir y armar tu selección para pedirla en un solo WhatsApp.")
    otros = [c for c in COLS if c["id"] != obj["id"]][:8]
    links = "".join(f'<a class="pill" href="/{c["url"]}/">{e(c["nombre"])}</a>' for c in otros) + \
            "".join(f'<a class="pill" href="/{a["url"]}/">Para {a["nombre"].lower()}</a>' for a in AMB if a["id"] != obj["id"])
    # Enlaces a las páginas más específicas (cruces y profesiones): sin ellos quedan casi huérfanas para Google
    cr = [(f"{c['nombre']} para {a['nombre'].lower()}", u)
          for a, c, u, _, _ in cruces() if (kind == "amb" and a["id"] == obj["id"]) or (kind == "col" and c["id"] == obj["id"])]
    cr += [(b["nombre"], f"/{b['id']}/") for b in busquedas() if obj["id"] in b.get("en", [])]
    if obj["id"] in ("oficio", "oficina"):
        cr += [(f"Para {t['n'].lower()}", t["url"]) for t in etiquetas()[0]["para"]]
    especificos = ('<h2 class="sub-h">Más específico</h2><div class="pills">' + "".join(f'<a class="pill" href="{u}">{e(n)}</a>' for n, u in cr) + "</div>") if cr else ""
    faqs = [FAQ[0], FAQ[1], FAQ[2], FAQ[3]]
    if kind == "virt" and obj["id"] == "personalizados": faqs = [FAQ[4]] + faqs
    h1 = e(obj["h1Corto"]) if obj.get("h1Corto") else e(obj["h1"])
    body = f'''
  <main id="main">
    {crumbs_html(crumbs)}
    <div class="wrap">{circulos_pagina(path)}</div>
{catalog_section(h1, obj.get("titulo") or obj["nombre"], items, preset_col=preset.get("col", ""), preset_room=preset.get("room", ""), h_tag="h1", limite=LIMITE["landing"], lead=obj["bajada"], sub=obj.get("h1Sub", ""))}
    <section class="sec sec--alt"><div class="wrap"><p class="lhero__intro clamp">{e(intro)}</p>{hermanas_html(path)}{especificos}<h2 class="sub-h">Sigue explorando</h2><div class="pills">{links}</div></div></section>
{faq_html(faqs)}
  </main>'''
    ld = [crumbs_ld(crumbs), {"@context": "https://schema.org", "@type": "CollectionPage", "name": obj["h1"], "url": h(path), "description": obj["seoDesc"],
                              "isPartOf": {"@id": h("/#web")}, "about": {"@id": h("/#tienda")}}, itemlist_ld(sorted(items, key=rank), obj["h1"]), faq_ld(faqs)]
    page = head(obj["seoTitle"], obj["seoDesc"], path, og_img=img_og(BY[obj["img"]]), ld=ld)
    html_ = page + header({"tipo": "landing", "data": preset}) + body + footer() + overlays()
    write(path + "index.html", html_)
    return path


def oferta(path, precio_):
    """Offer completa (precio, envío gratis a todo el Perú con plazos, vendedor y, si existe, la política de devolución)."""
    o = {"@type": "Offer", "url": h(path), "priceCurrency": "PEN", "price": str(precio_), "availability": "https://schema.org/InStock",
         "itemCondition": "https://schema.org/NewCondition", "seller": {"@id": h("/#tienda")},
         "priceValidUntil": f"{datetime.date.today().year + 1}-12-31",
         "shippingDetails": {"@type": "OfferShippingDetails", "shippingRate": {"@type": "MonetaryAmount", "value": "0", "currency": "PEN"}, "shippingDestination": {"@type": "DefinedRegion", "addressCountry": "PE"},
                             "deliveryTime": {"@type": "ShippingDeliveryTime",
                                              "handlingTime": {"@type": "QuantitativeValue", "minValue": 4, "maxValue": 6, "unitCode": "DAY"},
                                              "transitTime": {"@type": "QuantitativeValue", "minValue": 0, "maxValue": 4, "unitCode": "DAY"}}}}
    if DEVOL: o["hasMerchantReturnPolicy"] = DEVOL
    return o


# ---------- Ficha de cada cuadro: la página del lienzo (tools/ficha.html + pdp.css + pdp.js) ----------
LZ = C["lienzo"]


def tamanos_lienzo(x):
    """Medidas y precios en lienzo (config.lienzo). Igual que tamanosDe() en pdp.js."""
    hz = es_h(x)
    k = "triptico" if x["o"] == "triptico" else "diptico" if x["o"] == "diptico" else "precio"
    extra = LZ["personalizar"] if x.get("p") else 0
    out = []
    for z in LZ["tamanos"]:
        an, al = (z["largo"], z["corto"]) if hz else (z["corto"], z["largo"])
        pr = round(z[k] + extra, 2)
        antes = z["antes"] + extra * 2 if k == "precio" else round(pr * 2)
        out.append({"id": f"{an}x{al}", "nombre": z["nombre"], "ancho": an, "alto": al, "precio": pr, "antes": round(antes, 2), "popular": bool(z.get("popular"))})
    return out


def s2(n): return soles(n)
def med(t): return f"{t['ancho']} x {t['alto']} cm"
ARTICULO = {"sala": "la sala", "dormitorio": "el dormitorio", "oficina": "la oficina", "comedor": "el comedor"}


def nombre_lienzo(x):
    tipo = "TRÍPTICO" if x["o"] == "triptico" else "DÍPTICO" if x["o"] == "diptico" else "CUADRO"
    return f"{tipo} {re.sub(r'^(tríptico|díptico)\s+', '', x['n'], flags=re.I).upper()} EN LIENZO"


def build_product(x, robots="index,follow"):
    path = purl(x)
    col = COL[x["c"]]
    lz = x.get("lz", {})
    ts = tamanos_lienzo(x)
    t0 = next((t for t in ts if t["popular"]), ts[0])
    n = piezas(x)
    obras = [f"/img/cuadros/{x['s']}-{i + 1}.webp" for i in range(n)] if n > 1 else [lz.get("obra") or f"/img/cuadros/{x['s']}.webp"]
    fotos = lz.get("fotos", [])
    principal = lz.get("principal", "")
    crumbs = [("Inicio", "/"), (col["nombre"], f"/{col['url']}/"), (x["n"], path)]
    # Primera foto de la galería ya en el HTML (es lo primero que se pinta al llegar del anuncio)
    ar = f"{ts[0]['ancho']}/{ts[0]['alto']}"
    lienzo1 = lambda u: f'<div class="canvas" style="--art:url(&quot;{u}&quot;);--ar:{ar}"><div class="canvas__face"></div><div class="canvas__edge"></div></div>'
    if fotos:
        slide1 = f'<div class="slide slide--foto foto--contain" role="group" aria-label="1 de {len(fotos) + 2}"><img src="{principal}" alt="{e(nombre_lienzo(x))}"></div>'
        nslides = len(fotos) + 2
    else:
        inner = f'<div class="cset">{"".join(lienzo1(u) for u in obras)}</div>' if n > 1 else lienzo1(obras[0])
        slide1 = f'<div class="slide slide--lienzo" role="group" aria-label="1 de 6">{inner}</div>'
        nslides = 6
    opts = "".join(f'<button role="radio" aria-checked="{"true" if t is t0 else "false"}" data-id="{t["id"]}"><span>{med(t)}</span><small>{s2(t["precio"])}</small></button>' for t in ts)
    tipo = "Tríptico: 3 lienzos de" if x["o"] == "triptico" else "Díptico: 2 lienzos de" if x["o"] == "diptico" else ""
    m0 = med(t0).replace(" x ", " × ")
    pnote = f"{tipo} {m0} (ancho × alto). Listos para colgar." if tipo else f"{m0} (ancho × alto), lienzo {'horizontal' if es_h(x) else 'vertical'}. Listo para colgar."
    campos = x.get("k") or []
    pers = ""
    if x.get("p"):
        fs = "".join(f'<label class="pz__f"><span>{e(k)}</span><input data-label="{e(k)}" placeholder="{e(ph)}" autocomplete="off"{" data-opc=\"1\"" if "opcional" in k.lower() else ""}></label>' for k, ph in campos)
        pers = f'<div class="pz" id="pers"><p class="pz__t">Personalízalo</p>{fs}<p class="pz__nota" id="pzNota">Te enviamos la vista previa por WhatsApp antes de imprimir.</p><datalist id="pzSug"></datalist></div>'
    # Descripción: lo propio del cuadro + «Para tu hogar»
    cap = lz.get("cap") or (x.get("d") or f"De la colección {col['nombre']}{(' · ' + sub_nombre(x)) if sub_nombre(x) and len(col['subs']) > 1 else ''}. Impreso en lienzo canvas de algodón y montado en bastidor de madera.")
    verso = f'\n          <p class="verse"><b>{e(lz["verso"][0])}</b>: {e(lz["verso"][1])}</p>' if lz.get("verso") else ""
    lugares = [ARTICULO.get(a, a) for a in x["a"]] or ["la sala"]
    luce = lugares[0] if len(lugares) == 1 else ", ".join(lugares[:-1]) + " o " + lugares[-1]
    descmid = f'<p class="cap">{e(cap)}</p>{verso}\n          <h2>Para tu hogar</h2>\n          <p>Luce en {luce}.</p>'
    # Datos para pdp.js
    pdp = {"slug": x["s"], "nombre": nombre_lienzo(x), "titulo": x["n"], "frase": x["f"], "corto": nombre_lienzo(x).replace(" EN LIENZO", ""),
           "obra": obras[0], "thumb": f"/img/cuadros/t/{x['s']}.webp" if n == 1 else f"/img/cuadros/t/{x['s']}-1.webp",
           "detalle": lz.get("detalle", "40% 30%"), "o": x["o"], "c": x["c"], "u": x.get("u", ""), "a": x["a"],
           "tamanos": ts, "stock": LZ.get("stock", ""), "oferta": LZ.get("oferta", []),
           "img": {k: lz[k] for k in ("principal", "medidas", "vistas", "pared") if lz.get(k)}, "fotos": fotos, "paredes": PAREDES, "trasera": LZ.get("trasera", "")}
    if n > 1: pdp["obras"] = obras
    if lz.get("vendidos"): pdp["vendidos"] = lz["vendidos"]
    if x.get("p"): pdp["campos"] = campos
    # Google: un Product con una oferta por tamaño
    prod = {"@context": "https://schema.org", "@type": "Product", "name": f"{x['n']} en lienzo", "description": f"{x['f']} {cap}", "sku": x["s"], "mpn": x["s"],
            "url": h(path), "category": f"Cuadros decorativos > {col['nombre']}", "brand": {"@type": "Brand", "name": C["marca"]},
            "material": "Lienzo canvas de algodón con bastidor de madera", "size": ", ".join(med(t) for t in ts),
            "image": [h(u) for u in ([principal] if principal else []) + obras] + [h(img_og(x))],
            "offers": [dict(oferta(path, t["precio"]), name=med(t), sku=f"{x['s']}-{t['id']}") for t in ts]}
    desde = s2(ts[0]["precio"])
    medidas_txt = ", ".join(med(t) for t in ts[:-1]) + " y " + med(ts[-1])
    desc = f"{x['n']}: {x['f']} En lienzo desde {desde}, medidas {medidas_txt} (ancho x alto). Envío gratis a todo el Perú y en Lima pagas al recibir."
    if len(desc) > 158: desc = desc[:155].rsplit(" ", 1)[0] + "…"
    m = C["marca"]
    pre = "" if x["o"] in ("triptico", "diptico") else "Cuadro "
    title = next((t for t in [f"{pre}{x['n']} en lienzo – {m}", f"{x['n']} en lienzo – {m}", f"{x['n']} – {m}"] if len(t) <= 65), f"{x['n']} – {m}")
    preload = principal or obras[0]
    verif = C.get("medicion", {}).get("googleVerificacion")
    rep = {
        "verif": f'<meta name="google-site-verification" content="{verif}">' if verif else "",
        "title": e(title), "desc": e(desc), "robots": robots, "url": h(path),
        "ogtitle": e(nombre_lienzo(x)), "ogdesc": e(f"{x['f']} Lienzo desde {desde}, envío gratis a todo el Perú y en Lima pagas al recibir."),
        "og": h(img_og(x)), "vfav": ver("img/favicon.svg"),
        "preload": f'<link rel="preload" as="image" href="{preload}" fetchpriority="high">',
        "css": open(os.path.join(ROOT, "pdp.css"), encoding="utf-8").read().split("\n", 1)[1].rstrip("\n"),
        "ld": "\n  ".join(jsonld(o) for o in [prod, crumbs_ld(crumbs)]),
        "slug": x["s"], "vlogo": ver("img/marca/logo-blanco.svg"), "nav": nav_menu(),
        "slide1": slide1, "nslides": str(nslides),
        "proof": e(f"Colección {col['nombre']} · Lienzo"), "h1": e(x["n"]), "frase": e(x["f"]),
        "pnow": s2(t0["precio"]).replace(".00", ""), "pwas": s2(t0["antes"]).replace(".00", ""), "pbadge": f"-{round((1 - t0['precio'] / t0['antes']) * 100)}%",
        "pnote": e(pnote), "optsel": med(t0), "opts": opts, "pers": pers, "pnow2": s2(t0["precio"]),
        "descmid": descmid,
        "personaliza": f'<script src="/personaliza.js?v={ver("personaliza.js")}" defer></script>\n  ' if x.get("p") else "",
        "pdp": json.dumps(pdp, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/"),
        "vdata": ver("data.js"), "vmed": ver("medicion.js"), "vjs": ver("pdp.js"),
    }
    page = FICHA.split("\n", 1)[1]
    page = re.sub(r"\{\{(\w+)\}\}", lambda mm: rep[mm.group(1)], page)
    write(path + "index.html", page)
    return path


FICHA = open(os.path.join(ROOT, "tools", "ficha.html"), encoding="utf-8").read()


def build_404():
    top = [x for x in PRODS if x.get("t")][:8]
    body = f'''
  <main id="main" class="nf">
    <div class="wrap">
      <p class="kicker">Error 404</p><h1>Este cuadro ya no cuelga aquí</h1>
      <p class="hero__lead">La página que buscas no existe o cambió de lugar. Busca otro cuadro o mira los más pedidos.</p>
      <div class="hero__cta"><a class="btn btn--light" href="/cuadros/">Ver todos los cuadros</a><button class="btn btn--line" id="nfSearch">Buscar</button></div>
      <h2 class="kicker" style="margin-top:56px">Los más pedidos</h2><div class="cards">{"".join(card(x) for x in top)}</div>
    </div>
  </main>'''
    write("404.html", head("Página no encontrada", "La página no existe. Mira los cuadros más pedidos de Cuadros Finos.", "/404", robots="noindex,follow") + header({"tipo": "404"}) + body + footer() + overlays())


_ETQ = []


def etiquetas():
    """Etiquetas internas «para quién» y «regalo para…» (de data/crecimiento.json). No son filtros visibles:
    alimentan el buscador, las sugerencias de la ficha y llevan a la página corta de cada búsqueda."""
    if _ETQ: return _ETQ[0]
    D = json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8"))
    para = [{"id": p["id"], "n": p["nombre"], "h1": p["h1"], "kw": p["kw"], "url": f"/cuadros-para-{p['id']}/", "s": p["s"]} for p in D["profesiones"]]
    reg = [{"id": o["id"], "n": o["nombre"], "h1": o["h1"], "kw": "regalo regalar " + o["nombre"].lower() + " " + o.get("kw", ""), "url": f"/regalos/{o['id']}/", "s": o["s"]} for o in D["ocasiones"]]
    tem = [{"id": b["id"], "n": b["nombre"], "h1": b["h1"], "kw": b["kw"], "url": f"/{b['id']}/", "s": b["s"]} for b in busquedas() if b.get("kw")]
    por = {}
    for k, lst in (("pa", para), ("oc", reg), ("te", tem)):
        for t in lst:
            for s in t["s"]: por.setdefault(s, {}).setdefault(k, []).append(t["id"])
    _ETQ.append(({"para": [{k: v for k, v in t.items() if k != "s"} for t in para], "regalos": [{k: v for k, v in t.items() if k != "s"} for t in reg], "temas": [{k: v for k, v in t.items() if k != "s"} for t in tem]}, por))
    return _ETQ[0]


def build_data_js():
    et, por = etiquetas()
    out = {"config": C, "colecciones": COLS, "virtuales": VIRT, "ambientes": AMB, "paredes": PAREDES, "etiquetas": et,
           "productos": [{**{k: v for k, v in x.items() if k != "idx"}, **por.get(x["s"], {})} for x in PRODS]}
    write("data.js", "/* Generado por tools/build.py desde data/catalogo.json: no editar a mano. */\nwindow.CATALOGO=" + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")


LLMS_MAS = []  # secciones extra de llms.txt (las arma build_mas.py)


def lastmods(paths):
    """Fecha real de último cambio de cada página: se guarda una huella del HTML (sin versiones ?v= ni el año)
    en data/lastmod.json y la fecha solo avanza cuando el contenido cambia. Google ignora lastmod si siempre es «hoy»."""
    f = os.path.join(ROOT, "data", "lastmod.json")
    try: prev = json.load(open(f, encoding="utf-8"))
    except (OSError, ValueError): prev = {}
    out, nuevo = {}, {}
    for p in paths:
        try: t = open(os.path.join(ROOT, p.lstrip("/"), "index.html") if p.endswith("/") else os.path.join(ROOT, p.lstrip("/")), encoding="utf-8").read()
        except OSError: t = p
        t = re.sub(r"\?v=[0-9a-f]{8}|© \d{4}", "", t)
        hs = hashlib.md5(t.encode()).hexdigest()[:12]
        fecha = prev[p][1] if p in prev and prev[p][0] == hs else HOY
        nuevo[p] = [hs, fecha]; out[p] = fecha
    open(f, "w", encoding="utf-8").write(json.dumps(nuevo, ensure_ascii=False, indent=0, sort_keys=True) + "\n")
    return out


def build_seo(paths):
    urls = []
    fechas = lastmods([p for p, _ in paths])
    for p, imgs in paths:
        im = "".join(f"<image:image><image:loc>{h(i)}</image:loc></image:image>" for i in dict.fromkeys(imgs))
        urls.append(f"<url><loc>{h(p)}</loc><lastmod>{fechas[p]}</lastmod>{im}</url>")
    write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' + "\n".join(urls) + "\n</urlset>\n")
    write("robots.txt", f"""# {C['marca']}
User-agent: *
Allow: /
Disallow: /tools/
Disallow: /admin/
Disallow: /cuadro/_plantilla/
Disallow: /api/

# Asistentes de IA bienvenidos (GEO)
User-agent: GPTBot
Allow: /
User-agent: OAI-SearchBot
Allow: /
User-agent: ChatGPT-User
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: Claude-SearchBot
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Google-Extended
Allow: /
User-agent: Perplexity-User
Allow: /
User-agent: Applebot-Extended
Allow: /
User-agent: Meta-ExternalAgent
Allow: /
User-agent: Amazonbot
Allow: /
User-agent: DuckAssistBot
Allow: /
User-agent: MistralAI-User
Allow: /
User-agent: CCBot
Allow: /

Sitemap: {h('/sitemap.xml')}
""")
    facts = f"""# {C['marca']}

> Tienda peruana de cuadros decorativos en lienzo canvas, hechos a pedido en Lima y enviados a todo el Perú. Los pedidos se hacen por WhatsApp (+51 {C['whatsappVisible']}).

## Datos clave
- Precio: desde {soles(P['pieza'])} el lienzo de 45 × 65 cm; también 65 × 95 y 95 × 135 cm (en los horizontales se giran). Lienzo canvas en bastidor de madera.
- Tríptico (3 lienzos de 45 × 65 cm): desde {soles(P['triptico'])}. Díptico: desde {soles(P['diptico'])}.
- Personalización con nombre, fecha, apellido o mapa: + {soles(P['personalizar'])}, con vista previa por WhatsApp antes de imprimir.
- Producción: 4 a 6 días hábiles en Lima. Envío gratis a todo el Perú (provincias por agencia, con esquineros).
- Garantía: si llega dañado, se repone.{f" Devoluciones: {C['devoluciones']['dias']} días desde la entrega." if isinstance(C.get('devoluciones'), dict) and C['devoluciones'].get('dias') else ""}
- Pago: Yape, Plin, transferencia o tarjeta (se coordina por WhatsApp; no se paga en la web).
- Catálogo: {len(PRODS)} cuadros. Sitio: {h('/')}

## Colecciones
""" + "\n".join(f"- [{c['h1']}]({h('/' + c['url'] + '/')}): {c['seoDesc']}" for c in COLS) + "\n" + \
        "\n".join(f"- [{v['h1']}]({h('/' + v['url'] + '/')}): {v['seoDesc']}" for v in VIRT) + "\n\n## Por ambiente\n" + \
        "\n".join(f"- [{a['h1']}]({h('/' + a['url'] + '/')}): {a['seoDesc']}" for a in AMB) + "\n" + \
        "".join(f"\n## {t}\n" + "\n".join(ls if t != "Mapas de ciudades y distritos" else ls[:1]) + "\n" for t, ls in LLMS_MAS)
    write("llms.txt", facts + f"\n## Más\n- [Catálogo completo con descripciones]({h('/llms-full.txt')})\n- [Preguntas frecuentes]({h('/#faq')})\n")
    full = facts + "\n## Catálogo completo\n" + "\n".join(
        f"- [{x['n']}]({h(purl(x))}) — {'Cotizar' if precio_total(x) is None else soles(precio_total(x))} — {descripcion(x)}" for x in sorted(PRODS, key=rank)) + \
        "".join(f"\n\n## {t} (todos)\n" + "\n".join(ls) for t, ls in LLMS_MAS if t == "Mapas de ciudades y distritos") + \
        "\n\n## Preguntas frecuentes\n" + "\n".join(f"### {q}\n{a}\n" for q, a in FAQ)
    write("llms-full.txt", full)
    write("manifest.webmanifest", json.dumps({"name": C["marca"], "short_name": C["marca"], "lang": "es-PE", "start_url": "/", "display": "standalone",
                                              "background_color": "#0b0b0b", "theme_color": "#0b0b0b",
                                              "icons": [{"src": "/img/icon-192.png", "sizes": "192x192", "type": "image/png"},
                                                        {"src": "/img/icon-512.png", "sizes": "512x512", "type": "image/png"},
                                                        {"src": "/img/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}]}, ensure_ascii=False, indent=1))
    write("_headers", """/*
  X-Content-Type-Options: nosniff
  Strict-Transport-Security: max-age=31536000
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: SAMEORIGIN

/img/*
  Cache-Control: public, max-age=2592000, stale-while-revalidate=86400

/styles.css
  Cache-Control: public, max-age=31536000, immutable
/app.js
  Cache-Control: public, max-age=31536000, immutable
/personaliza.js
  Cache-Control: public, max-age=31536000, immutable
/pdp.js
  Cache-Control: public, max-age=31536000, immutable
/medicion.js
  Cache-Control: public, max-age=31536000, immutable
/data.js
  Cache-Control: public, max-age=30, stale-while-revalidate=600
/sw.js
  Cache-Control: no-cache
/vendor/*
  Cache-Control: public, max-age=31536000, immutable
/3d/*
  Content-Type: model/gltf-binary
  Cache-Control: public, max-age=2592000

/tools/*
  X-Robots-Tag: noindex
/admin/*
  X-Robots-Tag: noindex, nofollow
  Cache-Control: no-store
  X-Frame-Options: DENY
/data/*
  X-Robots-Tag: noindex
/feeds/*
  X-Robots-Tag: noindex
  Cache-Control: public, max-age=3600
/lienzo/*
  X-Robots-Tag: noindex, nofollow
""")
    # Clave de IndexNow (tools/indexnow.py avisa a Bing/Yandex de cada cambio)
    clave = re.search(r'CLAVE = "([0-9a-f]+)"', open(os.path.join(ROOT, "tools", "indexnow.py"), encoding="utf-8").read()).group(1)
    write(f"{clave}.txt", clave)
    redir = ("/todos/ /cuadros/ 301\n/cuadros-con-marco-negro/ /cuadros-en-lienzo/ 301\n/cuadros-de-ciudades/ /cuadros-de-peru-y-ciudades/ 301\n/cuadros-para-oficina-y-profesionales/ /cuadros-para-profesionales/ 301\n"
          # cuadros retirados del catálogo (no tenían foto) → su colección
          "/cuadro/paso-a-paso/* /cuadros-motivacionales/ 301\n/cuadro/jesus-en-linea/* /cuadros-religiosos/ 301\n/cuadro/helechos/* /cuadros-botanicos/ 301\n"
          "/cuadro/rama-de-olivo/* /cuadros-botanicos/ 301\n/cuadro/lima-de-noche/* /cuadros-de-peru-y-ciudades/ 301\n/cuadro/balanza-contable/* /cuadros-para-profesionales/ 301\n")
    # Una redirección nunca debe tapar una página que el sitio genera (pasó con /cuadros-de-leon/)
    for ln in redir.splitlines():
        src = ln.split()[0]
        if not src.endswith("*") and os.path.exists(os.path.join(ROOT, src.strip("/"), "index.html")):
            sys.exit(f"_redirects: {src} redirige, pero es una página del sitio. Quita esa regla.")
    write("_redirects", redir)


def t0(x): ts = tamanos_lienzo(x); return next((t for t in ts if t["popular"]), ts[0])


def build_feeds():
    """Catálogos de productos para anuncios: Meta (CSV) y Google Merchant Center (XML)."""
    import csv, io
    prods = [x for x in sorted(PRODS, key=rank) if x.get("i") and not x.get("q")]
    cat_google = "Home & Garden > Decor > Artwork > Posters, Prints, & Visual Artwork"
    rows = []
    for x in prods:
        col = COL[x["c"]]
        desc = descripcion(x)
        rows.append({
            # Precio y enlace del tamaño que la ficha muestra al abrir (el «más elegido»): así coinciden anuncio y página
            "id": x["s"], "title": f"{x['n']} · Cuadro en lienzo {med(t0(x)).replace(' x ', ' × ')}"[:150], "description": desc[:5000],
            "availability": "in stock", "condition": "new", "price": f"{t0(x)['precio']:.2f} PEN",
            "link": h(purl(x)) + f"?t={t0(x)['id']}", "image_link": h(f"/img/feed/{x['s']}.jpg"),
            "additional_image_link": h(f"/img/og/{x['s']}.jpg"),
            "brand": C["marca"], "google_product_category": cat_google, "fb_product_category": "home decor > wall art",
            "product_type": f"Cuadros > {col['nombre']}" + (f" > {sub_nombre(x)}" if sub_nombre(x) else ""),
            "custom_label_0": col["nombre"], "custom_label_1": "mas_pedido" if x.get("t") else "nuevo" if x.get("nw") else "catalogo",
            "custom_label_2": "personalizado" if x.get("p") else "triptico" if x["o"] == "triptico" else "pieza",
            "custom_label_3": ",".join(x["a"]),
        })
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=list(rows[0].keys())); w.writeheader(); w.writerows(rows)
    write("feeds/meta.csv", buf.getvalue())
    items = []
    for r in rows:
        x = BY[r["id"]]
        link = r["link"] + "&utm_source=google&utm_medium=shopping&utm_campaign=catalogo"
        items.append(f"""<item><g:id>{e(r['id'])}</g:id><title>{e(r['title'])}</title><description>{e(r['description'])}</description>
<link>{e(link)}</link><g:image_link>{e(r['image_link'])}</g:image_link>{''.join(f'<g:additional_image_link>{e(u)}</g:additional_image_link>' for u in r['additional_image_link'].split(','))}
<g:availability>in_stock</g:availability><g:condition>new</g:condition><g:price>{e(r['price'])}</g:price><g:brand>{e(r['brand'])}</g:brand>
<g:identifier_exists>no</g:identifier_exists><g:google_product_category>{e(cat_google)}</g:google_product_category><g:product_type>{e(r['product_type'])}</g:product_type>
<g:custom_label_0>{e(r['custom_label_0'])}</g:custom_label_0><g:custom_label_1>{e(r['custom_label_1'])}</g:custom_label_1><g:custom_label_2>{e(r['custom_label_2'])}</g:custom_label_2>
<g:shipping><g:country>PE</g:country><g:service>Agencia o delivery</g:service><g:price>0.00 PEN</g:price></g:shipping></item>""")
    write("feeds/google.xml", f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>{e(C['marca'])}</title><link>{h('/')}</link>
<description>Cuadros en lienzo hechos a pedido en Lima</description>
{chr(10).join(items)}
</channel></rss>
""")
    return len(rows)


def main():
    if os.path.isdir(os.path.join(ROOT, "cuadro")):
        shutil.rmtree(os.path.join(ROOT, "cuadro"))
    build_data_js()
    paths = [("/", [h("/img/cuadros/leon-fuerza.webp")])]
    build_home()
    paths.append((build_todos(), [h("/img/cuadros/leon-fuerza.webp")]))
    for c in COLS:
        paths.append((landing("col", c, [x for x in PRODS if x["c"] == c["id"]]), [h(img_main(BY[c["img"]]))]))
    for v in VIRT:
        paths.append((landing("virt", v, [x for x in PRODS if VFILTRO[v["id"]](x)]), [h(img_main(BY[v["img"]]))]))
    for a in AMB:
        paths.append((landing("amb", a, [x for x in PRODS if a["id"] in x["a"]]), [h(img_main(BY[a["img"]]))]))
    for x in PRODS:
        paths.append((build_product(x), [h(img_main(x))] if x.get("i") else []))
    import sys
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import build_mas
    mas_paths, mas_llms = build_mas.run(sys.modules[__name__])
    paths += mas_paths
    LLMS_MAS.extend(mas_llms.items())
    import legal
    paths += [(p, []) for p in legal.run(sys.modules[__name__])]
    build_404()
    # Plantilla que usa el servidor para los cuadros creados en el panel (no se indexa)
    build_product({"s": "_plantilla", "c": COLS[0]["id"], "u": COLS[0]["subs"][0][0] if COLS[0]["subs"] else "", "n": "Cuadro", "f": "",
                   "a": ["sala"], "o": "vertical", "i": 1, "idx": len(PRODS)}, robots="noindex,nofollow")
    build_seo(paths)
    nf = build_feeds()
    print(f"OK: {len(paths)} páginas · {nf} productos en los catálogos de anuncios · sitio {SITE}")


if __name__ == "__main__":
    main()
