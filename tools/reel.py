#!/usr/bin/env python3
"""Reels para Instagram y Facebook (MP4 1080 × 1920, 30 fps, ~12 s) con los cuadros del catálogo.

Escenas: 1) gancho: el cuadro en una sala (o el lienzo sobre negro) con acercamiento lento y una frase;
         2) uno o más cuadros, cada uno con su nombre y frase; 3) cierre con precio, envío y WhatsApp.
Sale además la portada del reel (JPG) junto al video.

Uso:  python3 tools/reel.py salida.mp4 el-amor-de-cristo --gancho "La mesa de Navidad ya tiene invitado"
      python3 tools/reel.py salida.mp4 leon-fuerza aguila-vision lobo-lealtad --gancho "Tres cuadros para tu oficina" --escena leon-fuerza
Necesita ffmpeg.
"""
import argparse, os, subprocess, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carrusel as C
import historia as Hh

W, H, FPS = 1080, 1920, 30
NEGRO, BLANCO, GRIS_C, CREMA = Hh.NEGRO, Hh.BLANCO, Hh.GRIS_C, Hh.CREMA


def suave(t):
    return t * t * (3 - 2 * t)


def zoom(base, t, z0, z1):
    """Recorta base (más grande que W × H) con un zoom que va de z0 a z1 en t ∈ [0, 1]."""
    z = z0 + (z1 - z0) * suave(t)
    w, h = base.width / z, base.height / z
    x, y = (base.width - w) / 2, (base.height - h) / 2
    return base.resize((W, H), Image.BILINEAR, box=(x, y, x + w, y + h))


def texto_sobre(im, lineas, y, f, color=BLANCO, salto=None, sombra=True):
    d = ImageDraw.Draw(im)
    salto = salto or int(f.size * 1.15)
    for l in lineas:
        if sombra:
            C.centrado(d, y + 3, l, f, (0, 0, 0))
        C.centrado(d, y, l, f, color); y += salto
    return y


def escena_gancho(slug, gancho):
    try:
        esc = Hh.escena(slug)
        if esc.width > esc.height:
            base = Hh.llenar(esc, 1080 * esc.height // 1920, esc.height, .69).resize((int(W * 1.12), int(H * 1.12)), Image.LANCZOS)
        else:
            base = Hh.llenar(esc, esc.width, esc.width * 16 // 9 if esc.width * 16 // 9 <= esc.height else esc.height).resize((int(W * 1.12), int(H * 1.12)), Image.LANCZOS)
    except SystemExit:
        base = Hh.fondo_oscuro(); Hh.poner_cuadro(base, C.BY[slug], 300, 1100, 900)
        base = base.resize((int(W * 1.12), int(H * 1.12)), Image.LANCZOS)
    f = C.archivo(70, 660)
    lineas = C.envolver(ImageDraw.Draw(Image.new("RGB", (1, 1))), gancho.upper(), f, W - 110)[:3]

    def cuadro(t):
        im = zoom(base, t, 1.0, 1.12)
        Hh.degradado(im, 950, 1450, 235)
        a = min(1, t * 4)
        if a > 0:
            capa = im.copy(); texto_sobre(capa, lineas, 1180, f)
            im = Image.blend(im, capa, a)
        return im
    return cuadro


def escena_cuadro(p):
    base = Hh.fondo_oscuro(); fin = Hh.poner_cuadro(base, p, 300, 1050, 900)
    d = ImageDraw.Draw(base)
    y = Hh.textos(d, fin + 60, C.envolver(d, p["n"].upper(), C.archivo(62, 620), W - 140)[:2], C.archivo(62, 620), BLANCO, 72)
    Hh.textos(d, y + 4, C.envolver(d, p.get("f", ""), C.inter(34), W - 220)[:2], C.inter(34), GRIS_C, 46)
    big = base.resize((int(W * 1.08), int(H * 1.08)), Image.LANCZOS)
    return lambda t: zoom(big, t, 1.08, 1.0)


def escena_cierre(ps):
    im = Image.new("RGB", (W, H), NEGRO); d = ImageDraw.Draw(im)
    Hh.marca(im, 420, ancho=300)
    y = Hh.textos(d, 700, ["¿CUÁL VA EN", "TU PARED?"], C.archivo(88, 660), BLANCO, 100)
    precio = min(C.precio(p) for p in ps)
    Hh.pastilla(d, y + 50, f"Desde S/ {precio}", C.inter(46, "SemiBold"), CREMA, NEGRO, alto=100)
    y += 200
    for t in ["Lienzo con bastidor de madera, listo para colgar", "Hecho a pedido en Lima · envío a todo el Perú"]:
        C.centrado(d, y, t, C.inter(34), (215, 212, 206)); y += 50
    C.centrado(d, y + 50, f"WhatsApp {C.CFG['whatsappVisible']}", C.inter(40, "SemiBold"), (37, 211, 102))
    C.centrado(d, y + 115, "Míralo en tu pared: link en la bio", C.inter(32), (170, 166, 160))
    return lambda t: im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida"); ap.add_argument("slugs", nargs="+")
    ap.add_argument("--gancho", required=True, help="frase de los primeros segundos")
    ap.add_argument("--escena", help="cuadro de la escena del gancho (por defecto el primero)")
    a = ap.parse_args()
    faltan = [s for s in a.slugs + ([a.escena] if a.escena else []) if s not in C.BY]
    if faltan:
        raise SystemExit("No están en el catálogo: " + ", ".join(faltan))
    ps = [C.BY[s] for s in a.slugs]
    seg_cuadro = 3.2 if len(ps) == 1 else 2.4
    escenas = [(escena_gancho(a.escena or a.slugs[0], a.gancho), 3.6)] + [(escena_cuadro(p), seg_cuadro) for p in ps] + [(escena_cierre(ps), 3.4)]
    fundido = int(.4 * FPS)
    os.makedirs(os.path.dirname(os.path.abspath(a.salida)), exist_ok=True)
    total = sum(int(s * FPS) for _, s in escenas)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high",
                           "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", a.salida], stdin=subprocess.PIPE)
    portada, n = None, 0
    for i, (fn, seg) in enumerate(escenas):
        k = int(seg * FPS)
        sig = escenas[i + 1][0] if i + 1 < len(escenas) else None
        for j in range(k):
            im = fn(j / max(1, k - 1))
            if sig and j >= k - fundido:   # fundido hacia la escena siguiente
                im = Image.blend(im, sig(0), (j - (k - fundido) + 1) / (fundido + 1))
            if i == 0 and j == int(1.5 * FPS):
                portada = im.copy()
            ff.stdin.write(im.convert("RGB").tobytes()); n += 1
        print(f"  escena {i + 1}/{len(escenas)}", flush=True)
    ff.stdin.close(); ff.wait()
    if ff.returncode:
        raise SystemExit("ffmpeg falló")
    jpg = os.path.splitext(a.salida)[0] + "-portada.jpg"
    portada.save(jpg, "JPEG", quality=90)
    print(f"{a.salida} ({n / FPS:.1f} s, {os.path.getsize(a.salida) / 1e6:.1f} MB) y {jpg}")


if __name__ == "__main__":
    main()
