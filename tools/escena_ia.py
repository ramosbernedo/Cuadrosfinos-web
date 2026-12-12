#!/usr/bin/env python3
"""Escenas tipo foto real con ChatGPT (Codex con la cuenta del plan, ver .claude/skills/chatgpt): el cuadro del catálogo
colgado en un ambiente real, ChatGPT dibuja el cuarto con el lienzo en verde liso y encima va la obra REAL
(la misma imagen del catálogo, con la perspectiva, luz y sombra de la foto). ChatGPT nunca redibuja el cuadro.
De ahí salen historias en foto (JPG 1080 × 1920) o en video con un acercamiento lento (MP4, 7 s).

Uso:  python3 tools/escena_ia.py salida.jpg arcos-terracota [--escena sala-angulo] [--video]
      python3 tools/escena_ia.py --escenas            # lista las escenas
Cada imagen tarda 1–3 min y usa el cupo compartido de ChatGPT (2 pedidos: la escena y el remate de los cantos): de a una, nunca en paralelo.
"""
import argparse, glob, os, random, subprocess, sys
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
    "colgando": "una persona acomodando el cuadro en la pared, sus manos tocan solo los cantos del bastidor, sin tapar el frente, sin cara",
    "cafeteria": "una cafetería con pared de ladrillo, mesa de madera con un café, foto en ángulo",
    "cocina": "una cocina abierta con barra, banquetas y plantas, el cuadro en la pared junto a la barra, foto en diagonal",
    "infantil": "un cuarto de niño con cuna o cama pequeña, peluches y luz suave de ventana, foto en ángulo",
    "estudio-juridico": "un estudio de abogados con escritorio de madera oscura y libros, foto en diagonal",
    # Navidad: decoración real de casa limeña, sin exagerar (nada de catálogo navideño)
    "navidad-sala": "una sala decorada para Navidad: árbol natural con luces cálidas y adornos a un costado (sin tapar el cuadro), regalos envueltos al pie, mantita a cuadros en el sofá, foto en diagonal desde un costado del sofá, el cuadro sobre el sofá",
    "navidad-comedor": "un comedor puesto para la cena de Navidad: mesa de madera con mantel, velas, un centro de mesa con piñas y ramitas, panetón en su caja, foto en diagonal desde una esquina de la mesa",
    "navidad-entrada": "un recibidor decorado para Navidad: consola de madera con un pequeño nacimiento, una guirnalda con lucecitas y una corona en la puerta, foto en ángulo",
    "navidad-dormitorio": "un dormitorio con un toque navideño: lucecitas cálidas, una manta roja a los pies de la cama, un pequeño arbolito en el velador, foto en ángulo desde los pies de la cama",
    "navidad-infantil": "un cuarto de niño en Navidad: cama pequeña con peluches, una media navideña colgada, lucecitas suaves y un arbolito bajito, foto en ángulo",
    "navidad-estudio": "un escritorio en casa en época navideña: laptop, taza de café, una vela y una ramita de pino con adornos, un arbolito al fondo con luces, foto desde un costado de la silla",
    "terraza": "una terraza techada de departamento con vista a la ciudad, sillones de exterior, plantas en macetas de barro, el cuadro en la pared techada, foto en diagonal",
    "sala-moderna": "una sala moderna de departamento nuevo: sofá gris en L, piso de porcelanato claro, mueble bajo de TV y una alfombra, foto en ángulo, el cuadro sobre el sofá",
    "loft": "un loft con pared de concreto expuesto, sillón de cuero marrón, lámpara de pie negra y una planta grande, foto en diagonal",
    "matrimonial": "un dormitorio matrimonial con cama grande, cabecero tapizado, cojines, mesas de noche con lámparas encendidas, el cuadro sobre el cabecero, foto desde un costado",
    "juvenil": "el cuarto de un adolescente: escritorio con computadora, una guitarra apoyada, estante con libros y una cama con edredón, foto en ángulo",
    "gimnasio": "un gimnasio en casa: mancuernas en su rack, una banca, un mat de yoga y un espejo, foto en diagonal",
    "barberia": "una barbería con sillón clásico de cuero, espejo, repisas con productos sin marcas visibles, foto en ángulo",
    "recepcion": "la recepción de una oficina pequeña: counter de madera, dos sillas de espera y una planta, foto en diagonal",
    "sala-reuniones": "una sala de reuniones con mesa larga de madera, sillas ejecutivas negras y una ventana con persianas, foto desde una esquina",
    "biblioteca": "un rincón de lectura con sillón de tela, estante lleno de libros, lámpara de pie encendida y una manta, foto en ángulo",
    "escalera": "la pared junto a una escalera de casa con pasamanos de madera, luz natural de arriba, foto en perspectiva desde abajo de la escalera",
    "casa-playa": "un departamento de playa al sur de Lima: muebles de ratán, cojines claros, luz brillante y el mar al fondo por la ventana, foto en diagonal",
    "oratorio": "un rincón de oración en casa: mesita de madera con una vela encendida, una Biblia abierta, un rosario y flores, el cuadro en la pared encima, foto en ángulo",
}
POR_COLECCION = {"infantil": ["infantil", "infantil", "colgando", "canto"], "oficio": ["consultorio", "escritorio", "estudio-juridico", "canto", "recepcion", "sala-reuniones"],
                 "poder": ["escritorio", "sala-angulo", "consultorio", "pasillo", "loft", "gimnasio", "sala-reuniones", "barberia"],
                 "fe": ["sala-angulo", "comedor", "entrada", "dormitorio", "oratorio", "matrimonial", "escalera"],
                 "botanico": ["cocina", "comedor", "dormitorio", "cafeteria", "terraza", "casa-playa"],
                 "lugares": ["sala-angulo", "pasillo", "comedor", "dormitorio", "sala-moderna", "casa-playa", "escalera"],
                 "abstracto": ["sala-angulo", "sala-frente", "entrada", "comedor", "dormitorio", "sala-moderna", "loft", "matrimonial"],
                 "cosmos": ["dormitorio", "sala-frente", "pasillo", "escritorio", "juvenil", "biblioteca"]}


def escena_para(p, evitar=()):
    op = POR_COLECCION.get(p.get("c"), list(ESCENAS)) + ["sala-angulo", "colgando", "canto", "entrada"]
    if p.get("set"):   # trípticos: son anchos, de cerca no entran en 9:16
        op = [e for e in op if e not in ("canto", "colgando")]
    op = [e for e in op if e not in evitar] or op
    return random.choice(op)


def pedido(p, escena):
    """ChatGPT dibuja la escena con el lienzo en VERDE liso; después ponemos encima la obra real, píxel por píxel."""
    medida = "65 × 45 cm, horizontal" if p.get("o") in ("horizontal", "panoramico") else "45 × 65 cm, vertical"
    n = len(p["set"]) if p.get("set") else 1
    que = (f"{n} lienzos con bastidor de madera de {medida} cada uno, uno al lado del otro con 4 cm de separación" if n > 1
           else f"un lienzo con bastidor de madera de {medida}, sin marco")
    return (f"Genera UNA sola imagen vertical (2:3), calidad alta. Una FOTO REAL tomada con celular en un departamento de Lima, Perú: {ESCENAS[escena]}. "
            f"En la pared está colgado {que}. IMPORTANTE: el frente de {'cada lienzo' if n > 1 else 'el lienzo'} es VERDE CROMA PURO (#00FF00), "
            "liso y uniforme, sin ningún dibujo, textura ni reflejo; solo recibe la luz y la sombra suave del ambiente. "
            "Los CANTOS del bastidor (los costados de 3 cm de grosor que se ven en perspectiva) son MAGENTA PURO (#FF00FF), lisos; "
            "si se mira de frente casi no se ven. "
            "Nada tapa el lienzo (ni manos, ni plantas, ni objetos): sus 4 esquinas se ven completas. "
            "Colgado a la altura correcta y a escala real, con su sombra natural en la pared, sin tocar muebles ni plantas. "
            "Encuadre: el lienzo completo, centrado a lo ancho y lejos de los bordes laterales, con pared libre arriba de él "
            "(el 12 % de arriba de la foto sin lienzo, ahí va el logo). Luz natural de ventana, objetos cotidianos, pequeñas imperfecciones; "
            "nada de catálogo perfecto ni render 3D: colores reales sin saturar, sin brillos mágicos ni bokeh exagerado, "
            "como la foto que manda un cliente por WhatsApp. Deja el tercio de abajo tranquilo (piso, mueble o mesa), porque ahí va texto. "
            "Nada más en la foto es verde. Sin texto, sin logos, sin marcas de agua, sin caras de personas.")


def _esquinas(cnt):
    import cv2, numpy as np
    per = cv2.arcLength(cnt, True)
    for e in (.01, .02, .03, .05, .08):
        ap = cv2.approxPolyDP(cnt, e * per, True)
        if len(ap) == 4:
            pts = ap.reshape(4, 2).astype("float32"); break
    else:
        pts = cv2.boxPoints(cv2.minAreaRect(cnt)).astype("float32")
    c = pts.mean(0); ang = np.arctan2(pts[:, 1] - c[1], pts[:, 0] - c[0])
    pts = pts[np.argsort(ang)]                       # empieza arriba-izquierda, sentido horario
    k = int(np.argmin(pts.sum(1))); return np.roll(pts, -k, 0)


def componer(png, p, salida_png):
    """Cambia el verde por la obra real con su perspectiva, y le deja la luz y sombra que dibujó ChatGPT."""
    import cv2, numpy as np
    im = np.array(Image.open(png).convert("RGB")).astype("float32")
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    verde = ((g > 70) & (g > r * 1.35 + 15) & (g > b * 1.35 + 15)).astype("uint8")
    verde = cv2.morphologyEx(verde, cv2.MORPH_CLOSE, np.ones((7, 7), "uint8"))
    cnts, _ = cv2.findContours(verde, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    n = len(p["set"]) if p.get("set") else 1
    cnts = sorted(cnts, key=cv2.contourArea, reverse=True)[:n]
    if len(cnts) < n or cv2.contourArea(cnts[-1]) < im.shape[0] * im.shape[1] * .01:
        raise RuntimeError("no se encontró el lienzo verde en la foto")
    cnts = sorted(cnts, key=lambda c: cv2.boundingRect(c)[0])        # de izquierda a derecha
    slugs = p["set"] if p.get("set") else [p["s"]]
    out = im.copy()
    frente = np.zeros(im.shape[:2], "uint8")
    caras = []
    for cnt, s in zip(cnts, slugs):
        q = _esquinas(cnt)
        c = q.mean(0); q = c + (q - c) * (1 + 2.5 / max(1, np.abs(q - c).min()))   # 2–3 px más: tapa el borde verde suavizado
        obra = C.obra(s).convert("RGB")
        lado = max(np.linalg.norm(q[1] - q[0]), np.linalg.norm(q[2] - q[3]))   # ancho en la foto
        if obra.width > lado * 1.5:                                           # se reduce antes: deformar mucho hace escalones
            obra = obra.resize((int(lado * 1.5), int(obra.height * lado * 1.5 / obra.width)), Image.LANCZOS)
        obra = np.array(obra).astype("float32")
        h, w = obra.shape[:2]
        M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), q)
        H_, W_ = im.shape[:2]
        # borde con antialias: la máscara se calcula a 4× y se reduce (sin escalones)
        k = 4
        Mk = cv2.getPerspectiveTransform(np.float32([[0, 0], [w, 0], [w, h], [0, h]]), q * k)
        mask = cv2.warpPerspective(np.ones((h, w), "float32"), Mk, (W_ * k, H_ * k), flags=cv2.INTER_LINEAR)
        mask = cv2.resize(mask, (W_, H_), interpolation=cv2.INTER_AREA)
        mask = cv2.GaussianBlur(mask, (0, 0), .6)[..., None]          # la misma suavidad de la foto
        pintada = cv2.warpPerspective(obra, M, (W_, H_), flags=cv2.INTER_CUBIC,
                                      borderMode=cv2.BORDER_REPLICATE)
        pintada = _fotografiar(pintada, im, mask[..., 0], cv2, np)       # la luz, el color y la cámara de la foto
        # grano de la foto: se mide en la pared alrededor del lienzo y se le pone igual a la obra
        anillo = (cv2.dilate((mask[..., 0] > .5).astype("uint8"), np.ones((41, 41), "uint8")) > 0) & (mask[..., 0] < .01)
        gris = im.mean(2)
        ruido = (gris - cv2.GaussianBlur(gris, (0, 0), 1.5))[anillo].std() if anillo.any() else 1.5
        pintada = pintada + np.random.default_rng(0).normal(0, min(4, max(.6, ruido)), pintada.shape[:2])[..., None]
        # canto del bastidor: una línea de luz muy fina en el borde de la tela, como la tela que dobla
        borde = mask[..., 0] - cv2.erode(mask[..., 0], np.ones((3, 3), "uint8"))
        pintada = pintada + borde[..., None] * 10
        # luz: el brillo del verde (normalizado) da sombras y degradados reales del cuarto
        luz = cv2.GaussianBlur(g, (0, 0), 9)
        zona = mask[..., 0] > .9
        ref = np.percentile(luz[zona], 92) if zona.any() else 255
        luz = np.clip(luz / max(ref, 1), .45, 1.06)[..., None]
        out = out * (1 - mask) + pintada * luz * mask
        # quita el reflejo verde que queda en el borde (por dentro y por fuera del lienzo)
        m8 = (mask[..., 0] > .5).astype("uint8")
        frente |= cv2.erode(m8, np.ones((5, 5), "uint8"))
        caras.append((q, obra, luz))
        banda = (cv2.dilate(m8, np.ones((11, 11), "uint8")) > 0) & (cv2.erode(m8, np.ones((5, 5), "uint8")) == 0)
        lim = (out[..., 0] + out[..., 2]) / 2 + 6
        out[banda, 1] = np.minimum(out[banda, 1], lim[banda])
    out = _cantos(im, out, frente, caras, cv2, np)
    Image.fromarray(np.clip(out, 0, 255).astype("uint8")).save(salida_png)
    return salida_png


def _fotografiar(pintada, im, mask, cv2, np):
    """La obra es un archivo digital perfecto; en una foto real se ve con la luz del cuarto y la cámara del celular:
    toma el tinte de la luz (medido en la pared), negros lavados como el resto de la foto, menos saturación,
    trama de tela y la misma suavidad de lente."""
    m = mask > .5
    anillo = (cv2.dilate(m.astype("uint8"), np.ones((61, 61), "uint8")) > 0) & ~(cv2.dilate(m.astype("uint8"), np.ones((9, 9), "uint8")) > 0)
    pared = im[anillo].reshape(-1, 3) if anillo.any() else im.reshape(-1, 3)
    tinte = np.median(pared, 0); tinte = tinte / tinte.mean()
    pintada = pintada * (1 + .65 * (tinte - 1))                       # luz cálida, fría o mixta, como la pared
    gris = pintada.mean(2, keepdims=True)
    pintada = gris + (pintada - gris) * .86                             # el celular no satura como el archivo
    negro = np.percentile(im.mean(2), 1.5)                              # el negro más profundo de la foto
    pintada = negro * .85 + pintada * (1 - negro * .85 / 255)           # sin negros puros
    hh, ww = pintada.shape[:2]
    yy, xx = np.mgrid[0:hh, 0:ww].astype("float32")
    trama = (np.sin(xx * 2.4) + np.sin(yy * 2.4)) * .9                  # trama de la tela, apenas
    pintada = pintada + trama[..., None]
    return cv2.GaussianBlur(pintada, (0, 0), .85)                       # la suavidad de la lente del celular


def _cantos(im, out, frente, caras, cv2, np):
    """Cantos del bastidor. ChatGPT los pinta en magenta, pero su forma no es confiable: de ahí solo se toma de qué
    lado se ven y qué tan anchos son. El canto se arma con la geometría del frente (un costado vertical como máximo y,
    como mucho, uno horizontal), con el color del borde de la obra estirado y más oscuro que el frente.
    Lo magenta que sobre se borra con la pared de alrededor."""
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    mag = ((r > 90) & (b > 90) & (r > g * 1.6 + 20) & (b > g * 1.6 + 20)).astype("uint8")
    H_, W_ = mag.shape
    if mag.sum() < 30:
        return out
    k = 4
    usado = np.zeros((H_, W_), "float32")
    for q, obra, _luz in caras:
        h, w = obra.shape[:2]
        # lados: (punto a, punto b, dirección hacia afuera, borde de la obra que se envuelve)
        lados = {"izq": (q[0], q[3], np.array([-1., 0]), "izq"), "der": (q[1], q[2], np.array([1., 0]), "der"),
                 "arriba": (q[0], q[1], np.array([0, -1.]), "arriba"), "abajo": (q[3], q[2], np.array([0, 1.]), "abajo")}
        grosor = {}
        for nom, (pa, pb, d, _) in lados.items():
            gs = []
            for t in np.linspace(.15, .85, 15):
                p0 = pa + (pb - pa) * t
                n = 0
                for s_ in range(2, 80):
                    x, y = (p0 + d * s_).round().astype(int)
                    if not (0 <= x < W_ and 0 <= y < H_):
                        break
                    if mag[y, x]:
                        n = s_
                    elif s_ - n > 4:
                        break
                gs.append(n)
            grosor[nom] = (np.median(gs[:5]), np.median(gs[-5:]))
        # 3 cm de bastidor frente a 45 cm de lienzo: el costado nunca pasa del 7 % del ancho que se ve del frente
        # (medido en el otro sentido: para un costado vertical, el ancho; para uno horizontal, el alto)
        ancho_f = (np.linalg.norm(q[1] - q[0]) + np.linalg.norm(q[2] - q[3])) / 2
        alto_f = (np.linalg.norm(q[3] - q[0]) + np.linalg.norm(q[2] - q[1])) / 2
        vert = max(("izq", "der"), key=lambda n: sum(grosor[n]))
        hor = max(("arriba", "abajo"), key=lambda n: sum(grosor[n]))
        for nom in (vert, hor):
            tope = (ancho_f if nom in ("izq", "der") else alto_f) * .07
            ta, tb = (min(tope, v + 1.5) if v else 0 for v in grosor[nom])
            if max(ta, tb) < 3:
                continue
            pa, pb, d, _ = lados[nom]
            pa, pb = pa - d * 2, pb - d * 2                               # tapa la costura verde/magenta del pliegue
            dst = np.float32([pa, pb, pb + d * (tb + 3.5), pa + d * (ta + 3.5)])
            ancho = max(4, int(w * .067))
            # tira: filas = hacia afuera (fila 0 = el pliegue), columnas = a lo largo del lado, de pa a pb.
            # El costado lleva el color del borde de la obra estirado (como los lienzos con borde de color): en espejo
            # se veían pedazos del dibujo (el círculo, la espiral) que delataban el montaje.
            borde = {"izq": lambda: obra[:, :3].mean(1), "der": lambda: obra[:, -3:].mean(1),
                     "arriba": lambda: obra[:3].mean(0), "abajo": lambda: obra[-3:].mean(0)}[nom]()
            borde = cv2.GaussianBlur(borde[None].astype("float32"), (0, 0), 2)[0]
            tira = np.ascontiguousarray(np.repeat(borde[None], ancho, 0))
            th, tw = tira.shape[:2]
            src = np.float32([[0, 0], [tw, 0], [tw, th], [0, th]])
            M = cv2.getPerspectiveTransform(src, dst)
            pint = cv2.warpPerspective(tira.astype("float32"), M, (W_, H_), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
            mk = cv2.warpPerspective(np.ones((th, tw), "float32"), cv2.getPerspectiveTransform(src, dst * k), (W_ * k, H_ * k))
            mk = cv2.GaussianBlur(cv2.resize(mk, (W_, H_), interpolation=cv2.INTER_AREA), (0, 0), .6)
            # sombra: el costado recibe menos luz, y más oscuro hacia la pared
            sombra = cv2.warpPerspective(np.tile(np.linspace(.78, .58, th)[:, None], (1, tw)).astype("float32"), M, (W_, H_),
                                         borderMode=cv2.BORDER_REPLICATE)
            pint = cv2.GaussianBlur(pint, (0, 0), .6) * sombra[..., None]
            m3 = (mk * (1 - np.clip(usado, 0, 1)))[..., None]
            out = out * (1 - m3) + pint * m3
            usado = np.maximum(usado, mk)
    # magenta que no quedó cubierto por un canto: se rellena con la pared
    rosa = ((r + b) / 2 - g > 22) & (cv2.dilate(mag, np.ones((9, 9), "uint8")) > 0)    # el borde suavizado del magenta
    resto = (cv2.dilate((rosa | (mag > 0)).astype("uint8"), np.ones((3, 3), "uint8")) > 0) & (usado < .5) & (frente == 0)
    resto = resto.astype("uint8")
    if resto.any():
        o8 = np.clip(out, 0, 255).astype("uint8")
        out = cv2.inpaint(o8, resto, 5, cv2.INPAINT_TELEA).astype("float32") * resto[..., None] + out * (1 - resto[..., None])
    # reflejo rosado del magenta en la pared junto al canto: se le devuelve el tono de la pared
    cerca = (cv2.dilate((frente | (mag > 0)).astype("uint8"), np.ones((61, 61), "uint8")) > 0) & (frente == 0) & (usado < .5)
    lejos = (cv2.dilate(frente, np.ones((141, 141), "uint8")) > 0) & ~cerca & (frente == 0)
    R, G, B = out[..., 0], out[..., 1], out[..., 2]
    if lejos.sum() > 500:
        drg, dbg = np.median((R - G)[lejos]), np.median((B - G)[lejos])
        rosado = np.clip(((B - G) - dbg - 1.5) / 6, 0, 1) * cerca
        rosado = cv2.GaussianBlur(rosado.astype("float32"), (0, 0), 1.5)
        out[..., 0] = R * (1 - rosado) + np.minimum(R, G + drg) * rosado
        out[..., 2] = B * (1 - rosado) + (G + dbg) * rosado
    return out

def generar(p, escena, salida_png, intentos=2):
    """Pide la escena (lienzo verde) a ChatGPT por Codex y pone encima la obra real. Devuelve la ruta del PNG."""
    texto = pedido(p, escena)
    for k in range(intentos):
        antes = set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png")))
        r = subprocess.run(["timeout", "600", "codex", "exec", "--skip-git-repo-check", "--sandbox", "read-only", "-"],
                           input=texto, capture_output=True, text=True)
        nuevos = sorted(set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png"))) - antes, key=os.path.getmtime)
        if not nuevos:
            raise RuntimeError("ChatGPT no devolvió imagen: " + (r.stdout + r.stderr)[-300:])
        verde = salida_png[:-4] + "-verde.png"
        Image.open(nuevos[-1]).convert("RGB").save(verde)
        try:
            componer(verde, p, salida_png)
        except RuntimeError:
            if k == intentos - 1:
                raise
            continue
        try:
            rematar(salida_png, verde)
        except Exception as e:                       # si ChatGPT falla, queda la versión armada
            print("  (no se pudo rematar los cantos:", str(e)[:120], ")")
        return salida_png


REMATE = ("Edita esta foto y devuélvela del MISMO tamaño y encuadre. Es un lienzo colgado en la pared. Haz que se vea como una foto real: "
          "el bastidor de madera forrado en tela tiene 3 cm de grosor; dibuja su costado visible (en perspectiva, del color del borde de la obra, "
          "un poco más oscuro), con el borde de la tela que dobla suave, y la sombra natural del cuadro en la pared según la luz del cuarto. "
          "NO cambies el dibujo del frente del cuadro, ni el cuarto, ni los muebles, ni el encuadre. Sin texto, sin logos.")


def rematar(png, verde):
    """Segunda pasada: ChatGPT dibuja los cantos del bastidor y la sombra sobre la foto armada (así se ven reales) y encima
    se vuelve a pegar el frente exacto de nuestra foto: la obra sigue siendo la del catálogo, píxel por píxel."""
    import cv2, numpy as np
    antes = set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png")))
    subprocess.run(["timeout", "600", "codex", "exec", "--skip-git-repo-check", "--sandbox", "read-only", "-i", png, "-"],
                   input=REMATE, capture_output=True, text=True)
    nuevos = sorted(set(glob.glob(os.path.expanduser("~/.codex/generated_images/*/*.png"))) - antes, key=os.path.getmtime)
    if not nuevos:
        raise RuntimeError("ChatGPT no devolvió imagen")
    b = np.array(Image.open(png).convert("RGB")).astype("float32")
    g = np.array(Image.open(nuevos[-1]).convert("RGB").resize((b.shape[1], b.shape[0]), Image.LANCZOS)).astype("float32")
    v = np.array(Image.open(verde).convert("RGB")).astype("int16")
    m = ((v[..., 1] > 70) & (v[..., 1] > v[..., 0] * 1.35 + 15) & (v[..., 1] > v[..., 2] * 1.35 + 15)).astype("uint8")
    m = cv2.resize(m, (b.shape[1], b.shape[0]), interpolation=cv2.INTER_NEAREST)
    m = cv2.erode(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((7, 7), "uint8")), np.ones((3, 3), "uint8"))
    try:   # por si ChatGPT movió un poco el encuadre
        w = np.eye(2, 3, dtype="float32")
        _, w = cv2.findTransformECC(cv2.cvtColor(b.astype("uint8"), cv2.COLOR_RGB2GRAY).astype("float32"),
                                    cv2.cvtColor(g.astype("uint8"), cv2.COLOR_RGB2GRAY).astype("float32"), w, cv2.MOTION_AFFINE,
                                    (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 100, 1e-5), None, 5)
        g = cv2.warpAffine(g, w, (b.shape[1], b.shape[0]), flags=cv2.INTER_LINEAR + cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    except cv2.error:
        pass
    a = cv2.GaussianBlur(m.astype("float32"), (0, 0), .8)[..., None]
    Image.fromarray(np.clip(b * a + g * (1 - a), 0, 255).astype("uint8")).save(png)
    return png


def centro(png):
    """Centro horizontal (0–1) de los lienzos, para que el recorte 9:16 no los corte."""
    v = png[:-4] + "-verde.png"
    if not os.path.exists(v):
        return .5
    import numpy as np
    a = np.array(Image.open(v).convert("RGB")).astype("int16")
    m = (a[..., 1] > a[..., 0] * 1.35 + 15) & (a[..., 1] > a[..., 2] * 1.35 + 15) & (a[..., 1] > 70)
    xs = np.where(m.any(0))[0]
    return (xs.min() + xs.max()) / 2 / a.shape[1] if len(xs) else .5


def a_historia(png, p):
    """Foto a pantalla completa (9:16) con degradado abajo, nombre, frase corta y precio."""
    foto = Image.open(png).convert("RGB")
    im = Hh.llenar(foto, W, H, centro(png))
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
    foto = Hh.llenar(Image.open(png).convert("RGB"), W, H, centro(png))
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
