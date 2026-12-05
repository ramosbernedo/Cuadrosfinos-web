#!/usr/bin/env python3
"""Fotos de la portada: pone un cuadro del catálogo en la escena clara de img/ambiente/escena-clara.webp
(pared blanca con lámpara, sale de tools/escena_clara.py; antes era la pared oscura de hero.webp), como lienzo en bastidor: la obra llega al borde y se ve el canto derecho,
respetando la perspectiva y la luz que cae desde arriba.

Uso:  python3 tools/portada.py leon-de-juda sagrado-corazon-de-fuego …
Sale: img/ambiente/portada-<slug>.webp (1774 × 887). Luego agrégalas a "portada" en data/catalogo.json.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESCENA = os.path.join(ROOT, "img", "ambiente", "escena-clara.webp")
# Esquinas del frente del lienzo en la escena (sup-izq, sup-der, inf-der, inf-izq)
QUAD = [(985, 118), (1463, 79), (1461, 758), (989, 749)]
# Canto derecho del lienzo (la imagen da la vuelta por el costado)
LADO = [(1463, 79), (1475, 88), (1473, 752), (1461, 758)]


def coeficientes(dst, src):
    """Coeficientes de Image.PERSPECTIVE: para cada punto de salida (dst) da el de entrada (src)."""
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    return np.linalg.solve(np.array(m, float), np.array([c for p in src for c in p], float)).tolist()


def pegar(escena, img, quad, blur=0.6):
    W, H = escena.size
    iw, ih = img.size
    c = coeficientes(quad, [(0, 0), (iw, 0), (iw, ih), (0, ih)])
    plano = img.transform((W, H), Image.PERSPECTIVE, c, Image.BICUBIC)
    # máscara dibujada a 4× y reducida: bordes del lienzo sin escalones
    c4 = coeficientes([(x * 4, y * 4) for x, y in quad], [(0, 0), (iw, 0), (iw, ih), (0, ih)])
    mascara = Image.new("L", (iw, ih), 255).transform((W * 4, H * 4), Image.PERSPECTIVE, c4, Image.BILINEAR).resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(blur * .5))
    escena.paste(plano, (0, 0), mascara)


def componer(slug, obra=None, out=None):
    escena = Image.open(ESCENA).convert("RGB")
    W, H = escena.size
    if obra is None:
        obra = Image.open(os.path.join(ROOT, "img", "cuadros", f"{slug}.webp")).convert("RGB")
    # Recorte tipo «cover» a la proporción del lienzo
    qw = (QUAD[1][0] - QUAD[0][0] + QUAD[2][0] - QUAD[3][0]) / 2
    qh = (QUAD[3][1] - QUAD[0][1] + QUAD[2][1] - QUAD[1][1]) / 2
    r = qw / qh
    if obra.width / obra.height > r:
        nw = round(obra.height * r); x0 = (obra.width - nw) // 2; obra = obra.crop((x0, 0, x0 + nw, obra.height))
    else:
        nh = round(obra.width / r); y0 = (obra.height - nh) // 2; obra = obra.crop((0, y0, obra.width, y0 + nh))
    ow, oh = obra.size
    # Luz de la lámpara: más clara arriba, cae hacia abajo y hacia los costados
    yy, xx = np.mgrid[0:oh, 0:ow]
    luz = 1.04 - 0.24 * (yy / oh) ** 1.3 - 0.10 * np.abs(xx / ow - 0.5) * 2
    a = np.clip(np.asarray(obra, float) * luz[..., None], 0, 255).astype("uint8")
    obra = Image.fromarray(a)
    pegar(escena, obra, QUAD)
    # canto: el borde derecho de la obra, reflejado y en sombra
    tira = obra.crop((ow - max(2, ow // 40), 0, ow, oh)).transpose(Image.FLIP_LEFT_RIGHT)
    pegar(escena, Image.eval(tira, lambda v: int(v * .45)), LADO)
    out = out or os.path.join(ROOT, "img", "ambiente", f"portada-{slug}.webp")
    escena.save(out, "WEBP", quality=82, method=6)
    print(out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    for s in sys.argv[1:]: componer(s)
