#!/usr/bin/env python3
"""Prepara cuadros para la imprenta: archivo JPG a la medida exacta, 300 dpi, ampliado con IA.

Uso:
  python3 tools/imprimir.py leon-de-juda gorila-respeto          # 30x40 cm (por defecto)
  python3 tools/imprimir.py leon-de-juda --medida 40x60
  python3 tools/imprimir.py ruta/imagen-de-chatgpt.png --nombre jaguar-en-la-selva
  python3 tools/imprimir.py --todos --zip                         # todo el catálogo
  python3 tools/imprimir.py --lista                               # ver los nombres

Qué hace con cada cuadro (lo mismo que se hizo a mano el 28/11/2026 con los 12 primeros):
  1. Toma la imagen de la web (img/cuadros/<nombre>.webp) o la que le pases.
  2. La amplía x4 con IA (Real-ESRGAN), que reconstruye el detalle en vez de estirarla.
  3. Arma el archivo de la medida pedida a 300 dpi:
     - fondo oscuro y parejo -> motivo centrado con margen de seguridad (2.5 cm por defecto)
       rellenado con el mismo fondo, para que el marco solo tape fondo;
     - escena (paisaje, dunas...) -> la imagen completa también queda a 2.5 cm del borde
       y alrededor se continúa la misma escena desenfocada, sin franjas lisas.
  4. Guarda impresion/<nombre>-<medida>cm-300dpi.jpg y una vista previa chica.

El ampliador se instala solo la primera vez (en ~/.cache/cuadrosfinos-ia). Sin tarjeta
gráfica tarda unos 6-10 minutos por cuadro y usa casi 6 GB de memoria.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile, time, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

RAIZ = Path(__file__).resolve().parent.parent
CUADROS = RAIZ / 'img' / 'cuadros'
SALIDA = RAIZ / 'impresion'
VENV = Path(os.environ.get('CUADROS_IA', Path.home() / '.cache' / 'cuadrosfinos-ia'))
DPI = 300
ESCALA_IA = 4


# ---------- catálogo ----------
def catalogo():
    d = json.load(open(RAIZ / 'data' / 'catalogo.json', encoding='utf-8'))
    return {p['s']: p for p in d['productos'] if (CUADROS / f"{p['s']}.webp").exists()}


def origen(arg, nombre=None):
    p = Path(arg)
    if p.suffix and p.exists():
        return p, (nombre or p.stem)
    f = CUADROS / f'{arg}.webp'
    if not f.exists():
        sys.exit(f'No encuentro el cuadro «{arg}». Usa --lista para ver los nombres.')
    return f, (nombre or arg)


# ---------- ampliador con IA ----------
def python_ia():
    exe = VENV / ('Scripts/python.exe' if os.name == 'nt' else 'bin/python')
    if exe.exists():
        return exe
    # realesrgan-ncnn-py publica ruedas para Python 3.8-3.11, no para 3.12+
    base = next((shutil.which(v) for v in ('python3.11', 'python3.10', 'python3.9') if shutil.which(v)), None)
    if not base:
        sys.exit('Para el ampliador con IA hace falta Python 3.11 (o usa --sin-ia).')
    print('Instalando el ampliador con IA (solo la primera vez)…', flush=True)
    subprocess.run([base, '-m', 'venv', str(VENV)], check=True)
    subprocess.run([str(exe), '-m', 'pip', 'install', '-q', 'realesrgan-ncnn-py==2.0.0', 'pillow'], check=True)
    if sys.platform.startswith('linux') and shutil.which('apt-get'):
        # librerías del sistema que necesita (OpenMP y Vulkan)
        subprocess.run('apt-get install -y -q libomp5 libvulkan1 mesa-vulkan-drivers >/dev/null 2>&1 || '
                       '(apt-get update -q >/dev/null 2>&1 && apt-get install -y -q libomp5 libvulkan1 mesa-vulkan-drivers >/dev/null 2>&1)',
                       shell=True)
    return exe


AMPLIAR = r'''
import sys
from PIL import Image
from realesrgan_ncnn_py import Realesrgan
r = Realesrgan(gpuid=int(sys.argv[3]), model=4, tilesize=200)  # 4 = realesrgan-x4plus (fotos e ilustraciones)
r.process_pil(Image.open(sys.argv[1]).convert('RGB')).save(sys.argv[2])
'''


def ampliar_ia(im, gpu):
    exe = python_ia()
    with tempfile.TemporaryDirectory() as t:
        a, b, s = Path(t, 'in.png'), Path(t, 'out.png'), Path(t, 'ampliar.py')
        im.save(a); s.write_text(AMPLIAR)
        r = subprocess.run([str(exe), str(s), str(a), str(b), str(gpu)], capture_output=True, text=True)
        if r.returncode or not b.exists():
            raise RuntimeError('el ampliador falló: ' + (r.stderr or r.stdout)[-400:])
        return Image.open(b).convert('RGB')


# ---------- composición ----------
def fondo(im):
    """Color del borde y si es un fondo oscuro y parejo (entonces lleva margen)."""
    a = np.asarray(im.convert('RGB')).astype(int)
    b = max(4, min(a.shape[:2]) // 60)
    edge = np.concatenate([a[:b].reshape(-1, 3), a[-b:].reshape(-1, 3), a[:, :b].reshape(-1, 3), a[:, -b:].reshape(-1, 3)])
    bg = tuple(int(x) for x in np.median(edge, 0))
    liso = edge.std(0).mean() < 18 and max(bg) < 60
    return bg, liso


def recortar_motivo(im, bg):
    """En fondo liso, recorta al motivo (con un poco de aire) para centrarlo bien."""
    a = np.abs(np.asarray(im.convert('RGB')).astype(int) - np.array(bg)).max(2)
    ys, xs = np.where(a > 28)
    if not len(xs):
        return im
    p = max(im.size) // 80
    return im.crop((max(0, xs.min() - p), max(0, ys.min() - p), min(im.width, xs.max() + p), min(im.height, ys.max() + p)))


def extender(im, W, H, x0, y0):
    """Escena: la imagen completa queda en la zona segura y el espacio de alrededor
    se rellena continuando la misma escena (espejo desenfocado), sin franjas lisas."""
    a = np.asarray(im)
    e = np.pad(a, ((y0, H - y0 - im.height), (x0, W - x0 - im.width), (0, 0)), mode='symmetric')
    ext = Image.fromarray(e)
    borroso = ext.filter(ImageFilter.GaussianBlur(max(4, round(min(W, H) * 0.03))))
    mask = Image.new('L', (W, H), 0)
    mask.paste(difuminado(im.size, 0.025), (x0, y0))
    return Image.composite(ext, borroso, mask)


def difuminado(tam, frac=0.08):
    """Máscara que funde los bordes con el fondo, para que no se note el recuadro."""
    w, h = tam
    d = max(2, round(min(w, h) * frac))
    x = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / d, 0, 1)
    y = np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / d, 0, 1)
    m = np.outer(y, x)
    m = m * m * (3 - 2 * m)  # transición suave
    return Image.fromarray((m * 255).astype(np.uint8), 'L')


def preparar(src, nombre, medida, margen, ia, gpu, motivo):
    t0 = time.time()
    im = Image.open(src).convert('RGB')
    b = max(2, round(min(im.size) * 0.006))  # algunas imágenes traen una línea clara en el borde
    im = im.crop((b, b, im.width - b, im.height - b))
    ancho_cm, alto_cm = medida
    if (im.width > im.height) != (ancho_cm > alto_cm):  # la medida sigue la orientación del cuadro
        ancho_cm, alto_cm = alto_cm, ancho_cm
    W, H = round(ancho_cm / 2.54 * DPI), round(alto_cm / 2.54 * DPI)
    bg, liso = fondo(im)
    # espacio de seguridad: nada del cuadro original a menos de 2.5 cm del borde
    m = 2.5 if margen is None else margen
    nota = ''
    if m:
        if liso and motivo:
            im = recortar_motivo(im, bg)
        mp = round(m / 2.54 * DPI)
        caja = (W - 2 * mp, H - 2 * mp)
        s = min(caja[0] / im.width, caja[1] / im.height)
    else:
        s = max(W / im.width, H / im.height)  # cubre todo: la escena llega al borde
        perdida = 1 - min(W / (im.width * s), H / (im.height * s))
        if perdida > 0.04:
            nota = f' · se recortó un {perdida:.0%} por la diferencia de formato'
    final = (round(im.width * s), round(im.height * s))
    # a la IA le entra la imagen al tamaño justo para que salga x4 a la medida final
    if ia and s > 1.15:
        chico = (max(1, round(final[0] / ESCALA_IA)), max(1, round(final[1] / ESCALA_IA)))
        base = im.resize(chico, Image.LANCZOS) if chico[0] < im.width else im
        im = ampliar_ia(base, gpu)
        nitidez = ImageFilter.UnsharpMask(1.0, 25, 3)
    else:
        nitidez = ImageFilter.UnsharpMask(1.2, 60, 2) if s > 1.15 else None
    im = im.resize(final, Image.LANCZOS)
    if nitidez:
        im = im.filter(nitidez)
    x0, y0 = (W - final[0]) // 2, (H - final[1]) // 2
    if m and not liso:
        out = extender(im, W, H, x0, y0)
    else:
        out = Image.new('RGB', (W, H), bg)
        out.paste(im, (x0, y0), difuminado(final) if m else None)
    SALIDA.mkdir(exist_ok=True)
    f = SALIDA / f'{nombre}-{medida[0]:g}x{medida[1]:g}cm-300dpi.jpg'
    out.save(f, quality=95, dpi=(DPI, DPI), subsampling=0)
    (SALIDA / 'vistas').mkdir(exist_ok=True)
    vista = out.copy(); vista.thumbnail((600, 600)); vista.save(SALIDA / 'vistas' / f.name, quality=85)
    tipo = f'margen {m:g} cm' if m else 'hasta el borde'
    ampl = 'IA x4' if ia and s > 1.15 else ('simple' if s > 1.15 else 'sin ampliar')
    return f, f'{nombre}: {W}x{H} px, {tipo}, ampliación {ampl}, {time.time() - t0:.0f} s{nota}'


def medida_cm(t):
    try:
        a, b = (float(x.replace(',', '.')) for x in t.lower().replace('cm', '').split('x'))
        return a, b
    except ValueError:
        raise argparse.ArgumentTypeError('la medida va como ANCHOxALTO en cm, por ejemplo 30x40')


def main():
    ap = argparse.ArgumentParser(description='Prepara cuadros para imprimir (300 dpi, ampliados con IA).')
    ap.add_argument('cuadros', nargs='*', help='nombre del cuadro (como en la web) o ruta a una imagen')
    ap.add_argument('--medida', type=medida_cm, default=(30, 40), help='ANCHOxALTO en cm (por defecto 30x40)')
    ap.add_argument('--margen', type=float, default=None,
                    help='margen en cm para fondos lisos (por defecto 2.5; 0 = todo hasta el borde)')
    ap.add_argument('--nombre', help='nombre del archivo de salida (cuando pasas una sola imagen)')
    ap.add_argument('--sin-ia', action='store_true', help='ampliación simple, al instante (menos detalle)')
    ap.add_argument('--gpu', type=int, default=-1, help='tarjeta gráfica a usar (0) o -1 para procesador (por defecto)')
    ap.add_argument('--paralelo', type=int, default=0, help='cuántos a la vez (por defecto según la memoria)')
    ap.add_argument('--sin-centrar', action='store_true', help='no recentrar el motivo en fondos lisos')
    ap.add_argument('--todos', action='store_true', help='todo el catálogo')
    ap.add_argument('--zip', action='store_true', help='junta los archivos en impresion/cuadros-<medida>-imprimir.zip')
    ap.add_argument('--lista', action='store_true', help='muestra los nombres de los cuadros')
    a = ap.parse_args()

    cat = catalogo()
    if a.lista:
        for s, p in sorted(cat.items()):
            print(f"{s:38} {p['n']}")
        return
    pedidos = list(cat) if a.todos else a.cuadros
    if not pedidos:
        ap.error('dime qué cuadros (o --todos)')
    trabajos = [origen(c, a.nombre if len(pedidos) == 1 else None) for c in pedidos]

    n = a.paralelo
    if not n:  # cada ampliador usa casi 6 GB de memoria
        try:
            mem = os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 2**30
        except (ValueError, OSError):
            mem = 8
        n = 1 if a.sin_ia else max(1, min(2, int(mem // 7)))
    if not a.sin_ia:
        python_ia()
        print(f'Ampliando {len(trabajos)} con IA, {n} a la vez (6-10 min cada uno sin tarjeta gráfica)…', flush=True)

    hechos = []
    def uno(t):
        try:
            f, msg = preparar(t[0], t[1], a.medida, a.margen, not a.sin_ia, a.gpu, not a.sin_centrar)
            print('LISTO', msg, flush=True); hechos.append(f)
        except Exception as e:
            print('FALLO', t[1], '-', e, flush=True)
    with ThreadPoolExecutor(n) as ex:
        list(ex.map(uno, trabajos))

    if a.zip and hechos:
        z = SALIDA / f'cuadros-{a.medida[0]:g}x{a.medida[1]:g}-imprimir.zip'
        with zipfile.ZipFile(z, 'w', zipfile.ZIP_STORED) as zf:  # sin comprimir: las imágenes quedan idénticas
            for f in sorted(hechos):
                zf.write(f, f.name)
        print('ZIP', z, f'({z.stat().st_size / 2**20:.0f} MB)')
    print(f'{len(hechos)} de {len(trabajos)} listos en {SALIDA}')
    sys.exit(0 if len(hechos) == len(trabajos) else 1)


if __name__ == '__main__':
    main()
