#!/usr/bin/env python3
"""Estándar de imágenes del catálogo web (la imprenta tiene el suyo: tools/imprimir.py).

  Obra (ficha y zoom): cabe en 1200 × 1800 px (horizontales: 1800 × 1200), WebP calidad 84,
                      máximo 200 KB (si pesa más, se baja la calidad hasta 70).
  Miniatura (catálogo): 600 px de ancho (horizontales: 840), WebP calidad 74.

Uso:  python3 tools/normalizar.py            normaliza y regenera miniaturas
      python3 tools/normalizar.py --informe  solo muestra qué cumple y qué no

- Las obras más grandes que el estándar se reducen; las que ya cumplen no se vuelven a comprimir
  (cada compresión pierde calidad). Nunca se agrandan: el informe las separa en cumple (lado corto ≥ 1000 px),
  aceptable (≥ 800) y por redibujar (menos); lo redibujado apunta a 1200 × 1800 (la ampliación con IA es solo para la imprenta).
- img/cuadros/base/ (fondos de los personalizados) no se toca.
"""
import io, os, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "img", "cuadros")
OBRA_V, OBRA_H = (1200, 1800), (1800, 1200)
MINI_V, MINI_H = 600, 840
Q_OBRA, Q_MINI = 84, 74
PESO_MAX, Q_MIN = 200 * 1024, 70
# Niveles por el lado corto: desde 1000 px cumple, desde 800 es aceptable, menos se redibuja
CUMPLE, ACEPTABLE = 1000, 800


def caja(im): return OBRA_H if im.width > im.height * 1.05 else OBRA_V


def escala(im):
    bw, bh = caja(im)
    return min(bw / im.width, bh / im.height)


def obras():
    return sorted(f for f in os.listdir(SRC) if f.endswith(".webp"))


def informe():
    nivel = {"cumple": [], "aceptable": [], "redibujar": []}
    for f in obras():
        im = Image.open(os.path.join(SRC, f))
        c = min(im.size)
        nivel["cumple" if c >= CUMPLE else "aceptable" if c >= ACEPTABLE else "redibujar"].append((f, im.size))
    return nivel


def normalizar():
    red = 0
    for f in obras():
        p = os.path.join(SRC, f)
        im = Image.open(p)
        s = escala(im)
        if s < 1 or os.path.getsize(p) > PESO_MAX:
            im = im.convert("RGB")
            if s < 1: im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
            q = Q_OBRA
            while True:
                buf = io.BytesIO(); im.save(buf, "WEBP", quality=q, method=6)
                if buf.tell() <= PESO_MAX or q <= Q_MIN: break
                q -= 2
            open(p, "wb").write(buf.getvalue())
            red += 1
            print(f"  {f}: {im.width}×{im.height}, calidad {q}, {buf.tell() // 1024} KB")
    print("obras ajustadas al estándar:", red)
    os.makedirs(os.path.join(SRC, "t"), exist_ok=True)
    for f in obras():
        im = Image.open(os.path.join(SRC, f)).convert("RGB")
        w = MINI_V if im.width <= im.height else MINI_H
        if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        im.save(os.path.join(SRC, "t", f), "WEBP", quality=Q_MINI, method=6)
    print("miniaturas regeneradas:", len(obras()))


if __name__ == "__main__":
    if "--informe" not in sys.argv: normalizar()
    for k, l in informe().items():
        print(f"\n{k.capitalize()} ({len(l)}):")
        for f, (w, h) in l: print(f"  {f}  {w}×{h}")
