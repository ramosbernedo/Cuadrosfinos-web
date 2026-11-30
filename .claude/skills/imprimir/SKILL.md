---
name: imprimir
description: Prepara cuadros del catálogo para la imprenta (JPG a la medida exacta, 300 dpi, ampliados con IA, con margen de seguridad). Úsala cuando el dueño pida archivos para imprimir, «en alta», «para la imprenta», una medida como 30x40, o un ZIP de cuadros.
---

# Archivos para imprimir

La herramienta es `tools/imprimir.py`. Repite lo que se hizo a mano el 28/11/2026 con los 12 primeros cuadros.

## Pasos

1. **Qué cuadros y qué medida.** Si no dice medida, es 30×40 cm. Los nombres salen de `python3 tools/imprimir.py --lista`.
2. **Avisa del tiempo antes de empezar:** sin tarjeta gráfica, cada cuadro tarda 6-10 minutos (2 a la vez si hay ≥14 GB de memoria). Lánzalo en segundo plano y ve mandando los que salen.
   ```
   python3 tools/imprimir.py leon-de-juda gorila-respeto --medida 30x40 --zip
   ```
   La primera vez instala solo el ampliador (Python 3.11 + Real-ESRGAN + librerías del sistema).
   Si lo necesita ya mismo: `--sin-ia` (al instante, menos detalle) y luego reemplazar.
3. **Revisa cada vista previa** (`impresion/vistas/`) antes de mandarla: que el motivo no quede cortado, que no se note un recuadro ni franjas en el borde, que nada importante quede a menos de 2.5 cm del borde.
4. **Manda los JPG** (SendUserFile, display attach) y al final el ZIP. Recuérdale que los descargue: la carpeta del entorno es temporal.

## Cómo decide

- **Fondo oscuro y parejo** (León de Judá, Gorila, Themis…): motivo centrado con 2.5 cm de margen del mismo fondo y bordes fundidos. Otro margen: `--margen 3`.
- **Escena** (Dunas, Olivo, Virgen, Elefanta…): también respeta los 2.5 cm. La imagen completa queda dentro de la zona segura y alrededor se continúa la escena desenfocada (sin franjas lisas), que es lo que tapa el marco. `--margen 0` = escena hasta el borde, recortando. Para un acabado más natural, pídele a ChatGPT una versión vertical 3:4 con aire en los bordes y pásala como ruta: `python3 tools/imprimir.py version-chatgpt.png --nombre jaguar-en-la-selva`.
- **Diseños geométricos o de texto** (Cubo de Metatrón, Cruz): lo ideal es redibujarlos en vector (SVG renderizado con Playwright a 3543×4724), nitidez perfecta sin ampliar.

## Consejos para el dueño

- En la imprenta: pedir la medida exacta **sin ajustar ni recortar**.
- Mandar los archivos por WhatsApp **como documento**, no como foto (como foto los comprime). El ZIP no baja la calidad.
- Para comprobar: Propiedades → Detalles debe decir 3543 × 4724 y 300 ppp (para 30×40).
