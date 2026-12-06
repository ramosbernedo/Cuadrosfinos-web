#!/usr/bin/env python3
"""Historias para Instagram y Facebook (JPG 1080 × 1920, 9:16) con los cuadros del catálogo.

Plantillas:
  producto <slug>            el cuadro como lienzo, nombre, frase y precio («--sello NUEVO», «--sello MÁS PEDIDO»)
  ambiente <slug>            el cuadro en una sala (img/ambiente/navidad-<slug>-m.webp o portada-<slug>.webp)
  versus <slug-a> <slug-b>   «¿Cuál va en tu sala? A o B»: pide respuesta por mensaje
  taller                     «Así nace tu cuadro»: hecho a mano en Lima
  regalo <slug>              regalo de Navidad / ocasión («--titulo», «--bajada»)
  pared <slug> --cuarto sala|dormitorio|oficina|estudio
                             el cuadro a escala (45 × 65 cm) en una pared real de «En tu pared» (catalogo.json → paredes)

Uso:  python3 tools/historia.py salida.jpg producto leon-de-juda --sello "MÁS PEDIDO"
      python3 tools/historia.py salida.jpg versus leon-fuerza aguila-vision --titulo "¿Cuál va en tu oficina?"
Zonas seguras: nada importante en los 250 px de arriba ni en los 340 de abajo (ahí van el nombre de la cuenta y la caja de respuesta).
"""
import argparse, os, sys
from PIL import Image, ImageDraw, ImageFilter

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


LIBRE = {"sala": (.04, .62), "dormitorio": (.04, .62), "oficina": (.03, .29), "estudio": (.05, .50)}
CUARTO = {"sala": "EN LA SALA", "dormitorio": "EN EL DORMITORIO", "oficina": "EN LA OFICINA", "estudio": "EN EL ESCRITORIO"}


def pared(p, cuarto="sala", titulo=None):
    """El cuadro a escala (45 × 65 cm) en una pared calibrada; se ve el cuarto completo (cx, cy: centro en %; cm: % del ancho por cm)."""
    w = C.CAT["paredes"][cuarto]
    S, K = 1350, 2                               # el cuarto se arma al doble y se reduce: bordes nítidos
    fondo = Image.open(os.path.join(C.ROOT, "img", "ambiente", w["img"] + ".webp")).convert("RGB").resize((S * K, S * K), Image.LANCZOS)
    pxcm = w["cm"] / 100 * S * K
    piezas = [C.obra(x) for x in p["set"]] if p.get("set") else [C.obra(p["s"])]
    horiz = p.get("o") in ("horizontal", "panoramico") and len(piezas) == 1
    pw, ph = (65 * pxcm, 45 * pxcm) if horiz else (45 * pxcm, 65 * pxcm)
    gap = w["gap"] * pxcm
    total = len(piezas) * pw + (len(piezas) - 1) * gap
    lo, hi = LIBRE[cuarto]                        # franja libre de la pared (fracción del alto): no tapar muebles ni personas
    cyf = w["cy"] / 100
    f = min(1, 900 * K / total, 2 * min(cyf - lo, hi - cyf) * S * K / ph)   # trípticos y paredes bajas: algo más chico
    pw, ph, gap, total = pw * f, ph * f, gap * f, total * f
    cx, cy = w["cx"] / 100 * S * K, w["cy"] / 100 * S * K
    x = cx - total / 2
    for img in piezas:
        pz, mk = C.lienzo(img, int(pw), int(ph))
        pz = pz.resize((pz.width, pz.height))
        C.pegar_con_sombra(fondo, pz, mk, int(x), int(cy - ph / 2)); x += pw + gap
    cuarto_img = fondo.resize((S, S), Image.LANCZOS)
    cx, cy, ph = cx / K, cy / K, ph / K
    x0 = int(min(max(0, cx - W / 2), S - W))
    arriba = cy - ph / 2                         # borde de arriba del cuadro dentro del cuarto
    yoff = int(min(max(230, 330 - arriba), H - S))
    im = Image.new("RGB", (W, H), NEGRO)
    # arriba del cuarto: la misma pared, estirada y desenfocada
    tope = cuarto_img.crop((x0, 0, x0 + W, 60)).resize((W, yoff + 40)).filter(ImageFilter.GaussianBlur(18))
    im.paste(tope, (0, 0))
    im.paste(cuarto_img.crop((x0, 0, x0 + W, S)), (0, yoff))
    fin = yoff + cy + ph / 2
    desde = int(max(fin + 60, 1230))
    degradado(im, desde - 160, desde + 260, 245)
    d = ImageDraw.Draw(im)
    marca(im, 150, color="negro" if sum(tope.getpixel((W // 2, 150))) > 450 else "blanco")
    y = textos(d, desde + 30, C.envolver(d, (titulo or p["n"]).upper(), C.archivo(62, 640), W - 140)[:2], C.archivo(62, 640), BLANCO, 72)
    y = textos(d, y + 4, C.envolver(d, p.get("f", ""), C.inter(33), W - 220)[:2], C.inter(33), (228, 224, 218), 44)
    pastilla(d, y + 28, f"Desde S/ {C.precio(p)}", C.inter(38, "SemiBold"), CREMA, NEGRO, alto=86)
    cierre(d, y + 148)
    return im


def regalo(p, titulo, bajada):
    try:
        return ambiente(p, titulo, bajada)
    except SystemExit:
        im = producto(p, "REGALO")
        return im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida"); ap.add_argument("plantilla", choices=["producto", "ambiente", "versus", "taller", "regalo", "pared"])
    ap.add_argument("slugs", nargs="*"); ap.add_argument("--sello"); ap.add_argument("--titulo"); ap.add_argument("--bajada")
    ap.add_argument("--cuarto", default="sala", choices=list(CUARTO))
    a = ap.parse_args()
    faltan = [s for s in a.slugs if s not in C.BY]
    if faltan:
        raise SystemExit("No están en el catálogo: " + ", ".join(faltan))
    P = [C.BY[s] for s in a.slugs]
    need = {"producto": 1, "ambiente": 1, "versus": 2, "taller": 0, "regalo": 1, "pared": 1}[a.plantilla]
    if len(P) != need:
        raise SystemExit(f"La plantilla «{a.plantilla}» lleva {need} cuadro(s)")
    im = {"producto": lambda: producto(P[0], a.sello),
          "ambiente": lambda: ambiente(P[0], a.titulo, a.bajada),
          "versus": lambda: versus(P[0], P[1], a.titulo or "¿Cuál va en tu sala?"),
          "taller": taller,
          "pared": lambda: pared(P[0], a.cuarto, a.titulo),
          "regalo": lambda: regalo(P[0], a.titulo or "Este año, regala algo que se queda", a.bajada or "Un cuadro hecho a pedido para la casa de quien quieres")}[a.plantilla]()
    os.makedirs(os.path.dirname(os.path.abspath(a.salida)), exist_ok=True)
    im.save(a.salida, "JPEG", quality=90, optimize=True, progressive=True)
    print(a.salida)


if __name__ == "__main__":
    main()
