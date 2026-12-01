#!/usr/bin/env python3
"""Fotos de la portada: pone un cuadro del catálogo en la escena de img/ambiente/hero.webp
(pared oscura con lámpara), respetando la perspectiva del marco y la luz que cae desde arriba.

Uso:  python3 tools/portada.py leon-de-juda sagrado-corazon-de-fuego …
Sale: img/ambiente/portada-<slug>.webp (1774 × 887). Luego agrégalas a "portada" en data/catalogo.json.
"""
import os, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ESCENA = os.path.join(ROOT, "img", "ambiente", "hero.webp")
# Esquinas del área del cuadro en la escena (sup-izq, sup-der, inf-der, inf-izq)
QUAD = [(992, 124), (1458, 86), (1458, 756), (992, 750)]


def coeficientes(dst, src):
    """Coeficientes de Image.PERSPECTIVE: para cada punto de salida (dst) da el de entrada (src)."""
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    return np.linalg.solve(np.array(m, float), np.array([c for p in src for c in p], float)).tolist()


def componer(slug):
    escena = Image.open(ESCENA).convert("RGB")
    W, H = escena.size
    obra = Image.open(os.path.join(ROOT, "img", "cuadros", f"{slug}.webp")).convert("RGB")
    # Recorte tipo «cover» a la proporción del hueco del marco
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
    plano = obra.transform((W, H), Image.PERSPECTIVE, coeficientes(QUAD, [(0, 0), (ow, 0), (ow, oh), (0, oh)]), Image.BICUBIC)
    mascara = Image.new("L", (ow, oh), 255).transform((W, H), Image.PERSPECTIVE,
                                                       coeficientes(QUAD, [(0, 0), (ow, 0), (ow, oh), (0, oh)]), Image.BICUBIC)
    mascara = mascara.filter(ImageFilter.GaussianBlur(0.6))
    escena.paste(plano, (0, 0), mascara)
    out = os.path.join(ROOT, "img", "ambiente", f"portada-{slug}.webp")
    escena.save(out, "WEBP", quality=82, method=6)
    print(out, os.path.getsize(out) // 1024, "KB")


if __name__ == "__main__":
    for s in sys.argv[1:]: componer(s)
