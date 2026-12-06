#!/usr/bin/env python3
"""Mantiene SIEMPRE 10 historias «Por revisar» en el panel (Marketing → Historias), listas para que el dueño apruebe.

Cuenta las historias pendientes (o con cambios pedidos); si hay menos de 10, prepara las que falten y las sube sin hora
(el panel les da la próxima hora libre al aprobarlas). Reglas:
  · variedad: nunca dos seguidas de la misma colección ni del mismo cuadro, y no repite cuadros de las últimas 30 historias;
  · color: sobre todo cuadros a color; como mucho 1 de cada 4 en blanco y negro;
  · estilos que rotan (nunca dos seguidos iguales): el cuadro a escala en un ambiente real (sala, dormitorio, escritorio),
    videos cortos (antes y después, acercamiento, paneo de la obra), diseño claro tipo revista, detalle de la obra,
    fotos de ambiente, «¿A o B?» y, pocas, el cuadro solo con su precio.
Cada historia guarda en su texto (nota interna) los cuadros que usa: «Cuadro: … [slug]».

Uso:  python3 tools/historias_auto.py              # completa hasta 10
      python3 tools/historias_auto.py --hasta 12 --probar   # solo genera las imágenes en /tmp, sin subir
"""
import argparse, json, os, random, re, subprocess, sys, tempfile, time
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import carrusel as C
import historia as Hh
import historia_video as HV
import redes

ROOT = C.ROOT


def colorido(p):
    """Medida de color de Hasler y Süsstrunk: ~0 en blanco y negro (aunque sea sepia), 20 o más en cuadros a color."""
    s = p["set"][0] if p.get("set") else p["s"]
    try:
        a = np.asarray(Image.open(os.path.join(ROOT, "img", "cuadros", s + ".webp")).convert("RGB").resize((100, 150)), float)
    except OSError:
        return None
    rg, yb = a[..., 0] - a[..., 1], .5 * (a[..., 0] + a[..., 1]) - a[..., 2]
    return float(np.hypot(rg.std(), yb.std()) + .3 * np.hypot(rg.mean(), yb.mean()))


def catalogo():
    ps = []
    for p in C.CAT["productos"]:
        if not p.get("i") or p.get("q") or p.get("p"):   # sin personalizados: necesitan los datos del cliente
            continue
        k = colorido(p)
        if k is None:
            continue
        ps.append({**p, "color": k >= 20})
    return ps


def tiene_escena(s):
    return any(os.path.exists(os.path.join(ROOT, "img", "ambiente", f"{n}.webp")) for n in (f"navidad-{s}-m", f"portada-{s}"))


def recientes():
    """Historias recientes y en cola: [(estado, [slugs], colección del primero)] de la más vieja a la más nueva."""
    filas, _ = redes.sql("SELECT id, estado, texto FROM publicaciones WHERE tipo = 'historia' ORDER BY id DESC LIMIT 40")
    out = []
    for f in reversed(filas):
        m = re.search(r"\[([a-z0-9,-]+)\]", f["texto"] or "")
        out.append((f["estado"], m.group(1).split(",") if m else []))
    return out


def cuarto_para(p, antes):
    a, c = p.get("a", []), p.get("c")
    op = []
    if c == "infantil" or "dormitorio" in a:
        op.append("dormitorio")
    if c in ("oficio", "poder") or "oficina" in a:
        op.append("estudio")   # la pared de la oficina deja el cuadro muy chico
    if not op or "sala" in a or "comedor" in a or "entrada" in a:
        op.append("sala")
    distintos = [x for x in op if x != antes] or op
    return random.choice(distintos)


def elegir(pool, usados, col_antes, color):
    cand = [p for p in pool if p["s"] not in usados and p["c"] != col_antes and p["color"] == color]
    if not cand:
        cand = [p for p in pool if p["s"] not in usados and p["c"] != col_antes]
    if not cand:
        return None
    return random.choices(cand, weights=[(p.get("pts") or 5) ** 2 for p in cand])[0]


def planear(n, pool, hist):
    usados = {s for _, ss in hist for s in ss}
    by = {p["s"]: p for p in pool}
    ult = [ss for _, ss in hist if ss]
    col_antes = by[ult[-1][0]]["c"] if ult and ult[-1][0] in by else None
    colores = [by[ss[0]]["color"] for ss in ult if ss[0] in by]   # True = a color
    cuarto_antes, plan, tipo_antes = None, [], None
    for _ in range(n):
        # como mucho 1 en blanco y negro cada 4 historias
        color = True if False in colores[-3:] else random.random() >= .25
        estilos = {"pared": 24, "video-antes": 14, "video-acerca": 10, "video-paneo": 7, "editorial": 14, "detalle": 10,
                   "ambiente": 8, "versus": 8, "producto": 5}
        estilos.pop(tipo_antes, None)               # nunca dos seguidas del mismo estilo
        tipo = random.choices(list(estilos), weights=list(estilos.values()))[0]
        p = elegir(pool, usados, col_antes, color)
        if not p:
            break
        if tipo == "ambiente" and not tiene_escena(p["s"]):
            esc = [q for q in pool if q["s"] not in usados and q["c"] != col_antes and tiene_escena(q["s"])]
            p, tipo = (random.choice(esc), "ambiente") if esc else (p, "pared")
        if tipo in ("producto", "editorial", "detalle", "video-paneo") and not p["color"]:
            tipo = "pared" if tipo_antes != "pared" else "video-antes"
        if tipo in ("detalle", "video-paneo") and p.get("set"):
            tipo = "editorial"
        item = {"tipo": tipo, "ps": [p]}
        if tipo in ("pared", "video-antes", "video-acerca"):
            item["cuarto"] = cuarto_antes = cuarto_para(p, cuarto_antes)
        if tipo == "versus":
            par = [q for q in pool if q["c"] == p["c"] and q["s"] not in usados and q["s"] != p["s"] and q["color"] == p["color"] and not q.get("set")]
            if par and not p.get("set"):
                item["ps"].append(random.choice(par))
            else:
                item = {"tipo": "pared", "ps": [p], "cuarto": cuarto_para(p, cuarto_antes)}
        for q in item["ps"]:
            usados.add(q["s"])
        col_antes = p["c"]
        colores.append(p["color"])
        tipo_antes = item["tipo"]
        plan.append(item)
    return plan


PREGUNTA = {"abstracto": "¿Cuál va en tu sala?", "botanico": "¿Cuál le da vida a tu pared?", "fe": "¿Cuál bendice tu casa?",
            "poder": "¿Cuál va en tu oficina?", "infantil": "¿Cuál para su cuarto?", "lugares": "¿A dónde viajas hoy?",
            "cosmos": "¿Cuál va contigo?", "oficio": "¿Cuál va en tu consultorio?"}


def generar(item, ruta):
    """Crea la historia; devuelve (título, nota, [archivos])."""
    ps, t = item["ps"], item["tipo"]
    p = ps[0]
    lugar = {"sala": "en la sala", "dormitorio": "en el dormitorio", "estudio": "en el escritorio"}
    if t.startswith("video-"):
        mp4 = ruta[:-4] + ".mp4"
        fn, dur, tp = {"video-antes": lambda: HV.antes(p, item["cuarto"]), "video-acerca": lambda: HV.acerca(p, item["cuarto"]),
                       "video-paneo": lambda: HV.paneo(p)}[t]()
        jpg = HV.grabar(fn, dur, mp4, tp)
        nombre = {"video-antes": f"antes y después {lugar.get(item.get('cuarto'), '')}", "video-acerca": f"acercamiento {lugar.get(item.get('cuarto'), '')}",
                  "video-paneo": "recorrido de la obra"}[t]
        nota = f"Cuadro: {p['n']} · video {nombre} [{p['s']}]"
        return f"🎬 {p['n']} · {nombre}", nota, [mp4, jpg]
    if t == "editorial":
        im = Hh.editorial(p); titulo = f"{p['n']} · diseño claro"
    elif t == "detalle":
        im = Hh.detalle(p); titulo = f"{p['n']} · de cerca"
    elif t == "pared":
        im = Hh.pared(p, item["cuarto"])
        titulo = f"{p['n']} · {lugar[item['cuarto']]}"
    elif t == "ambiente":
        im = Hh.ambiente(p); titulo = f"{p['n']} · ambiente"
    elif t == "versus":
        im = Hh.versus(ps[0], ps[1], PREGUNTA.get(p["c"], "¿Cuál va en tu pared?")); titulo = f"¿A o B? {ps[0]['n']} / {ps[1]['n']}"
    else:
        sello = "MÁS PEDIDO" if p.get("t") else "NUEVO" if p.get("nw") else None
        im = Hh.producto(p, sello); titulo = f"{p['n']} · precio"
    im.save(ruta, "JPEG", quality=90, optimize=True, progressive=True)
    nota = f"Cuadro: {' / '.join(q['n'] for q in ps)} · {t}{' ' + item.get('cuarto', '') if t == 'pared' else ''} [{','.join(q['s'] for q in ps)}]"
    return titulo, nota, [ruta]


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--hasta", type=int, default=10); ap.add_argument("--probar", action="store_true")
    a = ap.parse_args()
    random.seed(time.time())
    redes.columnas()
    hist = recientes()
    por_revisar = sum(1 for e, _ in hist if e in ("pendiente", "cambios"))
    faltan = a.hasta - por_revisar
    print(f"Historias por revisar: {por_revisar}/{a.hasta}")
    if faltan <= 0:
        return
    plan = planear(faltan, catalogo(), hist)
    tmp = tempfile.mkdtemp(prefix="historias-")
    for i, item in enumerate(plan, 1):
        ruta = os.path.join(tmp, f"{i:02d}.jpg")
        titulo, nota, archivos = generar(item, ruta)
        if a.probar:
            print("  ", archivos[0], "·", titulo); continue
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "redes.py"), "nuevo", "--formato", "historia", "--titulo", titulo, "--texto", nota]
                           + (["--redes", "instagram"] if archivos[0].endswith(".mp4") else []) + archivos, capture_output=True, text=True)
        print("  ", (r.stdout.strip().splitlines() or [r.stderr.strip()])[-1])
    if len(plan) < faltan:
        print(f"⚠️ Solo alcanzaron {len(plan)} cuadros sin repetir; faltan {faltan - len(plan)}")


if __name__ == "__main__":
    main()
