#!/usr/bin/env python3
"""Historias para Instagram y Facebook (JPG 1080 × 1920, 9:16) con los cuadros del catálogo.

Plantillas:
  producto <slug>            el cuadro como lienzo, nombre, frase y precio («--sello NUEVO», «--sello MÁS PEDIDO»)
  ambiente <slug>            el cuadro en una sala (img/ambiente/navidad-<slug>-m.webp o portada-<slug>.webp)
  versus <slug-a> <slug-b>   «¿Cuál va en tu sala? A o B»: pide respuesta por mensaje
  taller                     «Así nace tu cuadro»: hecho a mano en Lima
  regalo <slug>              regalo de Navidad / ocasión («--titulo», «--bajada»)
  editorial <slug>           diseño claro tipo revista con el color del cuadro
  detalle <slug>             la textura de la obra a pantalla completa y un bloque de su color
  pared <slug> --cuarto sala|dormitorio|estudio
                             el cuadro a escala (45 × 65 cm) en una pared real de «En tu pared» (catalogo.json → paredes)

Uso:  python3 tools/historia.py salida.jpg producto leon-de-juda --sello "MÁS PEDIDO"
      python3 tools/historia.py salida.jpg versus leon-fuerza aguila-vision --titulo "¿Cuál va en tu oficina?"
Zonas seguras: nada importante en los 250 px de arriba ni en los 340 de abajo (ahí van el nombre de la cuenta y la caja de respuesta).
"""
import argparse, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carrusel as C   # letras, lienzo con bastidor, sombras y catálogo

W, H = 1080, 1920
NEGRO, BLANCO, CREMA, GRIS_C = (12, 12, 11), (255, 255, 255), (243, 240, 234), (190, 185, 177)
C.W = W   # centrado() usa el ancho del lienzo


def fondo_oscuro():
    """Negro cálido con un halo suave detrás del cuadro."""
    im = Image.new("RGB", (W, H), NEGRO)
    halo = Image.new("L", (W, H), 0)
    ImageDraw.Draw(halo).ellipse((-200, 300, W + 200, 1500), fill=110)
    im.paste(Image.new("RGB", (W, H), (58, 52, 44)), (0, 0), halo.filter(ImageFilter.GaussianBlur(220)))
    return im


def marca(im, y=150, color="blanco", ancho=210):
    logo = Image.open(os.path.join(C.ROOT, "img", "marca", f"logo-{color}.png")).convert("RGBA")
    logo = logo.resize((ancho, int(ancho * logo.height / logo.width)), Image.LANCZOS)
    im.paste(logo, ((W - logo.width) // 2, y), logo)


def pastilla(d, y, t, f, fondo, tinta, pad=34, alto=84):
    tw = d.textlength(t, font=f)
    d.rounded_rectangle(((W - tw) / 2 - pad, y, (W + tw) / 2 + pad, y + alto), radius=alto // 2, fill=fondo)
    asc, desc = f.getmetrics()
    C.centrado(d, y + (alto - asc - desc) / 2 + 2, t, f, tinta)


def textos(d, y, lineas, f, color, salto):
    for l in lineas:
        C.centrado(d, y, l, f, color); y += salto
    return y


def poner_cuadro(im, p, top, alto, maxw):
    """Pega el cuadro (o las piezas del tríptico/díptico) como lienzo con sombra, centrado en la franja."""
    piezas = [C.obra(s) for s in p["set"]] if p.get("set") else [C.obra(p["s"])]
    if len(piezas) > 1:
        gap = 24; r = piezas[0].width / piezas[0].height
        h = min(alto, int((maxw - gap * (len(piezas) - 1)) / len(piezas) / r)); w = int(h * r)
        x = (W - (w * len(piezas) + gap * (len(piezas) - 1))) // 2
        for img in piezas:
            pz, mk = C.lienzo(img, w, h); C.pegar_con_sombra(im, pz, mk, x, top + (alto - h) // 2); x += w + gap
        return top + (alto + h) // 2
    img = piezas[0]; r = img.width / img.height
    w, h = (maxw, int(maxw / r)) if r > maxw / alto else (int(alto * r), alto)
    pz, mk = C.lienzo(img, w, h); C.pegar_con_sombra(im, pz, mk, (W - w) // 2, top + (alto - h) // 2)
    return top + (alto + h) // 2


def cierre(d, y, texto="Pídelo por WhatsApp · link en la bio"):
    C.centrado(d, y, texto, C.inter(30, "Medium"), GRIS_C)


def producto(p, sello=None):
    im = fondo_oscuro(); d = ImageDraw.Draw(im)
    marca(im, 150)
    if sello:
        pastilla(d, 255, sello.upper(), C.inter(26, "SemiBold"), (255, 255, 255), NEGRO, pad=26, alto=56)
    fin = poner_cuadro(im, p, 360, 900, 860)
    d = ImageDraw.Draw(im)
    y = textos(d, fin + 70, C.envolver(d, p["n"].upper(), C.archivo(66, 620), W - 140)[:2], C.archivo(66, 620), BLANCO, 76)
    y = textos(d, y + 6, C.envolver(d, p.get("f", ""), C.inter(34), W - 220)[:2], C.inter(34), GRIS_C, 46)
    yp = max(y + 30, 1470)
    pastilla(d, yp, f"Desde S/ {C.precio(p)}", C.inter(40, "SemiBold"), CREMA, NEGRO, alto=92)
    cierre(d, yp + 130)
    return im


def escena(slug):
    for n in (f"navidad-{slug}-m", f"portada-{slug}"):
        f = os.path.join(C.ROOT, "img", "ambiente", n + ".webp")
        if os.path.exists(f):
            return Image.open(f).convert("RGB")
    raise SystemExit(f"No hay foto de ambiente para «{slug}» (img/ambiente/navidad-{slug}-m.webp o portada-{slug}.webp)")


def llenar(img, w, h, cx=.5):
    """Recorta y escala la imagen para cubrir w × h (cx: centro horizontal del recorte, 0–1)."""
    r = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * r), round(img.height * r)), Image.LANCZOS)
    x = min(max(0, int(img.width * cx - w / 2)), img.width - w); y = (img.height - h) // 2
    return img.crop((x, y, x + w, y + h))


def degradado(im, desde, hasta, fuerza=235, abajo=True):
    g = Image.new("L", (1, H), 0)
    for yy in range(H):
        t = (yy - desde) / (hasta - desde) if abajo else (desde - yy) / (desde - hasta)
        g.putpixel((0, yy), int(max(0, min(1, t)) ** 1.3 * fuerza))
    im.paste(Image.new("RGB", (W, H), (8, 8, 8)), (0, 0), g.resize((W, H)))


def ambiente(p, titulo=None, bajada=None):
    esc = escena(p["s"])
    if esc.width > esc.height:
        # escena horizontal (el cuadro a la derecha, x ≈ 70 %): recorte 4:5 arriba y fondo negro abajo, para que se vea la sala
        im = Image.new("RGB", (W, H), NEGRO)
        im.paste(llenar(esc, 1080 * esc.height // 1350, esc.height, .69).resize((W, 1350), Image.LANCZOS), (0, 0))
    else:
        im = llenar(esc, W, H, .5)
    degradado(im, 1000, 1500, 250)
    d = ImageDraw.Draw(im)
    marca(im, 1150, ancho=180)
    y = textos(d, 1250, C.envolver(d, (titulo or p["n"]).upper(), C.archivo(72, 650), W - 140)[:2], C.archivo(72, 650), BLANCO, 82)
    y = textos(d, y + 8, C.envolver(d, bajada or p.get("f", ""), C.inter(34), W - 200)[:2], C.inter(34), (228, 224, 218), 46)
    pastilla(d, y + 34, f"{p['n']} · desde S/ {C.precio(p)}", C.inter(32, "SemiBold"), CREMA, NEGRO, alto=78)
    cierre(d, 1580 if y + 34 + 78 + 40 < 1580 else y + 150)
    return im


def versus(a, b, titulo):
    im = fondo_oscuro(); d = ImageDraw.Draw(im)
    marca(im, 150)
    y = textos(d, 290, C.envolver(d, titulo.upper(), C.archivo(70, 650), W - 120)[:2], C.archivo(70, 650), BLANCO, 80)
    top, alto, ancho = y + 50, 760, 450
    for i, p in enumerate((a, b)):
        img = C.obra(p["set"][0] if p.get("set") else p["s"]); r = img.width / img.height
        w, h = (ancho, int(ancho / r)) if r > ancho / alto else (int(alto * r), alto)
        x = 70 + i * 490 + (ancho - w) // 2
        pz, mk = C.lienzo(img, w, h); C.pegar_con_sombra(im, pz, mk, x, top + (alto - h) // 2)
        d = ImageDraw.Draw(im)
        cx = 70 + i * 490 + ancho // 2
        d.ellipse((cx - 44, top + alto + 34, cx + 44, top + alto + 122), fill=CREMA)
        f = C.archivo(54, 700); d.text((cx - d.textlength("AB"[i], font=f) / 2, top + alto + 44), "AB"[i], font=f, fill=NEGRO)
        for k, l in enumerate(C.envolver(d, p["n"], C.inter(28), ancho - 20)[:2]):
            d.text((cx - d.textlength(l, font=C.inter(28)) / 2, top + alto + 146 + k * 36), l, font=C.inter(28), fill=GRIS_C)
    C.centrado(d, 1560, "Respóndenos con A o B por mensaje", C.inter(38, "SemiBold"), BLANCO)
    cierre(d, 1622, "Te pasamos precio y medidas al toque")
    return im


def taller():
    t = Image.open(os.path.join(C.ROOT, "img", "ambiente", "taller.webp")).convert("RGB")
    im = llenar(t, W, H, .55)
    degradado(im, 950, 1650, 245); degradado(im, 330, 0, 150, abajo=False)
    d = ImageDraw.Draw(im)
    marca(im, 150)
    y = textos(d, 1150, ["ASÍ NACE", "TU CUADRO"], C.archivo(84, 650), BLANCO, 94)
    for l in ["Lienzo tensado a mano sobre bastidor de madera", "Hecho a pedido en Lima · listo para colgar"]:
        C.centrado(d, y + 20, l, C.inter(33), (228, 224, 218)); y += 48
    pastilla(d, y + 60, "Envío a todo el Perú", C.inter(34, "SemiBold"), CREMA, NEGRO, alto=80)
    cierre(d, y + 190)
    return im


# Dónde va el cuadro en cada ambiente, medido sobre la foto (1000 × 1000 px) con una cuadrícula:
#   cx: centro horizontal (centrado con el mueble), abajo: borde inferior del cuadro, ancho: ancho máximo del conjunto.
#   sala: mueble en y 695 (x 20–728); lámpara y planta llegan a y 545; persona desde x 735 → 5 cm sobre la planta (~27 cm sobre el mueble)
#   dormitorio: cabecero en y 557 (x 140–948) → 20 cm sobre el cabecero
#   escritorio: monitor en y 527 (x 310–670), planta en y 548 → 15 cm sobre el monitor
LUGAR = {"sala": {"cx": 374, "abajo": 505, "ancho": 620},
         "dormitorio": {"cx": 544, "abajo": 404, "ancho": 680},
         "estudio": {"cx": 490, "abajo": 410, "ancho": 580}}
CUARTO = {"sala": "EN LA SALA", "dormitorio": "EN EL DORMITORIO", "estudio": "EN EL ESCRITORIO"}
EXTRA = 420   # pared que se agrega arriba de la foto (px de la foto) para que el cuadro quepa a su altura real


FIN = {"sala": 905, "dormitorio": 835, "estudio": 875}   # hasta dónde se ve el mueble (y de la foto) antes del texto


def pared_base(p, cuarto="sala", con_cuadro=True, S=1200):
    """La escena 1080 × 1920 sin textos: el cuarto con el cuadro a escala real (45 × 65 cm) a la altura correcta, o la pared vacía.
    Devuelve (imagen, y donde empiezan los textos, caja del cuadro (x0, y0, x1, y1))."""
    w, L = C.CAT["paredes"][cuarto], LUGAR[cuarto]
    K = S / 1000 * 2                               # se arma al doble del tamaño final: bordes nítidos
    foto = Image.open(os.path.join(C.ROOT, "img", "ambiente", w["img"] + ".webp")).convert("RGB")
    # pared extendida hacia arriba: la fila de arriba de la foto estirada (misma pared, sin copiar objetos), con grano suave
    alto = 1000 + EXTRA
    lienzo_c = Image.new("RGB", (1000, alto))
    arriba_f = foto.crop((0, 0, 1000, 12)).resize((1000, EXTRA), Image.BILINEAR).filter(ImageFilter.GaussianBlur(3))
    ruido = Image.effect_noise((1000, EXTRA), 6).convert("RGB")
    arriba_f = Image.blend(arriba_f, ImageChops.add(arriba_f, ruido, 1, -128), .5)
    lienzo_c.paste(arriba_f, (0, 0)); lienzo_c.paste(foto, (0, EXTRA))
    union = Image.linear_gradient("L").resize((1000, 40))
    lienzo_c.paste(foto.crop((0, 0, 1000, 40)), (0, EXTRA), union.transpose(Image.FLIP_TOP_BOTTOM))
    fondo = lienzo_c.resize((int(1000 * K), int(alto * K)), Image.LANCZOS)
    pxcm = w["cm"] / 100 * 1000 * K
    piezas = [C.obra(x) for x in p["set"]] if p.get("set") else [C.obra(p["s"])]
    horiz = p.get("o") in ("horizontal", "panoramico") and len(piezas) == 1
    pw, ph = (65 * pxcm, 45 * pxcm) if horiz else (45 * pxcm, 65 * pxcm)
    gap = 4 * pxcm
    total = len(piezas) * pw + (len(piezas) - 1) * gap
    f = min(1, L["ancho"] * K / total)             # trípticos: piezas más chicas para no pasarse del mueble
    pw, ph, gap, total = pw * f, ph * f, gap * f, total * f
    cx, abajo = L["cx"] * K, (L["abajo"] + EXTRA) * K
    if con_cuadro:
        x = cx - total / 2
        for img in piezas:
            pz, mk = C.lienzo(img, int(pw), int(ph))
            C.pegar_con_sombra(fondo, pz, mk, int(x), int(abajo - ph)); x += pw + gap
    cuarto_img = fondo.resize((S, int(alto * S / 1000)), Image.LANCZOS)
    e = S / 1000
    cx, abajo, ph, total = cx / 2, abajo / 2, ph / 2, total / 2
    x0 = int(min(max(0, cx - W / 2), S - W))
    yoff = int(330 - (abajo - ph))                 # el borde de arriba del cuadro queda a 330 px (debajo del logo)
    im = Image.new("RGB", (W, H), NEGRO)
    if yoff > 0:   # sobra espacio arriba: la misma pared, estirada
        im.paste(cuarto_img.crop((x0, 0, x0 + W, 8)).resize((W, yoff + 8)), (0, 0))
    im.paste(cuarto_img.crop((x0, 0, x0 + W, cuarto_img.height)), (0, yoff))
    caja = (cx - x0 - total / 2, yoff + abajo - ph, cx - x0 + total / 2, yoff + abajo)
    mueble = yoff + (FIN[cuarto] + EXTRA) * e      # el mueble se ve completo; el texto va debajo
    return im, int(max(caja[3] + 80, mueble)), caja


def pared_texto(im, p, desde, titulo=None, bajada=None, precio=True):
    degradado(im, desde - 90, desde + 120, 250)
    d = ImageDraw.Draw(im)
    marca(im, 150, color="negro" if sum(im.getpixel((W // 2, 140))) > 450 else "blanco")
    y = textos(d, desde + 40, C.envolver(d, (titulo or p["n"]).upper(), C.archivo(58, 640), W - 140)[:2], C.archivo(58, 640), BLANCO, 68)
    y = textos(d, y + 2, C.envolver(d, bajada if bajada is not None else p.get("f", ""), C.inter(31), W - 220)[:2], C.inter(31), (228, 224, 218), 42)
    if precio:
        pastilla(d, y + 24, f"Desde S/ {C.precio(p)}", C.inter(36, "SemiBold"), CREMA, NEGRO, alto=80)
        cierre(d, y + 134)
    return im


def pared(p, cuarto="sala", titulo=None):
    """El cuadro a escala real (45 × 65 cm) en una pared de verdad, a la altura y distancia correctas de los muebles."""
    im, desde, _ = pared_base(p, cuarto)
    return pared_texto(im, p, desde, titulo)


def tono(p, luz=.86):
    """Color dominante del cuadro, aclarado (luz > 0) u oscurecido (luz < 0) para fondos."""
    img = C.obra(p["set"][0] if p.get("set") else p["s"]).resize((60, 90)).quantize(6)
    pal = img.getpalette()[:18]; cuenta = sorted(img.getcolors(), reverse=True)
    # el más saturado entre los 3 más frecuentes
    cand = [tuple(pal[i * 3:i * 3 + 3]) for _, i in cuenta[:3]]
    r, g, b = max(cand, key=lambda c: max(c) - min(c))
    if luz > 0:
        return tuple(int(v + (255 - v) * luz) for v in (r, g, b))
    return tuple(int(v * (1 + luz)) for v in (r, g, b))


def editorial(p):
    """Diseño claro tipo revista: fondo del color del cuadro (muy suave), cuadro grande y texto oscuro."""
    fondo = tono(p, .82); tinta = tono(p, -.78)
    im = Image.new("RGB", (W, H), fondo); d = ImageDraw.Draw(im)
    marca(im, 150, color="negro")
    col = {c["id"]: c["nombre"] for c in C.CAT["colecciones"]}.get(p.get("c"), "")
    if col:
        C.centrado(d, 262, f"COLECCIÓN · {col.upper()}", C.inter(24, "SemiBold"), tinta, sep=3)
    fin = poner_cuadro(im, p, 340, 940, 820)
    d = ImageDraw.Draw(im)
    y = textos(d, fin + 70, C.envolver(d, p["n"], C.archivo(70, 560, 100), W - 140)[:2], C.archivo(70, 560, 100), tinta, 80)
    y = textos(d, y + 4, C.envolver(d, p.get("f", ""), C.inter(33), W - 220)[:2], C.inter(33), tuple(min(255, v + 70) for v in tinta), 44)
    pastilla(d, max(y + 30, 1500), f"Desde S/ {C.precio(p)}", C.inter(38, "SemiBold"), tinta, fondo, alto=86)
    C.centrado(d, max(y + 30, 1500) + 128, "Pídelo por WhatsApp · link en la bio", C.inter(30, "Medium"), tinta)
    return im


def detalle(p):
    """El detalle de la obra a pantalla completa (arriba) y un bloque del color del cuadro con el texto (abajo)."""
    obra = C.obra(p["set"][0] if p.get("set") else p["s"])
    zona = 1240
    im = Image.new("RGB", (W, H), tono(p, -.72))
    # recorte ampliado del centro de la obra: se ve la textura
    cw = int(obra.width * .62); ch = int(cw * zona / W)
    ch = min(ch, obra.height); cw = int(ch * W / zona)
    x0 = (obra.width - cw) // 2; y0 = max(0, int(obra.height * .42) - ch // 2)
    im.paste(obra.crop((x0, y0, x0 + cw, y0 + ch)).resize((W, zona), Image.LANCZOS), (0, 0))
    degradado(im, zona - 260, zona, 120)
    d = ImageDraw.Draw(im)
    marca(im, 150)
    pastilla(d, zona - 120, "DE CERCA", C.inter(26, "SemiBold"), CREMA, NEGRO, pad=26, alto=56)
    y = textos(d, zona + 70, C.envolver(d, p["n"].upper(), C.archivo(62, 640), W - 140)[:2], C.archivo(62, 640), BLANCO, 72)
    y = textos(d, y + 4, C.envolver(d, p.get("f", ""), C.inter(33), W - 220)[:2], C.inter(33), (230, 226, 220), 44)
    pastilla(d, y + 30, f"Desde S/ {C.precio(p)}", C.inter(38, "SemiBold"), CREMA, NEGRO, alto=86)
    return im


def regalo(p, titulo, bajada):
    try:
        return ambiente(p, titulo, bajada)
    except SystemExit:
        im = producto(p, "REGALO")
        return im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida"); ap.add_argument("plantilla", choices=["producto", "ambiente", "versus", "taller", "regalo", "pared", "editorial", "detalle"])
    ap.add_argument("slugs", nargs="*"); ap.add_argument("--sello"); ap.add_argument("--titulo"); ap.add_argument("--bajada")
    ap.add_argument("--cuarto", default="sala", choices=list(LUGAR))
    a = ap.parse_args()
    faltan = [s for s in a.slugs if s not in C.BY]
    if faltan:
        raise SystemExit("No están en el catálogo: " + ", ".join(faltan))
    P = [C.BY[s] for s in a.slugs]
    need = {"producto": 1, "ambiente": 1, "versus": 2, "taller": 0, "regalo": 1, "pared": 1, "editorial": 1, "detalle": 1}[a.plantilla]
    if len(P) != need:
        raise SystemExit(f"La plantilla «{a.plantilla}» lleva {need} cuadro(s)")
    im = {"producto": lambda: producto(P[0], a.sello),
          "ambiente": lambda: ambiente(P[0], a.titulo, a.bajada),
          "versus": lambda: versus(P[0], P[1], a.titulo or "¿Cuál va en tu sala?"),
          "taller": taller,
          "pared": lambda: pared(P[0], a.cuarto, a.titulo),
          "editorial": lambda: editorial(P[0]),
          "detalle": lambda: detalle(P[0]),
          "regalo": lambda: regalo(P[0], a.titulo or "Este año, regala algo que se queda", a.bajada or "Un cuadro hecho a pedido para la casa de quien quieres")}[a.plantilla]()
    os.makedirs(os.path.dirname(os.path.abspath(a.salida)), exist_ok=True)
    im.save(a.salida, "JPEG", quality=90, optimize=True, progressive=True)
    print(a.salida)


if __name__ == "__main__":
    main()
