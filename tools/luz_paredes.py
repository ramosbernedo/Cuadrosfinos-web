"""Mapas de luz de las paredes de la ficha (img/ambiente/luz-<pared>.webp).

Guardan solo la luz de sol que entra por la ventana: lo que la pared tiene de más sobre su luz de fondo,
dentro de la zona de pared donde cae el sol (sin muebles ni personas). La ficha los pone sobre el cuadro
con «screen», así esa luz también cae en el cuadro y no se corta en su borde.   python3 tools/luz_paredes.py
"""
import numpy as np
from PIL import Image, ImageFilter
from pathlib import Path

AMB = Path(__file__).resolve().parent.parent / "img" / "ambiente"
# zona con sol de cada foto, en % (x0, x1, y0, y1): solo pared lisa
PAREDES = {"pared-sala-2": (6, 32, 0, 70), "pared-estudio": (74, 92, 15, 66)}
LADO = 500

def min_h(a, r):   # mínimo en una ventana horizontal (las rayas de sol son angostas)
    p = np.pad(a, ((0, 0), (r, r)), mode="edge")
    return np.min(np.stack([p[:, i:i + a.shape[1]] for i in range(2 * r + 1)]), axis=0)

for n, (x0, x1, y0, y1) in PAREDES.items():
    a = np.asarray(Image.open(AMB / f"{n}.webp").convert("RGB").resize((LADO, LADO), Image.LANCZOS)).astype(float)
    oscuro = a.mean(2) < 110   # marcos de ventana y muebles: no cuentan como pared de fondo
    b = a.copy(); b[oscuro] = 255
    fondo = np.stack([min_h(b[..., c], 40) for c in range(3)], -1)
    fondo[oscuro] = a[oscuro]
    fondo = np.asarray(Image.fromarray(fondo.astype("uint8")).filter(ImageFilter.GaussianBlur(5))).astype(float)
    extra = np.clip(a - fondo, 0, 255)
    m = np.zeros((LADO, LADO)); s = LADO / 100
    m[int(y0 * s):int(y1 * s), int(x0 * s):int(x1 * s)] = 1
    m = np.asarray(Image.fromarray((m * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(8))).astype(float) / 255
    luz = Image.fromarray((extra * m[..., None]).astype("uint8")).filter(ImageFilter.GaussianBlur(1))
    luz.save(AMB / f"luz-{n}.webp", quality=80, method=6)
    print(n, "->", f"luz-{n}.webp")
