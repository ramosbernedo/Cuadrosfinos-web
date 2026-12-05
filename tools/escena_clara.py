#!/usr/bin/env python3
"""Escena clara de la portada: pared blanca con textura suave, lámpara negra sobre el lienzo,
sombra del bastidor y un mueble bajo. Mismo encuadre que img/ambiente/hero.webp (1774 × 887),
así el lienzo cae en las mismas esquinas (QUAD de tools/portada.py).

Uso:  python3 tools/escena_clara.py   →  img/ambiente/escena-clara.webp
Luego:  python3 tools/portada.py <slug> …  pone cada cuadro en esta escena.
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "img", "ambiente", "escena-clara.webp")
W, H = 1774, 887
QUAD = [(985, 118), (1463, 79), (1461, 758), (989, 749)]
CX = 1224          # centro del lienzo (para la lámpara y la luz)
MESA = 800         # altura de la cubierta del mueble


SS = 4   # se dibuja a 4× y se reduce: bordes suaves, sin escalones


class _Escalado:
    """ImageDraw que multiplica las coordenadas por SS."""
    def __init__(self, d): self.d = d
    def _p(self, xy): return [(x * SS, y * SS) for x, y in (zip(xy[::2], xy[1::2]) if isinstance(xy[0], (int, float)) else xy)]
    def polygon(self, xy, **k): self.d.polygon(self._p(xy), **k)
    def rectangle(self, xy, **k): self.d.rectangle(self._p(xy), **k)
    def ellipse(self, xy, **k): self.d.ellipse(self._p(xy), **k)
    def line(self, xy, width=1, **k): self.d.line(self._p(xy), width=width * SS, **k)


def capa(draw_fn, blur=0):
    m = Image.new("L", (W * SS, H * SS), 0); draw_fn(_Escalado(ImageDraw.Draw(m)))
    m = m.resize((W, H), Image.LANCZOS)
    return np.asarray(m.filter(ImageFilter.GaussianBlur(blur)) if blur else m, float) / 255


def mezclar(img, mask, color, fuerza=1.0):
    a = (mask * fuerza)[..., None]
    return img * (1 - a) + np.array(color, float) * a


def escena():
    rng = np.random.default_rng(7)
    yy, xx = np.mgrid[0:H, 0:W].astype(float)
    # Pared: blanco roto neutro; más clara en el cono de la lámpara y un poco más gris hacia abajo y los bordes
    base = 236 - 10 * (yy / H) ** 1.6 - 6 * (np.abs(xx / W - .62) * 1.4) ** 2
    cono = np.exp(-(((xx - CX) / 330) ** 2) - (((yy - 40) / 420) ** 2))
    base += 14 * cono
    # Textura de yeso: ruido suave en dos escalas
    n1 = np.asarray(Image.fromarray((rng.random((H, W)) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(2.2)), float) - 127.5
    n2 = np.asarray(Image.fromarray((rng.random((H // 8, W // 8)) * 255).astype("uint8")).resize((W, H), Image.BICUBIC).filter(ImageFilter.GaussianBlur(6)), float) - 127.5
    base += n1 * .07 + n2 * .03
    img = np.stack([base, base - .6, base - 1.6], -1)   # apenas cálido

    # Sombra del lienzo en la pared (luz de arriba: cae hacia abajo y un poco a la derecha)
    sh = [(x + 16, y + 26) for x, y in QUAD]
    img = mezclar(img, capa(lambda d: d.polygon(sh, fill=255), 26), (120, 120, 118), .42)
    img = mezclar(img, capa(lambda d: d.polygon([(x + 4, y + 6) for x, y in QUAD], fill=255), 5), (90, 90, 88), .35)

    # Mueble bajo: cubierta y frente gris claro mate, con su sombra en la pared
    x0, x1 = 820, W + 20
    img = mezclar(img, capa(lambda d: d.rectangle((x0 + 10, MESA - 30, x1, MESA + 10), fill=255), 22), (130, 130, 128), .35)
    img = mezclar(img, capa(lambda d: d.rectangle((x0, MESA, x1, MESA + 14), fill=255)), (206, 205, 202))
    img = mezclar(img, capa(lambda d: d.rectangle((x0, MESA + 14, x1, H), fill=255)), (222, 221, 218))
    img = mezclar(img, capa(lambda d: d.line((x0, MESA + 14, x1, MESA + 14), fill=255, width=2)), (170, 169, 166))
    for gx in (1180, 1540):   # juntas de las puertas
        img = mezclar(img, capa(lambda d: d.line((gx, MESA + 22, gx, H), fill=255, width=2)), (196, 195, 192))
    grad = np.clip((yy - MESA - 14) / (H - MESA), 0, 1)[..., None] * ((xx >= x0)[..., None])
    img = img - grad * 14

    # Florero de cerámica gris sobre el mueble
    vx, vtop = 1640, 655
    def florero(d):
        pts = []
        for t in np.linspace(0, 1, 60):
            y = vtop + t * (MESA - vtop)
            r = 15 + 30 * np.sin(np.pi * min(1, t * 1.15)) ** .8 if t > .08 else 15
            pts.append((vx + r, y))
        d.polygon(pts + [(2 * vx - x, y) for x, y in reversed(pts)], fill=255)
    img = mezclar(img, capa(lambda d: d.ellipse((vx - 40, MESA - 12, vx + 70, MESA + 6), fill=255), 8), (120, 120, 118), .45)
    mv = capa(florero, .8)
    lado = np.clip((xx - vx) / 46, -1, 1)
    tono = 176 + 34 * (-lado) - 18 * np.clip((yy - vtop) / (MESA - vtop), 0, 1)
    img = img * (1 - mv[..., None]) + np.stack([tono, tono, tono - 2], -1) * mv[..., None]
    img = mezclar(img, capa(lambda d: d.ellipse((vx - 15, vtop - 4, vx + 15, vtop + 5), fill=255)), (110, 110, 108))

    # Lámpara de cuadro: brazo y barra negros mate, luz cálida hacia abajo
    def brazo(d):
        d.rectangle((CX - 34, 6, CX + 34, 18), fill=255)       # base en la pared
        d.line((CX, 18, CX, 50), fill=255, width=8)             # brazo
    img = mezclar(img, capa(brazo, 1.2), (24, 24, 24))
    barra = [(CX - 165, 46), (CX + 165, 40), (CX + 165, 56), (CX - 165, 62)]
    img = mezclar(img, capa(lambda d: d.polygon([(x + 6, y + 14) for x, y in barra], fill=255), 10), (120, 120, 118), .35)
    img = mezclar(img, capa(lambda d: d.polygon(barra, fill=255), 1), (22, 22, 22))
    img = mezclar(img, capa(lambda d: d.line((CX - 160, 61, CX + 160, 55), fill=255, width=3), 1.5), (255, 248, 230), .9)
    luz = capa(lambda d: d.polygon([(CX - 160, 62), (CX + 160, 56), (CX + 300, 330), (CX - 300, 340)], fill=255), 60)
    img = img + luz[..., None] * np.array([9, 8, 5.0])

    return Image.fromarray(np.clip(img, 0, 255).astype("uint8"))


if __name__ == "__main__":
    escena().save(OUT, "WEBP", quality=86, method=6)
    print(OUT, os.path.getsize(OUT) // 1024, "KB")
