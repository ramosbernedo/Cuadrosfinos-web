#!/usr/bin/env python3
"""Mantiene SIEMPRE 10 historias «Por revisar» en el panel (Marketing → Historias), listas para que el dueño apruebe.

Cuenta las historias pendientes (o con cambios pedidos); si hay menos de 10, prepara las que falten y las sube sin hora
(el panel les da la próxima hora libre al aprobarlas). Reglas:
  · variedad: nunca dos seguidas de la misma colección ni del mismo cuadro, y no repite cuadros de las últimas 30 historias;
  · color: sobre todo cuadros a color; como mucho 1 de cada 4 en blanco y negro;
  · escenarios: la mayoría con el cuadro a escala en un ambiente real (sala, dormitorio, escritorio),
    algunas en las fotos de ambiente, «¿A o B?» y, pocas, el cuadro solo con su precio.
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
        tipo = random.choices(["pared", "ambiente", "versus", "producto"], weights=[70, 12, 10, 8])[0]
        if tipo == tipo_antes and tipo != "pared":
            tipo = "pared"
        p = elegir(pool, usados, col_antes, color)
        if not p:
            break
        if tipo == "ambiente" and not tiene_escena(p["s"]):
            esc = [q for q in pool if q["s"] not in usados and q["c"] != col_antes and tiene_escena(q["s"])]
            p, tipo = (random.choice(esc), "ambiente") if esc else (p, "pared")
        if tipo == "producto" and not p["color"]:
            tipo = "pared"
        item = {"tipo": tipo, "ps": [p]}
        if tipo == "pared":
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
    ps, t = item["ps"], item["tipo"]
    p = ps[0]
    if t == "pared":
        im = Hh.pared(p, item["cuarto"])
        titulo = f"{p['n']} · {Hh.CUARTO[item['cuarto']].lower()}"
    elif t == "ambiente":
        im = Hh.ambiente(p); titulo = f"{p['n']} · ambiente"
    elif t == "versus":
        im = Hh.versus(ps[0], ps[1], PREGUNTA.get(p["c"], "¿Cuál va en tu pared?")); titulo = f"¿A o B? {ps[0]['n']} / {ps[1]['n']}"
    else:
        sello = "MÁS PEDIDO" if p.get("t") else "NUEVO" if p.get("nw") else None
        im = Hh.producto(p, sello); titulo = f"{p['n']} · precio"
    im.save(ruta, "JPEG", quality=90, optimize=True, progressive=True)
    nota = f"Cuadro: {' / '.join(q['n'] for q in ps)} · {t}{' ' + item.get('cuarto', '') if t == 'pared' else ''} [{','.join(q['s'] for q in ps)}]"
    return titulo, nota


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
        titulo, nota = generar(item, ruta)
        if a.probar:
            print("  ", ruta, "·", titulo); continue
        r = subprocess.run([sys.executable, os.path.join(ROOT, "tools", "redes.py"), "nuevo", "--formato", "historia", "--titulo", titulo, "--texto", nota, ruta],
                           capture_output=True, text=True)
        print("  ", (r.stdout.strip().splitlines() or [r.stderr.strip()])[-1])
    if len(plan) < faltan:
        print(f"⚠️ Solo alcanzaron {len(plan)} cuadros sin repetir; faltan {faltan - len(plan)}")


if __name__ == "__main__":
    main()
