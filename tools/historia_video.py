#!/usr/bin/env python3
"""Historias en video (MP4 1080 × 1920, 30 fps, 6–8 s, sin sonido) con los cuadros del catálogo. Sale también su portada (JPG).

Plantillas:
  antes <slug> --cuarto sala|dormitorio|estudio    «¿Tu pared se ve así?»: la pared vacía y, de a poco, con el cuadro
  acerca <slug> --cuarto …                         empieza en la textura del cuadro y se aleja hasta ver el cuarto completo
  paneo <slug>                                     recorre la obra de arriba abajo, de cerca, y cierra con nombre y precio

Uso:  python3 tools/historia_video.py salida.mp4 antes arcos-terracota --cuarto sala
Instagram publica historias en video; en Facebook solo las de imagen (tools/redes.py lo maneja solo).
"""
import argparse, os, subprocess, sys
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carrusel as C
import historia as Hh

W, H, FPS = 1080, 1920, 30


def suave(t):
    t = min(1, max(0, t)); return t * t * (3 - 2 * t)


def zoom(img, z, cx, cy):
    """Acerca z veces alrededor de (cx, cy) sin salirse de la imagen."""
    w, h = W / z, H / z
    x = min(max(0, cx - w / 2), W - w); y = min(max(0, cy - h / 2), H - h)
    return img.resize((W, H), Image.BICUBIC, box=(x, y, x + w, y + h))


def con_texto(frame, p, desde, a, **k):
    if a <= 0:
        return frame
    capa = Hh.pared_texto(frame.copy(), p, desde, **k)
    return capa if a >= 1 else Image.blend(frame, capa, a)


def antes(p, cuarto):
    vacia, desde, caja = Hh.pared_base(p, cuarto, con_cuadro=False)
    llena, _, _ = Hh.pared_base(p, cuarto)
    cx, cy = (caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2
    dur = 7.0

    def cuadro(t):
        z = 1 + .07 * suave(t / dur)
        if t < 1.8:
            f = con_texto(zoom(vacia, z, cx, cy), p, desde, 1, titulo="¿Tu pared se ve así?", bajada="", precio=False)
        elif t < 2.6:
            a = suave((t - 1.8) / .8)
            f = Image.blend(zoom(vacia, z, cx, cy), zoom(llena, z, cx, cy), a)
        else:
            f = con_texto(zoom(llena, z, cx, cy), p, desde, suave((t - 3.0) / .6))
        return f
    return cuadro, dur, 4.5


def acerca(p, cuarto):
    llena, desde, caja = Hh.pared_base(p, cuarto)
    cx, cy = (caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2
    z0 = min(4.0, W / max(60, (caja[2] - caja[0]) * .55))      # empieza con el cuadro llenando la pantalla
    dur = 7.0

    def cuadro(t):
        z = z0 + (1 - z0) * suave((t - .4) / 3.6)
        return con_texto(zoom(llena, z, cx, cy), p, desde, suave((t - 4.2) / .6))
    return cuadro, dur, 5.5


def paneo(p):
    obra = C.obra(p["set"][0] if p.get("set") else p["s"])
    ancho = W
    alto = int(obra.height * ancho / obra.width * 1.35)          # 35 % más grande: se ve la textura
    grande = obra.resize((int(ancho * 1.35), alto), Image.LANCZOS)
    final = Hh.producto(p)
    dur = 7.5

    def cuadro(t):
        if t < 5.2:
            u = suave(t / 5.2)
            x = int((grande.width - W) * (.3 + .4 * u)); y = int(max(0, alto - H) * u)
            f = grande.crop((x, y, x + W, y + H)) if alto >= H else grande.resize((W, H))
            return f if t < 4.6 else Image.blend(f, final, suave((t - 4.6) / .6))
        return final
    return cuadro, dur, 6.5


def grabar(fn, dur, salida, t_portada):
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-pix_fmt", "yuv420p", "-profile:v", "high",
                           "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", salida], stdin=subprocess.PIPE)
    portada = None
    for i in range(int(dur * FPS)):
        t = i / FPS
        im = fn(t).convert("RGB")
        if portada is None and t >= t_portada:
            portada = im.copy()
        ff.stdin.write(im.tobytes())
    ff.stdin.close(); ff.wait()
    if ff.returncode:
        raise SystemExit("ffmpeg falló")
    jpg = os.path.splitext(salida)[0] + "-portada.jpg"
    portada.save(jpg, "JPEG", quality=88)
    return jpg


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida"); ap.add_argument("plantilla", choices=["antes", "acerca", "paneo"]); ap.add_argument("slug")
    ap.add_argument("--cuarto", default="sala", choices=["sala", "dormitorio", "estudio"])
    a = ap.parse_args()
    if a.slug not in C.BY:
        raise SystemExit("No está en el catálogo: " + a.slug)
    p = C.BY[a.slug]
    fn, dur, tp = {"antes": lambda: antes(p, a.cuarto), "acerca": lambda: acerca(p, a.cuarto), "paneo": lambda: paneo(p)}[a.plantilla]()
    os.makedirs(os.path.dirname(os.path.abspath(a.salida)), exist_ok=True)
    jpg = grabar(fn, dur, a.salida, tp)
    print(f"{a.salida} ({dur:.1f} s, {os.path.getsize(a.salida) / 1e6:.1f} MB) y {jpg}")


if __name__ == "__main__":
    main()
