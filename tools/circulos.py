#!/usr/bin/env python3
"""Fotos de los círculos de categoría (portada, Sala, Oficina, Dormitorio): img/circulos/<página>.webp

Cada categoría tiene su propia foto, recortada en lo que la representa (la cara del león, la moneda, la cama…),
para que se reconozca en 84 px y no se repita con otra. Se configuran en data/crecimiento.json → fotosCirculos:
  "/cuadros-de-leon/": {"src": "cuadros/leon-fuerza", "x": .5, "y": .4, "z": .55, "luz": 1.15}
    src  imagen de img/ (sin .webp): una obra (cuadros/…) o una foto de ambiente (ambiente/…)
    x, y centro del recorte (0 a 1 del ancho y alto)
    z    lado del recorte como fracción del lado corto (1 = lo más grande posible; menos = más cerca)
    luz  brillo (1 = igual); contraste opcional "con"
    fit  true: la obra entera dentro del círculo, sobre su propio color de fondo (para obras con texto)
Uso: python3 tools/circulos.py   (y luego python3 tools/build.py)
     python3 tools/circulos.py --hoja salida.png   hoja con todos los círculos para revisarlos
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageEnhance

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "img", "circulos")
LADO = 240


def clave(url): return url.strip("/").replace("/", "-") or "inicio"


def foto(cfg):
    im = Image.open(os.path.join(ROOT, "img", cfg["src"] + ".webp")).convert("RGB")
    W, H = im.size
    if cfg.get("fit"):
        bg = im.getpixel((4, 4))
        lado = int(max(W, H) * cfg.get("z", 1.0))
        lienzo = Image.new("RGB", (lado, lado), bg)
        lienzo.paste(im, ((lado - W) // 2, (lado - H) // 2))
        im = lienzo
    else:
        lado = int(min(W, H) * cfg.get("z", 1.0))
        cx, cy = cfg.get("x", .5) * W, cfg.get("y", .5) * H
        x0 = min(max(0, int(cx - lado / 2)), W - lado)
        y0 = min(max(0, int(cy - lado / 2)), H - lado)
        im = im.crop((x0, y0, x0 + lado, y0 + lado))
    im = im.resize((LADO, LADO), Image.LANCZOS)
    if cfg.get("luz", 1) != 1: im = ImageEnhance.Brightness(im).enhance(cfg["luz"])
    if cfg.get("con", 1) != 1: im = ImageEnhance.Contrast(im).enhance(cfg["con"])
    return im


def main():
    D = json.load(open(os.path.join(ROOT, "data", "crecimiento.json"), encoding="utf-8"))
    F = D.get("fotosCirculos", {})
    os.makedirs(OUT, exist_ok=True)
    hechos = []
    for url, cfg in F.items():
        im = foto(cfg)
        im.save(os.path.join(OUT, clave(url) + ".webp"), "WEBP", quality=82, method=6)
        hechos.append((url, im))
    # Ninguna foto repetida entre categorías
    usados = {}
    for url, cfg in F.items():
        k = (cfg["src"], cfg.get("x"), cfg.get("y"))
        if cfg["src"] in usados: print(f"Ojo: {url} usa la misma obra que {usados[cfg['src']]}")
        usados[cfg["src"]] = url
    print(f"círculos: {len(hechos)} en img/circulos/")
    if "--hoja" in sys.argv:
        n = len(hechos); cols = 10; s = 130
        hoja = Image.new("RGB", (cols * s, ((n + cols - 1) // cols) * (s + 24)), "white")
        d = ImageDraw.Draw(hoja)
        mask = Image.new("L", (110, 110), 0); ImageDraw.Draw(mask).ellipse((0, 0, 109, 109), fill=255)
        for i, (url, im) in enumerate(hechos):
            x, y = (i % cols) * s + 10, (i // cols) * (s + 24) + 6
            hoja.paste(im.resize((110, 110)), (x, y), mask)
            d.text((x, y + 114), clave(url).replace("cuadros-", "")[:20], fill="black")
        hoja.save(sys.argv[sys.argv.index("--hoja") + 1])


if __name__ == "__main__":
    main()
