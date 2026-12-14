#!/usr/bin/env python3
"""Revisión horaria de redes en un solo paso, con salida de UNA línea (para que la tarea programada gaste poco).

1) publica lo aprobado cuya hora llegó; 2) completa hasta 10 historias «Por revisar»;
3) avisa si hay publicaciones en error o con cambios pedidos; 4) a las 9 y 16 h (Lima) avisa si la cola
de historias aprobadas no llega a mañana en la noche; 5) achica los archivos de las descartadas (regla del dueño:
no se borran, se comprimen) y avisa si recuperaron alguna ya achicada.
Si la línea empieza con «AVISO», hay algo que Claude debe atender; si no, no hay nada que hacer.
"""
import datetime as dt, os, re, subprocess, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import redes as R

AQUI = os.path.dirname(os.path.abspath(__file__))


def correr(*args, timeout=3000):
    r = subprocess.run([sys.executable, os.path.join(AQUI, args[0]), *args[1:]], capture_output=True, text=True, timeout=timeout)
    return r.returncode, r.stdout + r.stderr


def main():
    partes, avisos = [], []
    _, out = correr("redes.py", "publicar", timeout=900)
    pub = re.findall(r"«(.+?)»: publicando", out)
    partes.append("Publiqué: " + ", ".join(pub) if pub else "Nada por publicar")

    _, out = correr("historias_auto.py")
    nuevas = len(re.findall(r"Listo: historia", out))
    partes.append(f"{nuevas} historias nuevas" if nuevas else "10/10 por revisar")
    if "   ChatGPT:" in out:
        avisos.append("falló ChatGPT/Codex (¿sesión cerrada?)")
    if "Solo alcanzaron" in out:
        avisos.append("no alcanzan los cuadros")
    ia = re.findall(r"#(\d+) «📷", out) + re.findall(r"#(\d+) «🎬📷", out)
    if ia:
        avisos.append("revisar fotos ChatGPT #" + ", #".join(ia))

    try:
        n, b = R.comprimir_descartadas(15)
        if n:
            partes.append(f"{n} descartadas achicadas ({b / 1e6:.0f} MB)")
    except Exception as e:
        avisos.append(f"no pude achicar descartadas ({str(e)[:80]})")
    for m in R.sql("SELECT id FROM publicaciones WHERE comprimido IS NOT NULL AND estado NOT IN ('descartado', 'publicado')")[0]:
        avisos.append(f"#{m['id']} recuperada pero con archivos achicados: rehacer y `redes.py actualizar`")

    malos = R.sql("SELECT id, estado FROM publicaciones WHERE estado IN ('error', 'cambios')")[0]
    for m in malos:
        avisos.append(f"#{m['id']} en {m['estado']}")

    lima = dt.datetime.now(dt.timezone.utc).replace(tzinfo=None) - dt.timedelta(hours=5)
    if lima.hour in (9, 16):
        manana_noche = (lima + dt.timedelta(days=1)).replace(hour=18, minute=0) + dt.timedelta(hours=5)   # en UTC
        ult = R.sql("SELECT MAX(programado) AS u FROM publicaciones WHERE tipo = 'historia' AND estado = 'aprobado'")[0][0]["u"]
        if not ult or dt.datetime.fromisoformat(ult) < manana_noche:
            avisos.append("cola de historias aprobadas se acaba (mandar push)")
    print(("AVISO: " + "; ".join(avisos) + " | " if avisos else "") + " · ".join(partes))


if __name__ == "__main__":
    main()
