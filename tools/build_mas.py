"""Páginas de crecimiento de tráfico (las llama tools/build.py):
- /mapa/ y /mapa/<lugar>/      : una página por cada mapa listo (mapas/indice.json), con su vista previa (tools/mapas-previa.js)
- /cuadros-para-<profesión>/   : por profesión o rubro (data/crecimiento.json → profesiones)
- /regalos/ y /regalos/<ocasión>/
- /<ambiente>/<tema>/          : cruces ambiente × colección con al menos 4 cuadros
- /guias/ y /guias/<guía>/     : guías con respuesta directa (una con calculadora de tamaño)
- /empresas/                   : cotizador para oficinas, consultorios, restaurantes… (llega por WhatsApp y al panel)
"""
import json, math, os, urllib.parse

B = None  # el módulo build (se asigna en run)


# Títulos visibles reordenados para que no pasen de 2 líneas en móvil (data.js no cambia)
H1_VISIBLE = {"Cuadros para emprendedores y empresarios": "Cuadros para empresarios y emprendedores"}

def e(s): return B.e(s)


def datos():
    return json.load(open(os.path.join(B.ROOT, "data", "crecimiento.json"), encoding="utf-8"))


def prods(slugs):
    return [B.BY[s] for s in slugs if s in B.BY]


def grid(items, mini=False):
    return f'<div class="cards{" cards--mini" if mini else ""}">' + "".join(B.card(x, mini=mini) for x in items) + "</div>"


def hero(kicker, h1, bajada, arte, extra=""):
    return f'''
    <section class="lhero">
      <div class="wrap lhero__grid">
        <div><p class="kicker">{e(kicker)}</p><h1>{e(h1)}</h1><p class="hero__lead clamp">{e(bajada)}</p>{extra}</div>
        <div class="lhero__art" aria-hidden="true">{arte}</div>
      </div>
    </section>'''


def arte(items):
    return "".join(f'<span class="lhero__p">{B.pf(x, thumb=True, lazy=False)}</span>' for x in items[:3])


def pagina(path, title, desc, body, ld=(), og="/img/og/inicio.jpg", tipo="landing"):
    B.write(path + "index.html", B.head(title, desc, path, og_img=og, ld=ld) + B.header({"tipo": tipo}) + body + B.footer() + B.overlays())
    return path


def pills(links):
    return '<div class="pills">' + "".join(f'<a class="pill" href="{u}">{e(n)}</a>' for n, u in links) + "</div>"


def soles(n): return B.soles(n)


# ---------- mapas por lugar ----------
MUNDO = {"barcelona", "bogota", "buenos-aires", "ciudad-de-mexico", "londres", "madrid", "miami", "nueva-york", "paris", "roma", "santiago-de-chile"}


def grupo(s):
    if s in MUNDO: return "mundo"
    if s in ("lima", "callao") or s.endswith("-lima") or s.endswith("-callao"): return "lima"
    return "peru"


GRUPO_N = {"lima": "Lima y Callao", "peru": "Ciudades del Perú", "mundo": "Ciudades del mundo"}


def dist(a, b):
    return math.hypot(a["lat"] - b["lat"], (a["lon"] - b["lon"]) * math.cos(math.radians(a["lat"])))


def coord(lat, lon):
    return f"{abs(lat):.4f}° {'S' if lat < 0 else 'N'}, {abs(lon):.4f}° {'O' if lon < 0 else 'E'}"


def mapas():
    ind = json.load(open(os.path.join(B.ROOT, "mapas", "indice.json"), encoding="utf-8"))
    lugares = []
    for m in ind:
        if not os.path.exists(os.path.join(B.ROOT, "img", "mapas", m["s"] + ".webp")): continue
        j = json.load(open(os.path.join(B.ROOT, "mapas", m["s"] + ".json"), encoding="utf-8"))
        corto = m["n"].split(",")[0].strip()
        lugares.append({"s": m["s"], "n": m["n"], "corto": corto, "lat": j["lat"], "lon": j["lon"], "pais": j.get("pais") or "Perú", "g": grupo(m["s"])})
    return lugares


def mapa_url(l): return f"/mapa/{l['s']}/"


def build_mapa(l, lugares):
    tu = B.BY["tu-ciudad"]
    precio = B.P["pieza"] + B.P["personalizar"]
    path = mapa_url(l)
    personalizar = "/cuadro/tu-ciudad/?f0=" + urllib.parse.quote(l["n"])
    cerca = sorted([x for x in lugares if x["g"] == l["g"] and x["s"] != l["s"]], key=lambda x: dist(l, x))[:8]
    if l["g"] == "lima":
        entrega = (f"Lo hacemos en Lima en 4 a 6 días hábiles y te lo llevamos a {l['corto']} con envío gratis. "
                   f"Es un regalo que funciona para quien creció en {l['corto']}, para la primera casa propia o para la oficina del negocio del barrio.")
        ideas = [f"Donde empezó todo", f"Nuestro primer hogar", f"{l['corto']} · desde 1998", coord(l["lat"], l["lon"])]
    elif l["g"] == "peru":
        entrega = (f"Lo hacemos en Lima en 4 a 6 días hábiles y lo enviamos gratis a {l['corto']} por agencia, protegido con esquineros "
                   f"(se suma el tiempo de la agencia). Si llega dañado, se repone. Es el regalo para quien es de {l['corto']} y vive lejos, o para recordar la tierra en la oficina.")
        ideas = [f"Mi tierra", f"Orgullo {l['corto'].lower()}eño" if not l["corto"].endswith(("a", "o")) else "De aquí soy", f"Siempre vuelvo", coord(l["lat"], l["lon"])]
    else:
        entrega = (f"Lo hacemos en Lima y lo enviamos gratis a cualquier lugar del Perú. Funciona para quien vivió o estudió en {l['corto']}, "
                   f"para recordar la luna de miel o un viaje, o como regalo para quien se va a vivir allá.")
        ideas = [f"Nuestro viaje", f"Donde dijimos sí", f"Volveremos", coord(l["lat"], l["lon"])]
    title = f"Cuadro con el mapa de {l['corto']}"
    desc = (f"Cuadro con el mapa de {l['n']}: calles reales en blanco y negro, en lienzo y con tu texto. "
            f"{soles(precio)}, vista previa por WhatsApp y envío gratis.")
    faqs = [
        (f"¿El mapa de {l['corto']} tiene las calles reales?", f"Sí. Se dibuja con las calles de OpenStreetMap, centrado en {l['n']} ({coord(l['lat'], l['lon'])}). Lo que ves en la vista previa es lo que se imprime."),
        ("¿Puedo centrarlo en mi calle o mi barrio?", "Sí. Al personalizar escribe la dirección o el barrio, o pídelo por WhatsApp: ajustamos el encuadre y te mandamos la vista previa antes de imprimir."),
        ("¿Qué texto puedo ponerle?", f"El nombre del lugar va siempre; debajo puedes agregar una frase corta, una fecha o las coordenadas. Por ejemplo: «{ideas[0]}»."),
        ("¿Cuánto cuesta y cuánto demora?", f"Desde {soles(precio)} el lienzo de 45 × 65 cm (también 65 × 95 y 95 × 135 cm). Se hace en 4 a 6 días hábiles en Lima; el envío es gratis a todo el Perú."),
    ]
    prod_ld = {"@context": "https://schema.org", "@type": "Product", "name": title, "description": desc, "sku": f"tu-ciudad-{l['s']}",
               "image": B.h(f"/img/mapas/{l['s']}.webp"), "url": B.h(path), "brand": {"@type": "Brand", "name": B.C["marca"]},
               "color": "Blanco y negro", "material": "Lienzo canvas en bastidor de madera", "size": "45 × 65 cm",
               "offers": B.oferta(path, precio)}
    crumbs = [("Inicio", "/"), ("Mapas", "/mapa/"), (l["corto"], path)]
    otros = prods(["machu-picchu-niebla", "condor-de-los-andes", "acantilados", "luna-sobre-el-mar"] if l["g"] != "mundo" else ["tu-cielo", "nuestra-fecha", "luna-sobre-el-mar", "acantilados"])
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    <section class="lhero">
      <div class="wrap lhero__grid">
        <div>
          <p class="kicker">Mapa personalizado · {e(GRUPO_N[l["g"]])}</p>
          <h1>Mapa de {e(l["corto"])}</h1>
          <p class="hero__lead clamp">Las calles reales de {e(l["n"])} en blanco y negro, con el nombre del lugar y tu frase. En lienzo de 45 × 65 cm o más grande, listo para colgar.</p>
          <p class="mapa__precio"><b>{soles(precio)}</b> <span class="muted">· vista previa por WhatsApp antes de imprimir</span></p>
          <div class="hero__cta"><a class="btn btn--light" href="{e(personalizar)}">Pedirlo con mi texto</a><a class="btn btn--line" href="#" data-wa="Hola, tengo una consulta sobre el cuadro con el mapa de {e(l['n'])}.">Consultar por WhatsApp</a></div>
        </div>
        <div class="mapa__art"><span class="pf"><img src="/img/mapas/{l['s']}.webp" alt="Cuadro con el mapa de {e(l['n'])} en blanco y negro" width="480" height="624" fetchpriority="high"></span></div>
      </div>
    </section>
    <section class="sec sec--tight"><div class="wrap mapa__info">
      <div><h2 class="sub-h">Ideas de texto</h2><ul class="mapa__ideas">{"".join(f"<li>«{e(i)}»</li>" for i in ideas)}</ul></div>
      <div><h2 class="sub-h">Entrega en {e(l["corto"])}</h2><p class="muted">{e(entrega)}</p></div>
    </div></section>
    <section class="sec sec--alt"><div class="wrap">
      <h2 class="sub-h">Mapas cerca de {e(l["corto"])}</h2>
      <div class="mapas mapas--sm">{"".join(mini_mapa(x) for x in cerca)}</div>
      <p><a class="link-arrow" href="/mapa/">Ver los {len(lugares)} mapas</a></p>
    </div></section>
    <section class="sec"><div class="wrap"><h2 class="sub-h">Combinan con tu mapa</h2>{grid(otros)}</div></section>
{B.faq_html(faqs)}
  </main>'''
    ld = [B.crumbs_ld(crumbs), prod_ld, B.faq_ld(faqs)]
    pagina(path, title, desc, body, ld, og=B.img_og(tu))
    return path


def mini_mapa(x):
    return (f'<a class="mapa-t" href="{mapa_url(x)}"><span class="pf"><img src="/img/mapas/{x["s"]}.webp" alt="" loading="lazy" width="480" height="624"></span>'
            f'<b>{e(x["corto"])}</b></a>')


def build_mapas_hub(lugares):
    path = "/mapa/"
    secs = ""
    for g in ("lima", "peru", "mundo"):
        ls = [x for x in lugares if x["g"] == g]
        if g == "lima": ls.sort(key=lambda x: (x["s"] != "lima", x["corto"]))
        else: ls.sort(key=lambda x: x["corto"])
        secs += f'<h2 class="sub-h">{GRUPO_N[g]} <small class="muted">· {len(ls)}</small></h2><div class="mapas">{"".join(mini_mapa(x) for x in ls)}</div>'
    precio = B.P["pieza"] + B.P["personalizar"]
    title = "Cuadros de mapas de ciudades y distritos"
    desc = f"Cuadros con el mapa de {len(lugares)} lugares: Lima y sus distritos, ciudades del Perú y del mundo, con calles reales y tu texto. En lienzo desde {soles(precio)}, envío gratis."
    crumbs = [("Inicio", "/"), ("Mapas", path)]
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    {hero("Tu ciudad · mapa", title, f"Elige tu distrito o tu ciudad y mira cómo queda. Si no está en la lista, escribe cualquier lugar al personalizar: dibujamos sus calles reales.", arte([B.BY["tu-ciudad"]]),
          f'<div class="hero__cta"><a class="btn btn--light" href="/cuadro/tu-ciudad/">Escribir otro lugar</a></div>')}
    <section class="sec"><div class="wrap">{secs}</div></section>
  </main>'''
    ld = [B.crumbs_ld(crumbs), {"@context": "https://schema.org", "@type": "CollectionPage", "name": title, "url": B.h(path), "description": desc},
          {"@context": "https://schema.org", "@type": "ItemList", "name": title, "numberOfItems": len(lugares),
           "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": B.h(mapa_url(x)), "name": f"Mapa de {x['n']}"} for i, x in enumerate(lugares)]}]
    return pagina(path, title, desc, body, ld, og=B.img_og(B.BY["tu-ciudad"]))


# ---------- profesiones y ocasiones ----------
def tema_page(path, obj, kicker, crumbs, extra_txt, hermanos, faqs, cta_html=""):
    items = B.propios_primero(prods(obj["s"])) if B.seccion_de(path) else prods(obj["s"])
    desde = min(B.precio(x) for x in items if B.precio(x))
    desc = f"{obj['h1']}: {obj['bajada'].rstrip('.')}. En lienzo desde {soles(desde)}, hechos en Lima y con envío gratis a todo el Perú."
    for k in (3, 2, 1):
        if len(desc) <= 158: break
        desc = f"{obj['h1']} en lienzo desde {soles(desde)}: {', '.join(x['n'] for x in items[:k])}. Hechos en Lima, envío gratis a todo el Perú."
    if len(desc) > 158: desc = f"{obj['h1']} en lienzo desde {soles(desde)}. Hechos en Lima, envío gratis a todo el Perú."
    if obj.get("desc"): desc = obj["desc"]
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    {f'<div class="wrap">{B.circulos_pagina(path)}</div>' if B.seccion_de(path) else ""}
    {hero(kicker, H1_VISIBLE.get(obj["h1"], obj["h1"]), obj["bajada"], arte(items))}
    <section class="sec"><div class="wrap">
      <p class="lead-txt clamp">{e(obj["intro"])}</p>
      <h2 class="sub-h sub-h--top">{len(items)} cuadros para elegir</h2>
      {grid(items)}
      {f'<div class="tip"><h2 class="sub-h">{e(extra_txt[0])}</h2><p class="clamp">{e(extra_txt[1])}</p></div>' if extra_txt else ""}
    </div></section>
    {cta_html}
    <section class="sec sec--alt"><div class="wrap">{B.hermanas_html(path)}<h2 class="sub-h">Sigue explorando</h2>{pills(hermanos)}</div></section>
{B.faq_html(faqs)}
  </main>'''
    ld = [B.crumbs_ld(crumbs), {"@context": "https://schema.org", "@type": "CollectionPage", "name": obj["h1"], "url": B.h(path), "description": desc,
                                "isPartOf": {"@id": B.h("/#web")}}, B.itemlist_ld(items, obj["h1"]), B.faq_ld(faqs)]
    return pagina(path, obj["h1"], desc, body, ld, og=B.img_og(items[0]))


def parecidos(obj, todos, n=4):
    """Pocas salidas: solo las 4 páginas hermanas que comparten más cuadros (para no abrumar)."""
    return sorted([x for x in todos if x["id"] != obj["id"]], key=lambda x: -len(set(x["s"]) & set(obj["s"])))[:n]


CTA_EMP = '''
    <section class="cta"><div class="wrap cta__in"><h2>¿Es para tu consultorio, oficina o local?</h2><p>Para 5 piezas o más te armamos una propuesta con los cuadros en fotos de tu pared.</p>
      <div class="hero__cta"><a class="btn btn--light" href="/empresas/">Cotizar para mi negocio</a></div></div></section>'''


def build_profesiones(D):
    out = []
    todos = D["profesiones"]
    for p in todos:
        path = f"/cuadros-para-{p['id']}/"
        n = p["nombre"].lower()
        hermanos = [(f"Para {x['nombre'].lower()}", f"/cuadros-para-{x['id']}/") for x in parecidos(p, todos)] + [("Para profesionales", "/cuadros-para-profesionales/")]
        faqs = [(f"¿Qué cuadro poner en un espacio de {n}?", p["intro"]),
                (f"¿Qué regalar por la graduación o la apertura?", p["regalo"]),
                ("¿Hacen pedidos de varias piezas?", "Sí. Para 5 piezas o más te armamos una propuesta y te mostramos los cuadros en fotos de tu pared antes de producir."),
                B.FAQ[0], B.FAQ[2]]
        out.append(tema_page(path, p, "Por profesión", [("Inicio", "/"), ("Profesionales", "/cuadros-para-profesionales/"), (p["nombre"], path)],
                             ("Para regalar", p["regalo"]), hermanos, faqs, CTA_EMP))
    return out


def build_ocasiones(D):
    out = []
    todos = D["ocasiones"]
    for o in todos:
        path = f"/regalos/{o['id']}/"
        hermanos = [(x["nombre"], f"/regalos/{x['id']}/") for x in parecidos(o, todos)] + [("Todos los regalos", "/regalos/")]
        faqs = [(f"¿Qué cuadro regalar por {o['nombre']}?", o["intro"]),
                ("¿Llega a tiempo?", f"Se hace a pedido en 4 a 6 días hábiles en Lima; a provincia se suma el tiempo de la agencia. Para {o['nombre']} ({o['cuando']}) pide con una semana y media de anticipación."),
                ("¿Puedo mandarlo directo a la persona?", "Sí. Al pedir por WhatsApp danos la dirección de quien lo recibe y marca que es para regalo."),
                B.FAQ[4], B.FAQ[0]]
        out.append(tema_page(path, o, f"Regalos · {o['cuando']}", [("Inicio", "/"), ("Regalos", "/regalos/"), (o["nombre"], path)], None, hermanos, faqs))
    # hub
    path = "/regalos/"
    title = "Cuadros para regalar"
    desc = "Ideas de cuadros para regalar: Día de la Madre, Día del Padre, aniversario, matrimonio, casa nueva, graduación y más. Personalizados con vista previa."
    tiles = "".join(f'<a class="tile" href="/regalos/{o["id"]}/"><span class="tile__img"><img src="{B.img_main(prods(o["s"])[0]).replace("/img/cuadros/", "/img/cuadros/t/")}" alt="" loading="lazy" width="56" height="56"></span>'
                    f'<span class="tile__txt"><b>{e(o["nombre"])}</b><small>{e(o["cuando"])}</small></span></a>' for o in todos)
    crumbs = [("Inicio", "/"), ("Regalos", path)]
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    {hero("Regalos", title, "Un cuadro en lienzo es un regalo que se queda colgado. Elige la ocasión y te mostramos los que mejor funcionan.", arte(prods(["tu-cielo", "familia-apellido", "nuestra-fecha"])))}
    <section class="sec"><div class="wrap"><div class="tiles">{tiles}</div></div></section>
  </main>'''
    out.append(pagina(path, title, desc, body, [B.crumbs_ld(crumbs)], og=B.img_og(B.BY["tu-cielo"])))
    return out


# ---------- ambiente × tema ----------
def build_cruces():
    out = []
    SLUG_COL = B.SLUG_COL
    for a, c, path, h1, items in B.cruces():
        ej = ", ".join(x["n"] for x in items[:3])
        desde = min(B.precio(x) for x in items if B.precio(x))
        desc = f"{h1}: {len(items)} cuadros en lienzo como {ej}. Desde {soles(desde)}, hechos en Lima y con envío gratis a todo el Perú."
        obj = {"h1": h1, "bajada": f"{a['bajada']}", "intro": f"{len(items)} cuadros de la colección {c['nombre']} que funcionan en {a['nombre'].lower()}: {c['bajada']}", "s": [x["s"] for x in items]}
        hermanos = [(f"{cc['nombre']} para {a['nombre'].lower()}", f"/{a['url']}/{SLUG_COL[cc['id']]}/") for cc in B.COLS
                    if cc["id"] in SLUG_COL and cc["id"] != c["id"] and len([x for x in B.PRODS if x["c"] == cc["id"] and a["id"] in x["a"] and x.get("i")]) >= 4] + \
                   [(f"Todos para {a['nombre'].lower()}", f"/{a['url']}/"), (c["nombre"], f"/{c['url']}/")]
        faqs = [B.FAQ[5], B.FAQ[0], B.FAQ[1], B.FAQ[2]]
        out.append(tema_page(path, obj, f"{a['nombre']} · {c['nombre']}", [("Inicio", "/"), (f"Para {a['nombre'].lower()}", f"/{a['url']}/"), (c["nombre"], path)],
                             None, hermanos, faqs))
    return out


# ---------- búsquedas frecuentes (data/crecimiento.json → busquedas): una página por intención de búsqueda ----------
def build_busquedas(D):
    out = []
    todos = D.get("busquedas", [])
    for b in todos:
        path = f"/{b['id']}/"
        hermanos = [(x["nombre"], f"/{x['id']}/") for x in parecidos(b, todos)] + [("Todos los cuadros", "/cuadros/")]
        faqs = [tuple(f) for f in b.get("faq", [])] + [B.FAQ[1], B.FAQ[2], B.FAQ[3]]
        out.append(tema_page(path, b, b["kicker"], [("Inicio", "/"), (b["nombre"], path)], b.get("tip"), hermanos, faqs[:5]))
    return out


# ---------- guías ----------
CALC = '''
      <form class="calc" id="calc" onsubmit="return false">
        <h2 class="sub-h">Calculadora</h2>
        <div class="calc__row">
          <label class="field"><span>¿Qué hay debajo?</span><select id="cMueble"><option value="sofa">Un sofá</option><option value="cama">Una cama</option><option value="aparador">Un aparador o mesa</option><option value="escritorio">Un escritorio</option><option value="pared">Nada (pared libre)</option></select></label>
          <label class="field"><span>Ancho en cm</span><input id="cAncho" type="number" inputmode="numeric" min="40" max="600" value="200"></label>
        </div>
        <output class="calc__res" id="cRes" aria-live="polite"></output>
      </form>
      <script>
      (()=>{const $=s=>document.querySelector(s);
      function r(){const m=$("#cMueble").value,a=Math.max(40,Math.min(600,+$("#cAncho").value||0)),o=Math.round(a*(m==="pared"?.6:2/3)),
      p=o<55?["1 lienzo mediano","45 × 65 cm","/mas-pedidos/"]:o<80?["1 lienzo grande","65 × 95 cm","/mas-pedidos/"]:o<115?["1 lienzo gigante o un díptico mediano","95 × 135 cm, o 2 lienzos de 45 cm ≈ 95 cm","/cuadros-abstractos/"]:o<175?["Un tríptico mediano","3 lienzos de 45 × 65 cm ≈ 145 cm con 5 cm entre piezas","/mas-pedidos/"]:["Un tríptico grande","3 lienzos de 65 × 95 cm ≈ 205 cm","/cuadros-para-sala/"];
      $("#cRes").innerHTML=`<b>${p[0]}</b><span>Ancho ideal del grupo: unos ${o} cm (${p[1]}).</span><a class="link-arrow" href="${p[2]}">Ver cuadros</a>`;}
      ["input","change"].forEach(t=>$("#calc").addEventListener(t,r));r();})();
      </script>'''


def build_guias(D):
    out = []
    todos = D["guias"]
    for g in todos:
        path = f"/guias/{g['id']}/"
        items = prods(g["s"])
        crumbs = [("Inicio", "/"), ("Guías", "/guias/"), (g["titulo"], path)]
        secs = "".join(f'<h2>{e(t)}</h2><p>{e(p)}</p>' for t, p in g["secciones"])
        otras = [(x["titulo"], f"/guias/{x['id']}/") for x in todos if x["id"] != g["id"]]
        body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    <article class="sec guia"><div class="wrap guia__in">
      <p class="kicker">Guía</p>
      <h1>{e(g["h1"])}</h1>
      <p class="guia__resumen">{e(g["resumen"])}</p>
      {CALC if g.get("calc") else ""}
      <div class="guia__txt">{secs}</div>
      <h2 class="sub-h">Cuadros que sirven de ejemplo</h2>
      {grid(items)}
      <h2 class="sub-h">Otras guías</h2>{pills(otras)}
    </div></article>
{B.cta()}
  </main>'''
        art = {"@context": "https://schema.org", "@type": "Article", "headline": g["h1"], "description": g["desc"], "url": B.h(path), "inLanguage": "es-PE",
               "datePublished": g.get("fecha", B.HOY), "dateModified": g.get("fecha", B.HOY), "author": {"@id": B.h("/#tienda")}, "publisher": {"@id": B.h("/#tienda")}, "image": B.h(B.img_og(items[0]))}
        faq = {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": g["h1"], "acceptedAnswer": {"@type": "Answer", "text": g["resumen"]}}]}
        out.append(pagina(path, g["titulo"], g["desc"], body, [B.crumbs_ld(crumbs), art, faq], og=B.img_og(items[0]), tipo="guia"))
    path = "/guias/"
    crumbs = [("Inicio", "/"), ("Guías", path)]
    lista = "".join(f'<a class="guia-c" href="/guias/{g["id"]}/"><b>{e(g["titulo"])}</b><span>{e(g["desc"])}</span></a>' for g in todos)
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    {hero("Guías", "Guías para decorar con cuadros", "Respuestas cortas y con medidas: qué tamaño elegir, a qué altura colgar, cómo combinarlos y qué regalar.", arte(prods(["horizonte", "leon-fuerza", "monstera"])))}
    <section class="sec"><div class="wrap guias">{lista}</div></section>
  </main>'''
    out.append(pagina(path, "Guías para decorar con cuadros", "Qué tamaño de cuadro elegir, a qué altura colgarlo, cómo colgar sin taladro y qué regalar. Guías cortas con medidas.", body, [B.crumbs_ld(crumbs)]))
    return out


# ---------- empresas ----------
def build_empresas(D):
    path = "/empresas/"
    E = D["empresas"]
    opts = lambda l: "".join(f"<option>{e(x)}</option>" for x in l)
    ejemplos = prods(["triptico-fuerza-vision-lealtad", "vara-de-esculapio", "machu-picchu-niebla", "monstera", "themis-justicia", "foco-disciplina-ejecucion", "horizonte", "toro-de-mercado"])
    profs = [(p["nombre"], f"/cuadros-para-{p['id']}/") for p in D["profesiones"]]
    title = "Cuadros para empresas, oficinas y consultorios"
    desc = f"Cuadros en lienzo para oficinas, consultorios, restaurantes y hoteles. Propuesta con fotos de tu pared, desde {soles(B.P['pieza'])} por pieza. Hechos en Lima, envío gratis."
    faqs = [("¿Desde cuántas piezas es un pedido para empresa?", "Desde 5 piezas te armamos una propuesta. Para pedidos de 3 piezas iguales aplica el precio de tríptico."),
            ("¿Me muestran cómo quedan antes de producir?", "Sí. Mándanos fotos de las paredes y te devolvemos los cuadros puestos a escala sobre tus fotos."),
            ("¿Cuánto demora un pedido grande?", "Se hace a pedido en Lima. El plazo depende de la cantidad; te lo confirmamos en la propuesta. El envío es gratis a todo el Perú."),
            ("¿Pueden llevar el logo o una frase de la empresa?", "Podemos diseñar frases y piezas a medida en el mismo estilo blanco y negro. Cuéntanos la idea en el formulario.")]
    crumbs = [("Inicio", "/"), ("Empresas", path)]
    body = f'''
  <main id="main">
    {B.crumbs_html(crumbs)}
    {hero("Empresas", title, "Oficinas, consultorios, restaurantes, hoteles y gimnasios: te armamos la propuesta con los cuadros puestos en fotos de tus paredes.", arte(ejemplos[:3]),
          '<div class="hero__cta"><a class="btn btn--light" href="#cotizar">Pedir propuesta</a></div>')}
    <section class="sec"><div class="wrap">
      <h2 class="sub-h sub-h--top">Cómo funciona</h2>
      <ol class="steps"><li><span>01</span><h3>Nos cuentas</h3><p>El rubro, cuántas paredes y el estilo que buscas.</p></li><li><span>02</span><h3>Te mandamos la propuesta</h3><p>Con los cuadros puestos a escala en fotos de tu espacio.</p></li><li><span>03</span><h3>Producimos y enviamos</h3><p>Hechos en Lima, con envío gratis a todo el Perú.</p></li></ol>
    </div></section>
    <section class="sec sec--alt" id="cotizar"><div class="wrap emp">
      <div><h2>Pide tu propuesta</h2><p class="muted">Llega directo a nuestro WhatsApp y te respondemos por ahí con la propuesta.</p></div>
      <form class="emp__form" id="empForm">
        <label class="field"><span>Rubro</span><select name="rubro" required>{opts(E["rubros"])}</select></label>
        <label class="field"><span>¿Cuántos cuadros más o menos?</span><select name="cantidad"><option value="5">5 a 9</option><option value="10">10 a 19</option><option value="20">20 a 49</option><option value="50">50 o más</option><option value="3">Menos de 5</option></select></label>
        <label class="field"><span>Estilo</span><select name="estilo">{opts(E["estilos"])}</select></label>
        <label class="field"><span>Ciudad o distrito</span><input name="lugar" placeholder="Ej.: San Isidro, Lima · Arequipa" maxlength="80"></label>
        <label class="field"><span>¿Para cuándo?</span><select name="cuando"><option>Este mes</option><option>En 1 a 2 meses</option><option>Solo estoy cotizando</option></select></label>
        <label class="field"><span>Empresa o nombre</span><input name="empresa" placeholder="Ej.: Clínica Dental Sonrisa" maxlength="80" required></label>
        <label class="field"><span>Detalles (opcional)</span><input name="detalle" placeholder="Ej.: 3 consultorios y sala de espera" maxlength="160"></label>
        <button class="btn btn--wa btn--block" type="submit">Enviar por WhatsApp</button>
      </form>
    </div></section>
    <section class="sec"><div class="wrap"><h2 class="sub-h">Ideas por rubro</h2>{pills(profs)}{grid(ejemplos)}</div></section>
{B.faq_html(faqs)}
  </main>
  <script>
  document.getElementById("empForm").addEventListener("submit", ev => {{
    ev.preventDefault();
    const f = new FormData(ev.target), v = k => (f.get(k) || "").toString().trim();
    const T = window.CFTrack, cod = T ? T.codigo() : "", n = +v("cantidad") || 5;
    const msg = `Hola, quiero una propuesta de cuadros para mi negocio.\\n• Rubro: ${{v("rubro")}}\\n• Cantidad: ${{ev.target.cantidad.selectedOptions[0].text}}\\n• Estilo: ${{v("estilo")}}` +
      (v("lugar") ? `\\n• Lugar: ${{v("lugar")}}` : "") + `\\n• Para: ${{v("cuando")}}\\n• Empresa: ${{v("empresa")}}` + (v("detalle") ? `\\n• Detalles: ${{v("detalle")}}` : "") + (cod ? `\\nCódigo: ${{cod}}` : "");
    try {{ if (T) {{ T.track("generate_lead", {{ value: n * {B.P["pieza"]}, currency: "PEN", lead_type: "empresa", rubro: v("rubro") }});
      T.pedido({{ codigo: cod, via: "empresa", lugar: v("lugar"), items: [{{ s: "empresa", n: "Propuesta empresa: " + v("rubro") + " · " + v("estilo") + " · " + v("empresa"), qty: n, precio: {B.P["pieza"]} }}] }}); }} }} catch (e) {{}}
    window.open("https://wa.me/{B.C["whatsapp"]}?text=" + encodeURIComponent(msg), "_blank", "noopener");
  }});
  </script>'''
    ld = [B.crumbs_ld(crumbs), {"@context": "https://schema.org", "@type": "Service", "name": title, "serviceType": "Decoración con cuadros para empresas",
                                "provider": {"@id": B.h("/#tienda")}, "areaServed": {"@type": "Country", "name": "Perú"}, "url": B.h(path), "description": desc}, B.faq_ld(faqs)]
    return pagina(path, title, desc, body, ld, og=B.img_og(ejemplos[0]))


def build_sin_conexion():
    """La muestra el service worker (sw.js) cuando no hay internet y la página no estaba guardada."""
    path = "/sin-conexion/"
    body = f'''
  <main id="main"><section class="sec nf"><div class="wrap">
    <p class="kicker">Sin conexión</p><h1>Parece que se fue el internet</h1>
    <p class="muted">Las páginas que ya viste siguen disponibles. Cuando vuelva la conexión, recarga para ver el catálogo completo.</p>
    <div class="hero__cta"><button class="btn btn--light" onclick="location.reload()">Volver a intentar</button><a class="btn btn--line" href="/">Ir al inicio</a>
      <a class="btn btn--line" href="#" data-wa="Hola, quiero hacer un pedido de cuadros.">WhatsApp {B.C["whatsappVisible"]}</a></div>
  </div></section></main>'''
    B.write(path + "index.html", B.head("Sin conexión", "Sin conexión a internet. Las páginas que ya viste siguen disponibles.", path, robots="noindex,follow")
            + B.header({"tipo": "sin-conexion"}) + body + B.footer() + B.overlays())


def run(build):
    """Genera todas las páginas y devuelve [(path, [imágenes])] para el sitemap, más las líneas para llms.txt."""
    global B
    B = build
    D = datos()
    D["busquedas"] = B.busquedas()   # con los cuadros de cada grupo ("g") ya sumados
    paths, llms = [], {}
    lugares = mapas()
    paths.append((build_mapas_hub(lugares), [B.h(B.img_main(B.BY["tu-ciudad"]))]))
    for l in lugares:
        paths.append((build_mapa(l, lugares), [B.h(f"/img/mapas/{l['s']}.webp")]))
    llms["Mapas de ciudades y distritos"] = [f"- [Mapas]({B.h('/mapa/')}): {len(lugares)} lugares listos (Lima y distritos, ciudades del Perú y del mundo), en lienzo desde {soles(B.P['pieza'] + B.P['personalizar'])}"] + \
        [f"- [Mapa de {l['n']}]({B.h(mapa_url(l))})" for l in lugares]
    for p in build_profesiones(D): paths.append((p, []))
    llms["Por profesión o rubro"] = [f"- [{p['h1']}]({B.h('/cuadros-para-' + p['id'] + '/')}): {p['bajada']}" for p in D["profesiones"]]
    for p in build_ocasiones(D): paths.append((p, []))
    llms["Regalos por ocasión"] = [f"- [{o['h1']}]({B.h('/regalos/' + o['id'] + '/')}): {o['bajada']}" for o in D["ocasiones"]]
    for p in build_busquedas(D): paths.append((p, []))
    llms["Búsquedas frecuentes"] = [f"- [{b['h1']}]({B.h('/' + b['id'] + '/')}): {b['bajada']}" for b in D.get("busquedas", [])]
    cruces = build_cruces()
    for p in cruces: paths.append((p, []))
    for p in build_guias(D): paths.append((p, []))
    llms["Guías"] = [f"- [{g['titulo']}]({B.h('/guias/' + g['id'] + '/')}): {g['resumen']}" for g in D["guias"]]
    paths.append((build_empresas(D), []))
    build_sin_conexion()
    llms["Empresas"] = [f"- [Cuadros para empresas]({B.h('/empresas/')}): propuesta para oficinas, consultorios, restaurantes, hoteles y gimnasios desde 5 piezas, con los cuadros en fotos de tu pared."]
    return paths, llms
