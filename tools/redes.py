#!/usr/bin/env python3
"""Historias, reels y carruseles para Instagram y Facebook, con aprobación y programación en el panel.

Flujo: Claude arma la pieza (tools/historia.py, tools/reel.py, tools/carrusel.py) → `nuevo` la sube como «Por revisar»
al panel (Marketing → Planificador / Historias / Reels / Posts y carruseles) con fecha y hora → el dueño aprueba, cambia
la hora, edita el texto o pide cambios → `publicar` publica las aprobadas cuya hora ya llegó (una tarea programada lo
corre cada hora).

Necesita salir a internet por el proxy de la sesión de Claude, que agrega solo las credenciales de
api.cloudflare.com (base de datos D1) y graph.facebook.com (token del usuario del sistema «Claude» del portafolio
Cuadros Finos). No hay claves en este archivo ni en variables de entorno.

Uso:
  python3 tools/redes.py lista                                   # estado de todas
  python3 tools/redes.py nuevo --titulo "Más pedidos" --texto texto.txt 1.jpg 2.jpg …          # carrusel (o foto)
  python3 tools/redes.py nuevo --formato historia --titulo "León · precio" --cuando "2026-12-07 19:30" h.jpg
  python3 tools/redes.py nuevo --formato reel --titulo "Navidad" --texto t.txt --cuando "mañana 19:30" reel.mp4 portada.jpg
  python3 tools/redes.py actualizar 3 [--texto texto.txt] [--cuando …] [archivos …]  # tras «Pedir cambios»: vuelve a «Por revisar»
  python3 tools/redes.py agenda                                  # lo que viene, día por día, y los días sin historia
  python3 tools/redes.py publicar [--id 3]                       # publica las aprobadas cuya hora ya llegó
  python3 tools/redes.py comprimir [--max 40]                    # achica los archivos de las descartadas (lo hace la revisión horaria)

Las horas de --cuando son de Lima (UTC−5): «2026-12-07 19:30», «hoy 19:30», «mañana 12:30».
Historias: 1 JPG 1080 × 1920 (o un MP4 vertical). Reels: MP4 vertical de 3 a 90 s y, opcional, un JPG de portada.
"""
import argparse, datetime as dt, json, os, subprocess, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CF_CUENTA = "8010e034e84e8ee03b4f7fd9a62d1838"
D1 = "2d252c9a-44d5-4a6f-bd3f-472df16455bd"
GRAPH = "https://graph.facebook.com/v23.0"
IG_USUARIO = "17841424337636315"     # @cuadrosfinos.pe
PAGINA = "1545163238675124"          # página de Facebook Cuadros Finos
TROZO = 40_000                       # bytes por consulta (D1 limita cada consulta a 100 KB; en hex ocupa el doble)
LIMA = dt.timezone(dt.timedelta(hours=-5))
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
def es_video(ruta):
    return ruta.lower().endswith((".mp4", ".mov"))


def revisar_archivo(ruta):
    datos = open(ruta, "rb").read()
    if es_video(ruta):
        if datos[4:8] != b"ftyp":
            raise SystemExit(f"{ruta}: no parece un MP4")
        if len(datos) > 25 * 1024 * 1024:
            raise SystemExit(f"{ruta}: pesa más de 25 MB (comprímelo)")
    else:
        if datos[:3] != b"\xff\xd8\xff":
            raise SystemExit(f"{ruta}: Instagram solo acepta JPG")
        if len(datos) > 8 * 1024 * 1024:
            raise SystemExit(f"{ruta}: pesa más de 8 MB")
    return datos


def subir_archivo(clave, ruta):
    datos = revisar_archivo(ruta)
    tipo = "video/mp4" if es_video(ruta) else "image/jpeg"
    sql("DELETE FROM media_partes WHERE clave = ?1", clave)
    partes = range(0, len(datos), TROZO)
    for n, i in enumerate(partes):
        sql(f"INSERT INTO media_partes (clave, n, tipo, datos) VALUES (?1, ?2, ?3, X'{datos[i:i + TROZO].hex()}')", clave, n, tipo)
        if es_video(ruta) and n % 20 == 19:
            print(f"    video {min(100, round((n + 1) / len(partes) * 100))} %")
    return "/media/" + clave


def subir_archivos(pid, rutas, formato):
    """Sube imágenes y (en reels e historias en video) el video. Devuelve (imágenes, video)."""
    videos = [r for r in rutas if es_video(r)]
    fotos = [r for r in rutas if not es_video(r)]
    if formato == "reel" and len(videos) != 1:
        raise SystemExit("Un reel lleva 1 video MP4 (y opcionalmente 1 JPG de portada)")
    if formato == "historia" and (len(videos) > 1 or len(fotos) > 1 or not (videos or fotos)):
        raise SystemExit("Una historia es 1 imagen JPG, o 1 video MP4 con (opcional) su portada JPG")
    if formato == "carrusel" and (videos or not 1 <= len(fotos) <= 10):
        raise SystemExit("Un carrusel lleva de 1 a 10 imágenes JPG")
    for r in rutas:
        revisar_archivo(r)
    v = int(time.time()) % 100000   # cada versión con su propia dirección: /media se guarda en caché para siempre
    urls = []
    for n, ruta in enumerate(fotos, 1):
        urls.append(subir_archivo(f"redes-{pid}/{v}-{n}.jpg", ruta))
        print(f"  imagen {n}/{len(fotos)} subida")
    video = None
    if videos:
        print("  subiendo video…")
        video = subir_archivo(f"redes-{pid}/{v}-video.mp4", videos[0])
        print("  video subido")
    return urls, video


def columnas():
    """Columnas agregadas para historias, reels y horas programadas (el panel también las crea)."""
    cols = [c["name"] for c in sql("PRAGMA table_info(publicaciones)")[0]]
    for c in ("programado", "video", "comprimido"):
        if c not in cols:
            sql(f"ALTER TABLE publicaciones ADD COLUMN {c} TEXT")


def a_utc(cuando):
    """«2026-12-07 19:30» / «hoy 19:30» / «mañana 12:30» (hora de Lima) → «2026-12-08 00:30:00» UTC."""
    if not cuando:
        return None
    t = cuando.strip().lower()
    hoy = dt.datetime.now(LIMA).date()
    for pal, dias in (("hoy", 0), ("mañana", 1), ("manana", 1), ("pasado", 2)):
        if t.startswith(pal):
            t = f"{hoy + dt.timedelta(days=dias)} {t.split()[-1]}"
    try:
        d = dt.datetime.strptime(t, "%Y-%m-%d %H:%M").replace(tzinfo=LIMA)
    except ValueError:
        raise SystemExit(f"Hora no válida: «{cuando}». Usa «2026-12-07 19:30», «hoy 19:30» o «mañana 12:30»")
    return d.astimezone(dt.timezone.utc).strftime("%Y-%m-%d %H:%M:%S")


def de_utc(f):
    return dt.datetime.strptime(f, "%Y-%m-%d %H:%M:%S").replace(tzinfo=dt.timezone.utc).astimezone(LIMA) if f else None


def leer_texto(arg):
    t = open(arg, encoding="utf-8").read().strip() if arg and os.path.exists(arg) else (arg or "").strip()
    if len(t) > 2200:
        raise SystemExit(f"El texto tiene {len(t)} caracteres; Instagram acepta 2200")
    return t


def cmd_nuevo(a):
    columnas()
    texto = leer_texto(a.texto)
    prog = a_utc(a.cuando)
    tipo = a.formato if a.formato != "carrusel" else ("carrusel" if len(a.archivos) > 1 else "foto")
    _, meta = sql("INSERT INTO publicaciones (estado, tipo, titulo, texto, redes, programado) VALUES ('subiendo', ?1, ?2, ?3, ?4, ?5)",
                  tipo, a.titulo, texto, a.redes, prog)
    pid = meta["last_row_id"]
    urls, video = subir_archivos(pid, a.archivos, a.formato)
    sql("UPDATE publicaciones SET imagenes = ?1, video = ?2, estado = 'pendiente', actualizado = datetime('now') WHERE id = ?3", json.dumps(urls), video, pid)
    cuando = f" para el {de_utc(prog):%d/%m %H:%M}" if prog else ""
    print(f"Listo: {a.formato} #{pid} «{a.titulo}»{cuando} está en el panel → Marketing (Por revisar)")


def cmd_actualizar(a):
    columnas()
    p = sql("SELECT * FROM publicaciones WHERE id = ?1", a.id)[0]
    if not p:
        raise SystemExit("No existe")
    p = p[0]
    if p["estado"] in ("publicado", "publicando"):
        raise SystemExit("Ya está publicada: haz una nueva")
    texto = leer_texto(a.texto) if a.texto else p["texto"]
    formato = p["tipo"] if p["tipo"] in ("historia", "reel") else "carrusel"
    urls, video = subir_archivos(a.id, a.archivos, formato) if a.archivos else (json.loads(p["imagenes"]), p["video"])
    prog = a_utc(a.cuando) if a.cuando else p["programado"]
    sql("""UPDATE publicaciones SET texto = ?1, imagenes = ?2, titulo = COALESCE(?3, titulo), estado = 'pendiente', nota = NULL, error = NULL,
           video = ?5, programado = ?6, actualizado = datetime('now'),
           comprimido = CASE WHEN ?7 THEN NULL ELSE comprimido END WHERE id = ?4""", texto, json.dumps(urls), a.titulo, a.id, video, prog, 1 if a.archivos else 0)
    print(f"Listo: #{a.id} vuelve a «Por revisar»")


def cmd_lista(a):
    columnas()
    filas, _ = sql("SELECT id, estado, tipo, titulo, redes, nota, error, ig_link, fb_link, programado, creado FROM publicaciones ORDER BY id DESC LIMIT 60")
    for f in filas:
        extra = f["nota"] and f"  ✏️ {f['nota']}" or f["error"] and f"  ⚠️ {f['error']}" or f["ig_link"] or ""
        prog = de_utc(f["programado"])
        print(f"#{f['id']:<4} {f['estado']:<11} {f['tipo']:<9} {prog.strftime('%a %d/%m %H:%M') if prog else '—':<16} {f['titulo'] or '':<36} {f['redes']}{('  ' + extra) if extra else ''}")
    if not filas:
        print("Sin publicaciones")


def cmd_agenda(a):
    """Próximos días: qué sale cada día y cuántas de las 3 historias diarias hay (y cuántas están aprobadas)."""
    columnas()
    filas, _ = sql("""SELECT id, estado, tipo, titulo, programado FROM publicaciones
                      WHERE estado IN ('pendiente','cambios','aprobado','publicando','error') OR (estado = 'publicado' AND publicado_en > datetime('now','-1 day'))""")
    hoy = dt.datetime.now(LIMA).date()
    for i in range(a.dias):
        d = hoy + dt.timedelta(days=i)
        del_dia = sorted([f for f in filas if f["programado"] and de_utc(f["programado"]).date() == d], key=lambda f: f["programado"])
        nh = sum(f["tipo"] == "historia" for f in del_dia)
        apr = sum(f["tipo"] == "historia" and f["estado"] in ("aprobado", "publicando") for f in del_dia)
        falta = f"   historias {nh}/3, aprobadas {apr}" + ("   ⚠️ faltan historias" if nh < 3 else "")
        print(f"{d:%a %d/%m}{falta}")
        for f in del_dia:
            print(f"   {de_utc(f['programado']):%H:%M}  #{f['id']:<4} {f['tipo']:<9} {f['estado']:<10} {f['titulo'] or ''}")
    sin = [f for f in filas if not f["programado"] and f["estado"] != "publicado"]
    if sin:
        print("Sin hora:", ", ".join(f"#{f['id']} {f['tipo']} ({f['estado']})" for f in sin))
    cambios = [f for f in filas if f["estado"] == "cambios"]
    if cambios:
        print("⚠️ Con cambios pedidos:", ", ".join(f"#{f['id']}" for f in cambios), "→ python3 tools/redes.py lista")


# ---------- publicar ----------
def esperar_ig(cid, veces=40):
    for _ in range(veces):
        s = graph("GET", cid, {"fields": "status_code,status"})
        if s.get("status_code") == "FINISHED":
            return
        if s.get("status_code") in ("ERROR", "EXPIRED"):
            raise RuntimeError("Instagram no pudo procesar una imagen: " + str(s.get("status")))
        time.sleep(3)
    raise RuntimeError("Instagram tardó demasiado en procesar las imágenes")


def publicar_ig(urls, texto, tipo="carrusel", video=None):
    if tipo == "historia":
        c = graph("POST", f"{IG_USUARIO}/media", {"media_type": "STORIES", **({"video_url": video} if video else {"image_url": urls[0]})})["id"]
    elif tipo == "reel":
        campos = {"media_type": "REELS", "video_url": video, "caption": texto, "share_to_feed": "true"}
        if urls:
            campos["cover_url"] = urls[0]
        c = graph("POST", f"{IG_USUARIO}/media", campos)["id"]
    elif len(urls) == 1:
        c = graph("POST", f"{IG_USUARIO}/media", {"image_url": urls[0], "caption": texto})["id"]
    else:
        hijos = []
        for u in urls:
            hijos.append(graph("POST", f"{IG_USUARIO}/media", {"image_url": u, "is_carousel_item": "true"})["id"])
        for h in hijos:
            esperar_ig(h)
        c = graph("POST", f"{IG_USUARIO}/media", {"media_type": "CAROUSEL", "children": ",".join(hijos), "caption": texto})["id"]
    esperar_ig(c, 100 if video else 40)
    mid = graph("POST", f"{IG_USUARIO}/media_publish", {"creation_id": c})["id"]
    link = graph("GET", mid, {"fields": "permalink"}).get("permalink")
    if tipo == "historia" and not link:
        link = "https://www.instagram.com/stories/cuadrosfinos.pe/"
    return mid, link


def publicar_fb(urls, texto, tipo="carrusel", video=None):
    tok = graph("GET", PAGINA, {"fields": "access_token"})["access_token"]   # las páginas publican con su propio token
    if tipo == "historia":
        if video:
            raise RuntimeError("Facebook: las historias en video solo se publican en Instagram")
        foto = graph("POST", f"{PAGINA}/photos", {"url": urls[0], "published": "false"}, tok)["id"]
        r = graph("POST", f"{PAGINA}/photo_stories", {"photo_id": foto}, tok)
        return r.get("post_id") or foto, f"https://www.facebook.com/{PAGINA}"
    if tipo == "reel":
        # como video de la página (los reels de Facebook piden subir a otro servidor; el video igual aparece en Reels)
        r = graph("POST", f"{PAGINA}/videos", {"file_url": video, "description": texto}, tok)
        return r["id"], f"https://www.facebook.com/{PAGINA}/videos/{r['id']}"
    fotos = [graph("POST", f"{PAGINA}/photos", {"url": u, "published": "false"}, tok)["id"] for u in urls]
    campos = {"message": texto}
    for i, f in enumerate(fotos):
        campos[f"attached_media[{i}]"] = json.dumps({"media_fbid": f})
    pid = graph("POST", f"{PAGINA}/feed", campos, tok)["id"]
    return pid, f"https://www.facebook.com/{pid}"


def cmd_publicar(a):
    columnas()
    # las aprobadas cuya hora ya llegó (o sin hora); con --id, esa aunque su hora no haya llegado
    q = ("SELECT * FROM publicaciones WHERE estado = 'aprobado'" + (" AND id = ?1" if a.id else " AND (programado IS NULL OR programado <= datetime('now'))")
         + " ORDER BY COALESCE(programado, revisado_en)")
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
        video = SITIO + p["video"] if p.get("video") else None
        tipo = p["tipo"] if p["tipo"] in ("historia", "reel") else "carrusel"
        redes = (p["redes"] or "").split(",")
        hecho, fallas = {}, []
        print(f"#{p['id']} {tipo} «{p['titulo']}»: publicando en {', '.join(redes)}…")
        if "instagram" in redes and not p["ig_id"]:
            try:
                hecho["ig_id"], hecho["ig_link"] = publicar_ig(urls, p["texto"] or "", tipo, video)
                print("  Instagram:", hecho["ig_link"])
            except Exception as e:
                fallas.append(f"Instagram: {e}")
        if tipo == "historia" and video and "facebook" in redes:
            redes = [r for r in redes if r != "facebook"]   # Facebook no publica historias en video por la API: solo Instagram
            print("  Facebook: se salta (historia en video)")
        if "facebook" in redes and not p["fb_id"]:
            try:
                hecho["fb_id"], hecho["fb_link"] = publicar_fb(urls, p["texto"] or "", tipo, video)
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


# ---------- descartadas: archivos livianos ----------
# Regla del dueño: las descartadas no se borran (historias_auto.py aprende de ellas y el panel las sigue mostrando),
# pero sus archivos se achican: imágenes a 540 px de ancho, videos a 360 × 640. Las versiones viejas de una
# descartada que ya nada usa se borran. Si el dueño recupera una («Volver a revisar»), hay que rehacer sus
# archivos con `actualizar`: la revisión horaria lo avisa.
def bajar(url):
    r = subprocess.run(["curl", "-sSf", "--max-time", "300", SITIO + url], capture_output=True)
    if r.returncode:
        raise RuntimeError(f"No pude bajar {url}: " + r.stderr.decode()[:200])
    return r.stdout


def achicar(datos, video):
    import tempfile
    with tempfile.TemporaryDirectory() as d:
        ent, sal = os.path.join(d, "e"), os.path.join(d, "s.mp4" if video else "s.jpg")
        open(ent, "wb").write(datos)
        if video:
            cmd = ["ffmpeg", "-v", "error", "-y", "-i", ent, "-vf", "scale=360:-2", "-c:v", "libx264", "-preset", "veryfast",
                   "-crf", "32", "-c:a", "aac", "-b:a", "48k", "-movflags", "+faststart", sal]
            if subprocess.run(cmd, capture_output=True).returncode:
                return None
        else:
            from PIL import Image
            im = Image.open(ent).convert("RGB")
            if im.width > 540:
                im = im.resize((540, round(im.height * 540 / im.width)), Image.LANCZOS)
            im.save(sal, "JPEG", quality=60, optimize=True, progressive=True)
        nuevo = open(sal, "rb").read()
    return nuevo if len(nuevo) < len(datos) * 0.9 else None


def guardar_partes(clave, datos, tipo):
    sql("DELETE FROM media_partes WHERE clave = ?1", clave)
    for n, i in enumerate(range(0, len(datos), TROZO)):
        sql(f"INSERT INTO media_partes (clave, n, tipo, datos) VALUES (?1, ?2, ?3, X'{datos[i:i + TROZO].hex()}')", clave, n, tipo)


def comprimir_descartadas(maximo=40):
    """Achica hasta `maximo` descartadas por vuelta. Devuelve (publicaciones, bytes ahorrados)."""
    columnas()
    filas, _ = sql("SELECT id, imagenes, video FROM publicaciones WHERE estado = 'descartado' AND comprimido IS NULL ORDER BY id LIMIT ?1", maximo)
    hechas = ahorro = 0
    for p in filas:
        usadas = json.loads(p["imagenes"] or "[]") + ([p["video"]] if p["video"] else [])
        claves = {u.split("/media/", 1)[1] for u in usadas if u.startswith("/media/redes-")}
        guardadas = sql("SELECT clave, COUNT(*) n, SUM(LENGTH(datos)) b, MIN(tipo) tipo FROM media_partes WHERE clave LIKE ?1 GROUP BY clave",
                        f"redes-{p['id']}/%")[0]
        for g in guardadas:
            if g["clave"] not in claves:            # versión vieja que ninguna publicación usa
                sql("DELETE FROM media_partes WHERE clave = ?1", g["clave"])
                ahorro += g["b"]
                continue
            video = g["tipo"].startswith("video")
            nuevo = achicar(bajar("/media/" + g["clave"]), video)
            if nuevo:
                guardar_partes(g["clave"], nuevo, g["tipo"])
                ahorro += g["b"] - len(nuevo)
        sql("UPDATE publicaciones SET comprimido = datetime('now') WHERE id = ?1", p["id"])
        hechas += 1
    return hechas, ahorro


def cmd_comprimir(a):
    total = ahorro = 0
    while True:
        n, b = comprimir_descartadas(a.max)
        total, ahorro = total + n, ahorro + b
        if n:
            print(f"  {total} descartadas listas · {ahorro / 1e6:.1f} MB menos")
        if n < a.max or not a.todas:
            break
    print(f"Listo: {total} descartadas achicadas, {ahorro / 1e6:.1f} MB menos en D1")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("nuevo"); s.add_argument("--titulo", required=True); s.add_argument("--texto", default="")
    s.add_argument("--formato", choices=["carrusel", "historia", "reel"], default="carrusel")
    s.add_argument("--cuando", help="hora de Lima: «2026-12-07 19:30», «hoy 19:30», «mañana 12:30»")
    s.add_argument("--redes", default="instagram,facebook"); s.add_argument("archivos", nargs="+")
    s = sub.add_parser("actualizar"); s.add_argument("id", type=int); s.add_argument("--texto"); s.add_argument("--titulo"); s.add_argument("--cuando")
    s.add_argument("archivos", nargs="*")
    sub.add_parser("lista")
    s = sub.add_parser("agenda"); s.add_argument("--dias", type=int, default=14)
    s = sub.add_parser("publicar"); s.add_argument("--id", type=int)
    s = sub.add_parser("comprimir"); s.add_argument("--max", type=int, default=40); s.add_argument("--todas", action="store_true")
    a = ap.parse_args()
    if a.cmd == "nuevo" and a.formato != "historia" and not a.texto:
        raise SystemExit("Los reels y carruseles necesitan --texto")
    {"nuevo": cmd_nuevo, "actualizar": cmd_actualizar, "lista": cmd_lista, "agenda": cmd_agenda, "publicar": cmd_publicar, "comprimir": cmd_comprimir}[a.cmd](a)


if __name__ == "__main__":
    try:
        main()
    except RuntimeError as e:
        sys.exit(str(e))
