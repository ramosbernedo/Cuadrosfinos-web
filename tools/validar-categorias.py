#!/usr/bin/env python3
"""Valida las categorías del sitio (correr después de tools/build.py):
- Ningún enlace interno lleva a una página que no existe o que _redirects desvía a otra.
- Cada subcategoría del menú (data/crecimiento.json → secciones) y cada círculo de la portada abre su propia página,
  con al menos 5 cuadros, y su título corresponde al nombre del enlace.
- Cada cuadro con foto está en al menos una categoría de tema y en algún ambiente.
Uso: python3 tools/validar-categorias.py   (sale con error si algo falla)
"""
import glob, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
D = json.load(open("data/crecimiento.json", encoding="utf-8"))
CAT = json.load(open("data/catalogo.json", encoding="utf-8"))
errores = []
norm = lambda s: unicodedata.normalize("NFD", s.lower()).encode("ascii", "ignore").decode()

redir = {l.split()[0]: l.split()[1] for l in open("_redirects", encoding="utf-8") if l.strip()}
def existe(path):
    path = path.split("?")[0].split("#")[0]
    if any(path.startswith(k[:-1]) for k in redir if k.endswith("*")): return True
    if path in redir: return False
    f = path.lstrip("/")
    return os.path.exists(f) if "." in os.path.basename(f) else os.path.exists(os.path.join(f, "index.html"))

# 1. enlaces internos de todas las páginas
paginas = [p for p in glob.glob("**/index.html", recursive=True) if not p.startswith(("node_modules", "vendor", "admin", "cuadro/_plantilla"))]
vistos = {}
for p in paginas:
    for u in set(re.findall(r'href="(/[^"#?]*)', open(p, encoding="utf-8").read())):
        if u.startswith("//") or u.startswith(("/admin", "/cdn-cgi")): continue
        if u not in vistos: vistos[u] = existe(u)
        if not vistos[u]: errores.append(f"Enlace roto o desviado: {u} (en /{os.path.dirname(p)}/)")

# 2. menú y círculos: cada uno a su página, con 5+ cuadros y título que corresponde
def cuadros(path):
    h = open(path.strip("/") + "/index.html", encoding="utf-8").read()
    m = re.search(r"<main.*?</main>", h, re.S).group(0)
    m = re.sub(r'<p class="cat__help">.*?</p>', "", m, flags=re.S)
    return h, list(dict.fromkeys(re.findall(r'href="/cuadro/([^/"]+)/"', m)))
PALABRA = {"Dentistas": "dental", "Motivación": "motiva", "3 piezas": "3 piezas", "Bebé": "infantil", "Con traje": "traje", "Cripto": "cripto", "Parejas": "pareja",
           "Juveniles": "juvenil", "Para mujer": "mujer", "Para hombre": "hombre", "Cultura empresarial": "cultura", "Arriba de la cama": "cama"}
links = [(n, u) for sc in D["secciones"] for n, u, _ in sc["subs"]] + [(n, u) for n, u, _ in D["circulosPortada"]]
for n, u in links:
    if u == "/mapa/": continue
    if not existe(u): errores.append(f"«{n}» lleva a {u}, que no existe o redirige"); continue
    h, cs = cuadros(u)
    tit = norm(re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S).group(1))
    clave = norm(PALABRA.get(n, n))
    if clave not in tit: errores.append(f"«{n}» → {u}: el título es «{tit}»")
    if len(cs) < 5: errores.append(f"«{n}» → {u}: solo {len(cs)} cuadros")

# 3. cada cuadro clasificado
temas = {c["id"] for c in CAT["colecciones"]}
en_menu = {u for sc in D["secciones"] for _, u, _ in sc["subs"]}
col_menu = {c["id"] for c in CAT["colecciones"] if f"/{c['url']}/" in en_menu}   # colecciones que ya son subcategoría del menú (Religiosos, Infantiles…)
for x in CAT["productos"]:
    if not x.get("i"): continue
    if x["c"] not in temas: errores.append(f"{x['s']}: tema «{x['c']}» no existe")
    if not x.get("a"): errores.append(f"{x['s']}: sin ambiente")
    if x["c"] != "papa" and x["c"] not in col_menu and not x.get("g") and not any(x["s"] in p["s"] for p in D["profesiones"] + D["busquedas"]):
        errores.append(f"{x['s']}: no está en ninguna categoría específica (grupo, profesión o búsqueda)")
grupos = {b["id"] for b in D["busquedas"]}
for x in CAT["productos"]:
    for g in x.get("g", []):
        if g not in grupos: errores.append(f"{x['s']}: grupo «{g}» no tiene página")

print(f"{len(paginas)} páginas, {len(vistos)} enlaces internos, {len(links)} enlaces de menú y círculos revisados")
print("\n".join(errores) if errores else "Todo OK")
sys.exit(1 if errores else 0)
