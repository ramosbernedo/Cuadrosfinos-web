#!/usr/bin/env python3
"""Escenas tipo foto real con ChatGPT (Codex con la cuenta del plan, ver .claude/skills/chatgpt): el cuadro del catálogo
colgado en un ambiente real, dibujado completo por la IA (luz, sombra y perspectiva propias, sin montaje).
De ahí salen historias en foto (JPG 1080 × 1920) o en video con un acercamiento lento (MP4, 7 s).

Uso:  python3 tools/escena_ia.py salida.jpg arcos-terracota [--escena sala-angulo] [--video]
      python3 tools/escena_ia.py --escenas            # lista las escenas
Cada imagen tarda 1–3 min y usa el cupo compartido de ChatGPT: de a una, nunca en paralelo.
"""
import argparse, glob, os, random, subprocess, sys, tempfile
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carrusel as C
import historia as Hh

W, H = 1080, 1920
# Vistas variadas, muchas en ángulo (al dueño le gustan las «esquineadas», no solo de frente)
ESCENAS = {
    "sala-angulo": "una sala con sofá de tela y cojines, foto tomada en diagonal desde un costado del sofá, el cuadro sobre el sofá",
    "sala-frente": "una sala acogedora con sofá, mesa de centro con una taza y un libro, foto de frente desde la puerta",
    "dormitorio": "un dormitorio con cabecero de madera, velador con lámpara encendida, foto en ángulo desde los pies de la cama",
    "comedor": "un comedor con mesa de madera, sillas y una planta, foto en diagonal desde una esquina de la mesa",
    "entrada": "un recibidor junto a la puerta con una consola de madera, un canasto y unas llaves, foto en ángulo",
    "escritorio": "un escritorio en casa con laptop, lámpara y taza de café, foto desde un costado de la silla",
    "consultorio": "un consultorio u oficina pequeña con escritorio, silla y estante con libros, foto en diagonal",
    "pasillo": "un pasillo con piso de madera y luz de ventana al fondo, el cuadro en la pared lateral, foto en perspectiva",
    "canto": "el lienzo en la pared visto en ángulo de 45 grados, de cerca pero COMPLETO, se ve el canto del bastidor y la textura de la tela",
    "colgando": "una persona colgando el cuadro en la pared, solo se ven sus manos y brazos, sin cara",
    "cafeteria": "una cafetería con pared de ladrillo, mesa de madera con un café, foto en ángulo",
    "cocina": "una cocina abierta con barra, banquetas y plantas, el cuadro en la pared junto a la barra, foto en diagonal",
    "infantil": "un cuarto de niño con cuna o cama pequeña, peluches y luz suave de ventana, foto en ángulo",
    "estudio-juridico": "un estudio de abogados con escritorio de madera oscura y libros, foto en diagonal",
}
POR_COLECCION = {"infantil": ["infantil", "infantil", "colgando", "canto"], "oficio": ["consultorio", "escritorio", "estudio-juridico", "canto"],
                 "poder": ["escritorio", "sala-angulo", "consultorio", "pasillo"], "fe": ["sala-angulo", "comedor", "entrada", "dormitorio"],
                 "botanico": ["cocina", "comedor", "dormitorio", "cafeteria"], "lugares": ["sala-angulo", "pasillo", "comedor", "dormitorio"],
                 "abstracto": ["sala-angulo", "sala-frente", "entrada", "comedor", "dormitorio"], "cosmos": ["dormitorio", "sala-frente", "pasillo", "escritorio"]}


def escena_para(p, evitar=()):
    op = POR_COLECCION.get(p.get("c"), list(ESCENAS)) + ["sala-angulo", "colgando", "canto", "entrada"]
    if p.get("set"):   # trípticos: son anchos, de cerca no entran en 9:16
        op = [e for e in op if e not in ("canto", "colgando")]
    op = [e for e in op if e not in evitar] or op
    return random.choice(op)


def pedido(p, escena):
    medida = "65 × 45 cm, horizontal" if p.get("o") in ("horizontal", "panoramico") else "45 × 65 cm, vertical"
    return (f"Genera UNA sola imagen vertical (2:3), calidad alta. Una FOTO REAL tomada con celular en un departamento de Lima, Perú: {ESCENAS[escena]}. "
            f"En la pared está colgado el cuadro de la imagen adjunta: un lienzo con bastidor de madera de {medida}, sin marco, "
            "con EXACTAMENTE el mismo diseño, composición y colores de la referencia (no lo cambies ni lo simplifiques). "
            "Colgado a la altura correcta, a escala real, con su sombra natural y la luz del ambiente, sin tocar muebles ni plantas. "
            "Luz natural de ventana, pequeñas imperfecciones, objetos cotidianos; nada de catálogo perfecto ni render 3D. "
            "Encuadre: el cuadro se ve COMPLETO (ningún borde cortado), centrado a lo ancho y lejos de los bordes laterales de la foto, con pared libre arriba de él (el 12 % de arriba de la foto sin cuadro, ahí va el logo). "
            "Deja el tercio de abajo de la foto tranquilo (piso, mueble o mesa), sin objetos importantes, porque ahí va texto. "
            "Sin texto, sin logos, sin marcas de agua, sin caras de personas.")


def generar(p, escena, salida_png):
    """Pide la foto a ChatGPT por Codex. Devuelve la ruta del PNG (1024 × 1536)."""
    ref = os.path.join(tempfile.mkdtemp(), "ref.png")
    s = p["set"][0] if p.get("set") else p["s"]
    if p.get("set"):   # tríptico o díptico: las piezas juntas como referencia
        piezas = [C.obra(x) for x in p["set"]]; h = 900; ws = [int(im.width * h / im.height) for im in piezas]
        ref_im = Image.new("RGB", (sum(ws) + 40 * (len(ws) - 1), h), "white"); x = 0
        for im, w in zip(piezas, ws):
            ref_im.paste(im.resize((w, h)), (x, 0)); x += w + 40
        ref_im.save(ref)
    else:
        C.obra(s).save(ref)
    antes = set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png")))
    texto = pedido(p, escena)
    if p.get("set"):
        texto = texto.replace("el cuadro de la imagen adjunta", f"el conjunto de {len(p['set'])} lienzos de la imagen adjunta, uno al lado del otro con poca separación; foto tomada desde lejos para que entren los tres completos, con pared libre a ambos lados")
    r = subprocess.run(["timeout", "600", "codex", "exec", "--skip-git-repo-check", "--sandbox", "read-only", "-i", ref, "-"],
                       input=texto, capture_output=True, text=True)
    nuevos = sorted(set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png"))) - antes, key=os.path.getmtime)
    if not nuevos:
        raise RuntimeError("ChatGPT no devolvió imagen: " + (r.stdout + r.stderr)[-300:])
    Image.open(nuevos[-1]).convert("RGB").save(salida_png)
    return salida_png


def a_historia(png, p):
    """Foto a pantalla completa (9:16) con degradado abajo, nombre, frase corta y precio."""
    foto = Image.open(png).convert("RGB")
    im = Hh.llenar(foto, W, H)
    Hh.degradado(im, 1260, 1700, 235); Hh.degradado(im, 260, 0, 90, abajo=False)
    d = ImageDraw.Draw(im)
    Hh.marca(im, 150)
    y = Hh.textos(d, 1360, C.envolver(d, p["n"].upper(), C.archivo(58, 640), W - 140)[:2], C.archivo(58, 640), Hh.BLANCO, 68)
    y = Hh.textos(d, y + 2, C.envolver(d, p.get("f", ""), C.inter(31), W - 220)[:2], C.inter(31), (232, 228, 222), 42)
    Hh.pastilla(d, y + 24, f"Desde S/ {C.precio(p)}", C.inter(36, "SemiBold"), Hh.CREMA, Hh.NEGRO, alto=80)
    Hh.cierre(d, y + 134)
    return im


def a_video(png, p, salida):
    """Acercamiento lento sobre la foto (7 s) y el texto que aparece al final."""
    import historia_video as HV
    foto = Hh.llenar(Image.open(png).convert("RGB"), W, H)
    final = a_historia(png, p)

    def cuadro(t):
        f = HV.zoom(foto, 1.12 - .12 * HV.suave(t / 7), W / 2, H * .38)
        return f if t < 4.2 else Image.blend(f, final, HV.suave((t - 4.2) / .7))
    return HV.grabar(cuadro, 7.0, salida, 6.0)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("salida", nargs="?"); ap.add_argument("slug", nargs="?")
    ap.add_argument("--escena", choices=list(ESCENAS)); ap.add_argument("--video", action="store_true"); ap.add_argument("--escenas", action="store_true")
    a = ap.parse_args()
    if a.escenas:
        for k, v in ESCENAS.items():
            print(f"{k:<18} {v}")
        return
    if a.slug not in C.BY:
        raise SystemExit("No está en el catálogo: " + str(a.slug))
    p = C.BY[a.slug]
    esc = a.escena or escena_para(p)
    png = os.path.splitext(a.salida)[0] + "-foto.png"
    generar(p, esc, png)
    if a.video:
        print(a_video(png, p, os.path.splitext(a.salida)[0] + ".mp4"))
    else:
        a_historia(png, p).save(a.salida, "JPEG", quality=90); print(a.salida)


if __name__ == "__main__":
    main()
