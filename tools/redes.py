#!/usr/bin/env python3
"""Publicaciones para Instagram y Facebook, con aprobación en el panel.

Flujo: Claude arma el carrusel → `nuevo` lo sube como «Por revisar» al panel (Marketing → Publicaciones) →
el dueño aprueba, edita el texto o pide cambios → `publicar` publica las aprobadas en Instagram y Facebook.

Necesita salir a internet por el proxy de la sesión de Claude, que agrega solo las credenciales de
api.cloudflare.com (base de datos D1) y graph.facebook.com (token del usuario del sistema «Claude» del portafolio
Cuadros Finos). No hay claves en este archivo ni en variables de entorno.

Uso:
  python3 tools/redes.py lista                                   # estado de todas
  python3 tools/redes.py nuevo --titulo "Más pedidos" --texto texto.txt 1.jpg 2.jpg …
  python3 tools/redes.py actualizar 3 [--texto texto.txt] [1.jpg 2.jpg …]   # tras «Pedir cambios»: vuelve a «Por revisar»
  python3 tools/redes.py publicar [--id 3]                       # publica las aprobadas
"""
import argparse, json, os, subprocess, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CF_CUENTA = "8010e034e84e8ee03b4f7fd9a62d1838"
D1 = "2d252c9a-44d5-4a6f-bd3f-472df16455bd"
GRAPH = "https://graph.facebook.com/v23.0"
IG_USUARIO = "17841424337636315"     # @cuadrosfinos.pe
PAGINA = "1545163238675124"          # página de Facebook Cuadros Finos
TROZO = 40_000                       # bytes por consulta (D1 limita cada consulta a 100 KB; en hex ocupa el doble)
SITIO = json.load(open(os.path.join(ROOT, "data", "catalogo.json"), encoding="utf-8"))["config"]["sitio"].rstrip("/")


def curl(args, data=None):
    r = subprocess.run(["curl", "-sS", "--max-time", "120"] + args, input=data, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError("Sin conexión: " + (r.stderr or "").strip()[:300])
    try:
        return json.loads(r.stdout)
    except ValueError:
        raise RuntimeError("Respuesta rara: " + r.stdout[:300])


def sql(q, *params):
    url = f"https://api.cloudflare.com/client/v4/accounts/{CF_CUENTA}/d1/database/{D1}/query"
    r = curl(["-X", "POST", url, "-H", "content-type: application/json", "--data-binary", "@-"],
             json.dumps({"sql": q, "params": [p for p in params]}))
    if not r.get("success"):
        raise RuntimeError("D1: " + json.dumps(r.get("errors"))[:400])
    return r["result"][0]["results"], r["result"][0]["meta"]


def graph(metodo, ruta, campos=None, token=None):
    """GET o POST a la API de Meta. El proxy pone el token del usuario del sistema; `token` lo reemplaza (página)."""
    campos = dict(campos or {})
    if token:
        campos["access_token"] = token
    if metodo == "GET":
        r = curl([f"{GRAPH}/{ruta}?" + urllib.parse.urlencode(campos)])
    else:
        args = ["-X", "POST", f"{GRAPH}/{ruta}"]
        for k, v in campos.items():
            args += ["--form-string", f"{k}={v}"]
        r = curl(args)
    if isinstance(r, dict) and r.get("error"):
        e = r["error"]
        raise RuntimeError(f"Meta: {e.get('error_user_msg') or e.get('message')} (código {e.get('code')})")
    return r


# ---------- subir ----------
def subir_imagen(clave, ruta):
    datos = open(ruta, "rb").read()
    if datos[:3] != b"\xff\xd8\xff":
        raise SystemExit(f"{ruta}: Instagram solo acepta JPG")
    if len(datos) > 8 * 1024 * 1024:
        raise SystemExit(f"{ruta}: pesa más de 8 MB")
    sql("DELETE FROM media_partes WHERE clave = ?1", clave)
    for n, i in enumerate(range(0, len(datos), TROZO)):
        sql(f"INSERT INTO media_partes (clave, n, tipo, datos) VALUES (?1, ?2, 'image/jpeg', X'{datos[i:i + TROZO].hex()}')", clave, n)
    return "/media/" + clave


def subir_imagenes(pid, rutas):
    if not 1 <= len(rutas) <= 10:
        raise SystemExit("Un carrusel lleva de 1 a 10 imágenes")
    v = int(time.time()) % 100000   # cada versión con su propia dirección: /media se guarda en caché para siempre
    urls = []
    for n, ruta in enumerate(rutas, 1):
        urls.append(subir_imagen(f"redes-{pid}/{v}-{n}.jpg", ruta))
        print(f"  imagen {n}/{len(rutas)} subida")
    return urls


def leer_texto(arg):
    t = open(arg, encoding="utf-8").read().strip() if arg and os.path.exists(arg) else (arg or "").strip()
    if len(t) > 2200:
        raise SystemExit(f"El texto tiene {len(t)} caracteres; Instagram acepta 2200")
    return t


def cmd_nuevo(a):
    texto = leer_texto(a.texto)
    _, meta = sql("INSERT INTO publicaciones (estado, tipo, titulo, texto, redes) VALUES ('subiendo', ?1, ?2, ?3, ?4)",
                  "carrusel" if len(a.imagenes) > 1 else "foto", a.titulo, texto, a.redes)
    pid = meta["last_row_id"]
    urls = subir_imagenes(pid, a.imagenes)
    sql("UPDATE publicaciones SET imagenes = ?1, estado = 'pendiente', actualizado = datetime('now') WHERE id = ?2", json.dumps(urls), pid)
    print(f"Listo: publicación #{pid} «{a.titulo}» está en el panel → Marketing → Publicaciones (Por revisar)")


def cmd_actualizar(a):
    p = sql("SELECT * FROM publicaciones WHERE id = ?1", a.id)[0]
    if not p:
        raise SystemExit("No existe")
    p = p[0]
    if p["estado"] in ("publicado", "publicando"):
        raise SystemExit("Ya está publicada: haz una nueva")
    texto = leer_texto(a.texto) if a.texto else p["texto"]
    urls = subir_imagenes(a.id, a.imagenes) if a.imagenes else json.loads(p["imagenes"])
    sql("""UPDATE publicaciones SET texto = ?1, imagenes = ?2, titulo = COALESCE(?3, titulo), estado = 'pendiente', nota = NULL, error = NULL,
           actualizado = datetime('now') WHERE id = ?4""", texto, json.dumps(urls), a.titulo, a.id)
    print(f"Listo: #{a.id} vuelve a «Por revisar»")


def cmd_lista(a):
    filas, _ = sql("SELECT id, estado, titulo, redes, nota, error, ig_link, fb_link, creado FROM publicaciones ORDER BY id DESC LIMIT 50")
    for f in filas:
        extra = f["nota"] and f"  ✏️ {f['nota']}" or f["error"] and f"  ⚠️ {f['error']}" or f["ig_link"] or ""
        print(f"#{f['id']:<4} {f['estado']:<11} {f['titulo'] or '':<40} {f['redes']}{('  ' + extra) if extra else ''}")
    if not filas:
        print("Sin publicaciones")


# ---------- publicar ----------
def esperar_ig(cid):
    for _ in range(40):
        s = graph("GET", cid, {"fields": "status_code,status"})
        if s.get("status_code") == "FINISHED":
            return
        if s.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError("Instagram no pudo procesar una imagen: " + str(s.get("status")))
        time.sleep(3)
    raise RuntimeError("Instagram tardó demasiado en procesar las imágenes")


def publicar_ig(urls, texto):
    if len(urls) == 1:
        c = graph("POST", f"{IG_USUARIO}/media", {"image_url": urls[0], "caption": texto})["id"]
    else:
        hijos = []
        for u in urls:
            hijos.append(graph("POST", f"{IG_USUARIO}/media", {"image_url": u, "is_carousel_item": "true"})["id"])
        for h in hijos:
            esperar_ig(h)
        c = graph("POST", f"{IG_USUARIO}/media", {"media_type": "CAROUSEL", "children": ",".join(hijos), "caption": texto})["id"]
    esperar_ig(c)
    mid = graph("POST", f"{IG_USUARIO}/media_publish", {"creation_id": c})["id"]
    link = graph("GET", mid, {"fields": "permalink"}).get("permalink")
    return mid, link


def publicar_fb(urls, texto):
    tok = graph("GET", PAGINA, {"fields": "access_token"})["access_token"]   # las páginas publican con su propio token
    fotos = [graph("POST", f"{PAGINA}/photos", {"url": u, "published": "false"}, tok)["id"] for u in urls]
    campos = {"message": texto}
    for i, f in enumerate(fotos):
        campos[f"attached_media[{i}]"] = json.dumps({"media_fbid": f})
    pid = graph("POST", f"{PAGINA}/feed", campos, tok)["id"]
    return pid, f"https://www.facebook.com/{pid}"


def cmd_publicar(a):
    q = "SELECT * FROM publicaciones WHERE estado = 'aprobado'" + (" AND id = ?1" if a.id else "") + " ORDER BY revisado_en"
    filas, _ = sql(q, *([a.id] if a.id else []))
    if not filas:
        print("No hay publicaciones aprobadas por publicar")
        return
    for p in filas:
        # «Tomarla» solo si sigue aprobada: si el dueño canceló justo ahora, no se publica
        _, m = sql("UPDATE publicaciones SET estado = 'publicando', actualizado = datetime('now') WHERE id = ?1 AND estado = 'aprobado'", p["id"])
        if not m.get("changes"):
            continue
        urls = [SITIO + u for u in json.loads(p["imagenes"])]
        redes = (p["redes"] or "").split(",")
        hecho, fallas = {}, []
        print(f"#{p['id']} «{p['titulo']}»: publicando en {', '.join(redes)}…")
        if "instagram" in redes and not p["ig_id"]:
            try:
                hecho["ig_id"], hecho["ig_link"] = publicar_ig(urls, p["texto"] or "")
                print("  Instagram:", hecho["ig_link"])
            except Exception as e:
                fallas.append(f"Instagram: {e}")
        if "facebook" in redes and not p["fb_id"]:
            try:
                hecho["fb_id"], hecho["fb_link"] = publicar_fb(urls, p["texto"] or "")
                print("  Facebook:", hecho["fb_link"])
            except Exception as e:
                fallas.append(f"Facebook: {e}")
        sets = ", ".join(f"{k} = ?{i + 1}" for i, k in enumerate(hecho))
        vals = list(hecho.values())
        estado = "error" if fallas else "publicado"
        sql(f"""UPDATE publicaciones SET {sets + ', ' if sets else ''}estado = ?{len(vals) + 1}, error = ?{len(vals) + 2},
                publicado_en = CASE WHEN ?{len(vals) + 1} = 'publicado' THEN datetime('now') ELSE publicado_en END, actualizado = datetime('now')
                WHERE id = ?{len(vals) + 3}""", *vals, estado, "; ".join(fallas) or None, p["id"])
        for f in fallas:
            print("  ⚠️", f)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("nuevo"); s.add_argument("--titulo", required=True); s.add_argument("--texto", required=True)
    s.add_argument("--redes", default="instagram,facebook"); s.add_argument("imagenes", nargs="+")
    s = sub.add_parser("actualizar"); s.add_argument("id", type=int); s.add_argument("--texto"); s.add_argument("--titulo"); s.add_argument("imagenes", nargs="*")
    sub.add_parser("lista")
    s = sub.add_parser("publicar"); s.add_argument("--id", type=int)
    a = ap.parse_args()
    {"nuevo": cmd_nuevo, "actualizar": cmd_actualizar, "lista": cmd_lista, "publicar": cmd_publicar}[a.cmd](a)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        sys.exit(str(e))
