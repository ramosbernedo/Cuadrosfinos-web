---
name: chatgpt
description: Usa ChatGPT (Codex, con la cuenta del plan de ChatGPT, sin pagar API) como practicante para generar o redibujar imágenes de cuadros, portadas, fotos de ambiente o mockups. Úsala cuando el dueño diga «ChatGPT», «Codex», «el practicante», o pida crear, rehacer, mejorar o corregir una imagen con IA.
---

# ChatGPT como practicante (Codex con la cuenta de ChatGPT)

Las imágenes se generan con **Codex conectado a la cuenta de ChatGPT del plan**. Así no gasta saldo.
**Nunca uses la API de OpenAI** (`api.openai.com`): esa cuenta no tiene saldo y responde «You have no credits remaining».

## 1. Conectar (cada conversación nueva empieza desconectada)

```bash
command -v codex >/dev/null || npm i -g @openai/codex      # el entorno ya lo instala; por si acaso
codex login status                                          # «Logged in using ChatGPT» = listo, sigue al paso 2
```

Si no dice «Logged in using ChatGPT», arranca el inicio de sesión **en segundo plano** (espera hasta 15 min a que el dueño apruebe) y lee el código:

```bash
codex login --device-auth > "$TMPDIR/codex-login.log" 2>&1 &   # con run_in_background
sed 's/\x1b\[[0-9;]*m//g' "$TMPDIR/codex-login.log"            # muestra el enlace y el código
```

Dile al dueño, corto: *«Entra a **auth.openai.com/codex/device** (con la cuenta de ChatGPT abierta) y escribe el código **XXXX-XXXXX**. Avísame cuando lo aceptes.»*
El permiso «Inicio de sesión con código de dispositivo para Codex» ya está activado en la cuenta. Si la red rechaza `auth.openai.com` o `chatgpt.com`, ya están en los hosts permitidos del entorno: reintenta una vez.

## 2. Generar una imagen

```bash
before=$(ls ~/.codex/generated_images/*/*.png 2>/dev/null | sort)
echo "<pedido completo>" | timeout 600 codex exec --skip-git-repo-check --sandbox read-only [-i referencia.png] - > log.txt 2>&1
new=$(comm -13 <(echo "$before") <(ls ~/.codex/generated_images/*/*.png | sort) | tail -1); cp "$new" salida.png
```

- **De a una.** Si lanzas varias a la vez, `comm` puede tomar la imagen de otra: genera en secuencia.
- `-i` adjunta referencias (la obra exacta, una foto aprobada para repetir estilo). Sale ~1086×1448 (3:4), 1024×1536 (2:3), 1774×887 (2:1) o 1254×1254 (1:1) según pidas.
- Fondo transparente: pídelo en el texto («fondo transparente»); sale PNG RGBA.
- En el pedido pon todo de una vez: qué, estilo, formato, dónde va el espacio libre para texto, y lo que NO quieres (texto, logos, marcas de agua, personas, objetos deformes).

## 3. Reglas del cupo (es compartido)

1. Ideas nuevas: primero un mosaico 3×3 en baja calidad; se muestra y se espera el ok.
2. Finales: una por pedido, sin variantes extra.
3. Si algo sale mal, se corrige sobre la elegida («cambia solo …»), no se rehace todo.
4. Medidas, armado o explicaciones: diagrama o foto real, no inventar con IA.
5. Revisa siempre el resultado (Read de la imagen) antes de usarlo; si sale igual a otra o deforme, rehaz solo esa.

## 4. Llevarlo a la web

- Obras del catálogo: `img/cuadros/<slug>.webp` con el estándar de `tools/normalizar.py` (hasta 1200×1800, ≤200 KB), luego `python3 tools/imagenes.py` y `python3 tools/build.py`.
- Fotos de ambiente y portada: `img/ambiente/…webp`; la portada se configura en `data/catalogo.json` → `portada`.
- Publicar: PR hacia `ccr-a8338227-6cfkxm` (la rama que publica Cloudflare) y unirlo si el dueño pidió publicar.
