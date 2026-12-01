#!/usr/bin/env python3
"""Avisa a los buscadores (Bing, Yandex, Seznam, Naver… y por Bing, a ChatGPT y Copilot) qué páginas cambiaron,
para que las vuelvan a leer en minutos y no en semanas. Protocolo IndexNow.

Uso:
  python3 tools/indexnow.py                  # páginas cambiadas en el último commit
  python3 tools/indexnow.py --desde <commit> # cambiadas desde ese commit
  python3 tools/indexnow.py --todo           # todo el sitemap (por ejemplo, al estrenar dominio)
  python3 tools/indexnow.py /cuadro/leon-fuerza/ /cuadros/
Lo ejecuta solo .github/workflows/indexnow.yml después de cada publicación.
La clave está publicada en /<CLAVE>.txt (la genera tools/build.py).
"""
import json, os, re, subprocess, sys, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(ROOT, "data", "catalogo.json"), encoding="utf-8"))["config"]
SITE = C["sitio"].rstrip("/")
CLAVE = "f640801130004c543971a148a35c9ea8"


def del_sitemap():
    return re.findall(r"<loc>([^<]+)</loc>", open(os.path.join(ROOT, "sitemap.xml"), encoding="utf-8").read())


def cambiadas(desde):
    archivos = subprocess.run(["git", "diff", "--name-only", desde, "HEAD"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    validas = set(del_sitemap())
    urls = []
    for f in archivos:
        if not f.endswith("index.html"): continue
        u = SITE + "/" + f[: -len("index.html")]
        if u in validas: urls.append(u)
    return urls


def avisar(urls):
    urls = list(dict.fromkeys(urls))[:10000]
    if not urls:
        print("IndexNow: nada que avisar"); return
    host = SITE.split("//", 1)[1]
    cuerpo = json.dumps({"host": host, "key": CLAVE, "keyLocation": f"{SITE}/{CLAVE}.txt", "urlList": urls}).encode()
    req = urllib.request.Request("https://api.indexnow.org/indexnow", data=cuerpo, headers={"Content-Type": "application/json; charset=utf-8"})
    with urllib.request.urlopen(req, timeout=30) as r:
        print(f"IndexNow: {len(urls)} páginas avisadas (HTTP {r.status})")


if __name__ == "__main__":
    a = sys.argv[1:]
    if "--todo" in a: avisar(del_sitemap())
    elif "--desde" in a: avisar(cambiadas(a[a.index("--desde") + 1]))
    elif a: avisar([u if u.startswith("http") else SITE + u for u in a])
    else: avisar(cambiadas("HEAD~1"))
