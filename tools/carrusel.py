#!/usr/bin/env python3
"""Arma un carrusel para Instagram (JPG 1080 × 1350, 4:5) con cuadros del catálogo.

Uso:  python3 tools/carrusel.py <salida/> --titulo "Los 5 más pedidos" --bajada "Cuadros en lienzo hechos en Lima" \
          --portada leon-fuerza  leon-fuerza triptico-fuerza-vision-lealtad ultima-cena …
Sale: <salida>/01.jpg (portada), 02.jpg … (un cuadro por imagen) y la última con cómo pedir.
Necesita fontTools + brotli (pip install fonttools brotli) para leer la letra de la marca (Archivo, en tools/fuentes).
"""
import argparse, io, json, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = json.load(open(os.path.join(ROOT, "data", "catalogo.json"), encoding="utf-8"))
CFG, BY = CAT["config"], {p["s"]: p for p in CAT["productos"]}
W, H = 1080, 1350
PAPEL, TINTA, GRIS = (243, 240, 234), (17, 17, 17), (110, 106, 100)
MEDIDA = {"triptico": "3 lienzos desde 45 × 65 cm", "diptico": "2 lienzos desde 45 × 65 cm", "panoramico": "desde 65 × 45 cm"}


def _archivo():
    from fontTools.ttLib import TTFont
    f = TTFont(os.path.join(ROOT, "tools", "fuentes", "archivo-variable.woff2"))
    f.flavor = None
    b = io.BytesIO(); f.save(b); return b.getvalue()


ARCHIVO = _archivo()
INTER = "/usr/share/fonts/opentype/inter/Inter-{}.otf"


def archivo(tam, peso=600, ancho=112):
    f = ImageFont.truetype(io.BytesIO(ARCHIVO), tam)
    f.set_variation_by_axes([peso, ancho])
    return f


def inter(tam, estilo="Regular"):
    try:
        return ImageFont.truetype(INTER.format(estilo), tam)
    except OSError:
        return ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", tam)


def centrado(d, y, t, f, color, sep=0):
    x = (W - d.textlength(t, font=f) - sep * (len(t) - 1)) / 2
    if not sep:
        d.text((x, y), t, font=f, fill=color); return
    for c in t:
        d.text((x, y), c, font=f, fill=color); x += d.textlength(c, font=f) + sep


def envolver(d, t, f, maxw):
    # «TRÍPTICO FUERZA · VISIÓN · LEALTAD»: mejor cortar antes de los «·» que dejar uno colgando
    if " · " in t and d.textlength(t, font=f) > maxw:
        cab, resto = t.split(" ", 1)
        if d.textlength(resto, font=f) <= maxw:
            return [cab, resto]
    lineas, l = [], ""
    for p in t.split():
        z = (l + " " + p).strip()
        if d.textlength(z, font=f) > maxw and l:
            lineas.append(l); l = p
        else:
            l = z
    return lineas + [l]


def obra(slug):
    return Image.open(os.path.join(ROOT, "img", "cuadros", slug + ".webp")).convert("RGB")


def lienzo(img, w, h):
    """El cuadro como lienzo en bastidor visto de frente: tela con trama fina, luz que cae suave hacia abajo y a la
    derecha, borde apenas marcado (la tela que dobla sobre el bastidor). Sin cantos falsos."""
    import numpy as np
    img = img.convert("RGB").resize((w, h), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    luz = 1.03 - .07 * (xx / w * .4 + yy / h * .6)                       # luz de arriba a la izquierda
    rng = np.random.default_rng(7)
    trama = (np.sin(xx * 2.1) * np.sin(yy * 2.1)) * 1.6 + rng.normal(0, 1.4, (h, w))   # tela
    a = a * luz[..., None] + trama[..., None]
    e = 5.0                                                               # la tela dobla sobre el bastidor
    borde = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy])
    caida = np.clip(borde / e, 0, 1) ** .6
    a *= (.84 + .16 * caida)[..., None]
    a[:2, :] = a[:2, :] * .9 + 255 * .1                                    # brillo fino arriba
    pieza = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    return pieza, Image.new("L", (w, h), 255)


def pegar_con_sombra(fondo, pieza, mask, x, y):
    """Dos sombras: una de contacto, corta y marcada (el bastidor separa el lienzo 3 cm de la pared), y una
    ambiental amplia y muy suave."""
    def capa(dx, dy, blur, fuerza):
        s = Image.new("L", fondo.size, 0)
        s.paste(mask, (x + dx, y + dy))
        return s.filter(ImageFilter.GaussianBlur(blur)).point(lambda v: int(v * fuerza))
    for dx, dy, blur, fuerza in ((10, 26, 34, .30), (3, 6, 6, .42)):
        fondo.paste(Image.new("RGB", fondo.size, (48, 42, 36)), (0, 0), capa(dx, dy, blur, fuerza))
    fondo.paste(pieza, (x, y), mask)


def precio(p):
    pr = CFG["precio"]
    return pr["triptico"] if p.get("o") == "triptico" else pr["diptico"] if p.get("o") == "diptico" else pr["pieza"]


def lamina_cuadro(p, n, total):
    im = Image.new("RGB", (W, H), PAPEL)
    d = ImageDraw.Draw(im)
    d.text((70, 62), f"{n:02d}", font=archivo(30, 500), fill=GRIS)
    d.text((W - 70 - d.textlength(f"{n} / {total}", font=inter(24)), 66), f"{n} / {total}", font=inter(24), fill=GRIS)
    # zona del cuadro: 160 a 930 de alto
    top, alto, maxw = 150, 790, 900
    piezas = [obra(s) for s in p["set"]] if p.get("set") else [obra(p["s"])]
    if len(piezas) > 1:
        gap = 26
        r = piezas[0].width / piezas[0].height
        h = min(alto, int((maxw - gap * (len(piezas) - 1)) / len(piezas) / r))
        w = int(h * r); x = (W - (w * len(piezas) + gap * (len(piezas) - 1))) // 2
        for img in piezas:
            pz, mk = lienzo(img, w, h); pegar_con_sombra(im, pz, mk, x, top + (alto - h) // 2); x += w + gap
    else:
        img = piezas[0]; r = img.width / img.height
        w, h = (maxw, int(maxw / r)) if r > maxw / alto else (int(alto * r), alto)
        pz, mk = lienzo(img, w, h); pegar_con_sombra(im, pz, mk, (W - w) // 2, top + (alto - h) // 2)
    d = ImageDraw.Draw(im)
    y = 990
    f = archivo(50, 600)
    for l in envolver(d, p["n"].upper(), f, W - 140):
        centrado(d, y, l, f, TINTA); y += 60
    y += 6
    for l in envolver(d, p.get("f", ""), inter(30), W - 200):
        centrado(d, y, l, inter(30), GRIS); y += 40
    y = max(y + 22, 1190)
    t = f"Desde S/ {precio(p)}  ·  {MEDIDA.get(p.get('o'), 'desde 45 × 65 cm')}"
    fp = inter(28, "SemiBold"); tw = d.textlength(t, font=fp)
    d.rounded_rectangle(((W - tw) / 2 - 28, y, (W + tw) / 2 + 28, y + 62), radius=31, fill=TINTA)
    centrado(d, y + 14, t, fp, PAPEL)
    return im


def portada(slug, titulo, bajada):
    esc = Image.open(os.path.join(ROOT, "img", "ambiente", f"portada-{slug}.webp")).convert("RGB") \
        if os.path.exists(os.path.join(ROOT, "img", "ambiente", f"portada-{slug}.webp")) else None
    if esc:
        # recorte 4:5 centrado en el cuadro de la escena (x ≈ 1230) y ampliado a 1080 × 1350
        cw = int(esc.height * W / H); x0 = max(0, min(esc.width - cw, 1230 - cw // 2))
        im = esc.crop((x0, 0, x0 + cw, esc.height)).resize((W, H), Image.LANCZOS)
    else:
        im = Image.new("RGB", (W, H), PAPEL)
        pz, mk = lienzo(obra(slug), 600, 900); pegar_con_sombra(im, pz, mk, 240, 120)
    # degradado oscuro abajo para el texto
    g = Image.new("L", (1, H), 0)
    for yy in range(H):
        g.putpixel((0, yy), int(max(0, (yy - H * .48) / (H * .52)) ** 1.4 * 235))
    im.paste(Image.new("RGB", (W, H), (8, 8, 8)), (0, 0), g.resize((W, H)))
    d = ImageDraw.Draw(im)
    logo = Image.open(os.path.join(ROOT, "img", "marca", "logo-blanco.png")).convert("RGBA")
    logo = logo.resize((300, int(300 * logo.height / logo.width)), Image.LANCZOS)
    im.paste(logo, ((W - logo.width) // 2, H - 150), logo)
    y = H - 470
    f = archivo(92, 650)
    for l in envolver(d, titulo.upper(), f, W - 120):
        centrado(d, y, l, f, (255, 255, 255)); y += 100
    centrado(d, y + 14, bajada, inter(34), (225, 222, 216))
    centrado(d, y + 70, "Desliza  →", inter(28, "Medium"), (200, 196, 190))
    return im


def cierre():
    im = Image.new("RGB", (W, H), (12, 12, 12))
    d = ImageDraw.Draw(im)
    logo = Image.open(os.path.join(ROOT, "img", "marca", "logo-vertical-blanco.png")).convert("RGBA")
    logo = logo.resize((260, int(260 * logo.height / logo.width)), Image.LANCZOS)
    im.paste(logo, ((W - logo.width) // 2, 150), logo)
    y = 150 + logo.height + 90
    for l in ["¿CUÁL VA EN", "TU PARED?"]:
        centrado(d, y, l, archivo(78, 650), (255, 255, 255)); y += 92
    y += 40
    for t in ["Lienzo con bastidor de madera, listo para colgar", "Hecho a pedido en Lima", "Envío gratis a todo el Perú"]:
        centrado(d, y, t, inter(32), (215, 212, 206)); y += 50
    y += 50
    t = f"Pídelo por WhatsApp  {CFG['whatsappVisible']}"
    fp = inter(34, "SemiBold"); tw = d.textlength(t, font=fp)
    d.rounded_rectangle(((W - tw) / 2 - 36, y, (W + tw) / 2 + 36, y + 80), radius=40, fill=(255, 255, 255))
    centrado(d, y + 20, t, fp, (12, 12, 12))
    centrado(d, y + 120, "Míralo en tu pared: link en la bio", inter(30), (170, 166, 160))
    return im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida"); ap.add_argument("slugs", nargs="+")
    ap.add_argument("--titulo", required=True); ap.add_argument("--bajada", default="Cuadros en lienzo hechos en Lima")
    ap.add_argument("--portada", help="slug con foto en pared (img/ambiente/portada-<slug>.webp)")
    a = ap.parse_args()
    os.makedirs(a.salida, exist_ok=True)
    faltan = [s for s in a.slugs if s not in BY]
    if faltan:
        raise SystemExit("No están en el catálogo: " + ", ".join(faltan))
    laminas = [portada(a.portada or a.slugs[0], a.titulo, a.bajada)]
    laminas += [lamina_cuadro(BY[s], i, len(a.slugs)) for i, s in enumerate(a.slugs, 1)]
    laminas.append(cierre())
    if len(laminas) > 10:
        raise SystemExit("Instagram acepta hasta 10 imágenes: usa hasta 8 cuadros")
    for i, im in enumerate(laminas, 1):
        im.save(os.path.join(a.salida, f"{i:02d}.jpg"), "JPEG", quality=90, optimize=True, progressive=True)
    print(f"{len(laminas)} imágenes en {a.salida}")


if __name__ == "__main__":
    main()
