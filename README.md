# Cuadros Finos — sitio web

Tienda de cuadros decorativos en lienzo canvas. Sitio estático (HTML, CSS y JS) generado con Python y publicado en Cloudflare Pages.
Catálogo e imágenes tomados de cuadros.plantify.pe (mismos dueños), con marca propia.

**En línea:** https://cuadrosfinos.plantify.pe (cuadrosfinos.pages.dev redirige aquí)

## Cómo está armado
| Archivo / carpeta | Qué es |
|---|---|
| `data/catalogo.json` | **Única fuente de datos**: precios, WhatsApp, dominio, colecciones, ambientes y los 141 cuadros (con sus grupos `g`) |
| `tools/build.py` | Genera todas las páginas, `data.js`, `sitemap.xml`, `robots.txt`, `llms.txt`… |
| `tools/logo.py`, `tools/logo-png.js` | Logo (marco con destello): SVG con letras en trazos y PNG en blanco, negro y dorado en `img/marca/`, y `img/favicon.svg` |
| `tools/imagenes.py` | Genera miniaturas (`img/cuadros/t/`), imágenes para compartir (`img/og/`) e íconos |
| `tools/portada.py` | Fotos del carrusel de la portada: pone cualquier cuadro en la escena de la pared blanca con lámpara (`tools/escena_clara.py`) (`python3 tools/portada.py <slug>`), luego se agrega a `portada` en `data/catalogo.json` |
| `tools/normalizar.py` | **Estándar de imágenes web**: obra en 1200 × 1800 px (máx. 200 KB), miniatura de 600 px; reduce lo que sobra y lista qué cumple, qué es aceptable y qué hay que redibujar (`--informe`) |
| `tools/marco3d.py` | Genera los marcos 3D a tamaño real (`3d/*.glb`) para la vista 3D y la realidad aumentada |
| `tools/paredes.py` | Convierte fotos reales en paredes vacías calibradas a escala para «En tu pared» |
| `tools/normalizar.py` | **Estándar de imágenes web**: obra en 1200 × 1800 px (máx. 200 KB), miniatura de 600 px; reduce lo que sobra y lista qué cumple, qué es aceptable y qué hay que redibujar (`--informe`) |
| `tools/imprimir.py` | **Archivos para la imprenta**: JPG a la medida exacta (30×40 por defecto) a 300 dpi, ampliados con IA y con margen de seguridad. `python3 tools/imprimir.py leon-de-juda --zip` (guía en `.claude/skills/imprimir/`) |
| `tools/carrusel.py` | **Carruseles para Instagram** (JPG 1080 × 1350): portada, un cuadro por imagen con precio y cierre con WhatsApp. `python3 tools/carrusel.py salida/ --titulo "Los 5 más pedidos" --portada leon-fuerza leon-fuerza ultima-cena …` |
| `tools/historia.py` | **Historias 9:16** (JPG 1080 × 1920): plantillas `producto`, `ambiente`, `versus` (A o B), `taller` y `regalo`. `python3 tools/historia.py h.jpg producto leon-de-juda --sello "MÁS PEDIDO"` |
| `tools/escena_ia.py` | Foto tipo real con ChatGPT (Codex, cuenta del plan): el cuadro colgado en una sala, comedor, consultorio… en ángulo; sale historia JPG o video. De a una |
| `tools/historias_auto.py` | **Siempre 10 historias «Por revisar»**: completa las que falten con una mezcla de estilos distinta por colección (foto con ChatGPT, editorial, detalle, ¿A o B?, videos…), ajustada por lo que el dueño aprueba o descarta; sin repetir cuadros ni colecciones seguidas y con máximo 1 de cada 4 en blanco y negro. Lo corre la tarea horaria |
| `tools/historia_video.py` | **Historias en video** (MP4 9:16, 6–8 s): `antes` (la pared vacía y luego con el cuadro), `acerca` (de la textura al cuarto completo) y `paneo` (recorre la obra). Instagram las publica; Facebook solo las de imagen |
| `tools/reel.py` | **Reels** (MP4 1080 × 1920, ~12 s, con su portada): gancho en la sala, los cuadros y cierre con precio y WhatsApp. `python3 tools/reel.py r.mp4 leon-fuerza aguila-vision --gancho "Tres cuadros para tu oficina"` |
| `tools/redes.py` | **Publicar en Instagram y Facebook con aprobación y hora**: `nuevo --formato historia\|reel\|carrusel --cuando "2026-12-07 19:30"` sube la pieza al panel (Marketing → Planificador), el dueño la aprueba, cambia la hora o pide cambios, y `publicar` publica las aprobadas cuya hora llegó (una tarea programada lo corre cada hora en punto, de 7 a. m. a 11 p. m.; meta: 3 historias diarias. **Historias, reels y posts** usan la misma pantalla (Por revisar · En cola · Publicadas · Descartadas, revisión tipo Tinder) y cada formato tiene su horario en el panel (Marketing → Historias / Reels / Posts → ⚙ Horario; por defecto historias 10:00, 13:00 y 19:00, reels 19:00 y posts 12:00): al aprobar, cada pieza entra en la próxima hora libre de su formato, en orden (la hora de `--cuando` solo sirve de referencia); el dueño puede ponerla primero, subirla o bajarla, fijarla con 📌, y las demás se reacomodan solas; **regla del dueño: siempre 10 historias «Por revisar»**, la revisión horaria completa las que falten). `agenda` muestra los próximos días y los que no tienen historia. Usa la API de D1 y la de Meta por el proxy de la sesión de Claude (sin claves en el repositorio) |
| `personaliza.js`, `tools/personalizados.js` | Diseños en vivo de los personalizados y sus imágenes de catálogo |
| `medicion.js`, `docs/medicion.md` | Medición (GA4, Píxel de Meta, Clarity): embudo, código de pedido y guía para activarla |
| `tools/pruebas.js` | Más de 90 pruebas de navegación, SEO, 3D, medición y accesibilidad con Playwright |
| `app.js`, `styles.css` | Interacción y diseño |
| `index.html`, `cuadro/…`, `cuadros-…/` | Páginas generadas (no editar a mano) |

## Cambiar algo
1. Edita `data/catalogo.json` (precio, número de WhatsApp, textos, un cuadro nuevo…).
2. Si agregaste imágenes nuevas en `img/cuadros/`: `python3 tools/imagenes.py`
3. `python3 tools/build.py`
4. Sube los cambios a GitHub: Cloudflare publica solo.

**Puntaje y tentativa de baja:** cada cuadro tiene `pts` (1 a 10), que ordena el catálogo dentro de cada grupo, y los flojos llevan `baja: 1` (van al final). Detalle en `docs/calificacion.md`.

**Reseñas de clientes:** agrega en `data/catalogo.json` una lista `"resenas"` con reseñas reales, por ejemplo
`"resenas": [{"t": "Llegó perfecto a Arequipa", "n": "Carla M.", "l": "Arequipa", "s": "leon-fuerza"}]` (`s`, el cuadro, es opcional).
Con al menos una, la portada muestra la sección «Lo que dicen nuestros clientes»; sin reseñas no aparece.

**Precio por cantidad:** en el catálogo, los cuadros sueltos se cobran de 3 en 3 a `precio.triptico` y 2 a `precio.diptico` (si es menor que 2 piezas). `config.precio` usa los precios del lienzo mediano (45 × 65); en las fichas manda `config.lienzo`.

**Pasar al dominio propio:** cambia `config.sitio` a `https://cuadrosfinos.pe` en `data/catalogo.json`, actualiza la redirección del `<head>` en `tools/build.py` y `admin/index.html`, ejecuta `build.py` y súbelo.

## Páginas para atraer tráfico (`tools/build_mas.py`)
`build.py` también genera, desde `data/crecimiento.json` y `mapas/`:
- **88 páginas de mapas** (`/mapa/` y `/mapa/<lugar>/`) con su vista previa. Si agregas mapas en `mapas/`, genera las imágenes con `node tools/mapas-previa.js` (no necesita servidor).
- **15 por profesión o rubro** (`/cuadros-para-abogados/`, `-dentistas/`, `-restaurantes/`…), **9 de regalos** (`/regalos/<ocasión>/`), **cruces ambiente × tema** (`/cuadros-para-sala/abstractos/`…), **6 guías** (`/guias/`, una con calculadora de tamaño) y **`/empresas/`** con cotizador (llega por WhatsApp y al panel como pedido `via: empresa`).
- `/cuadro/tu-ciudad/?f0=Arequipa` abre el personalizado con el lugar ya escrito.

## Fichas de los cuadros: todas en lienzo
Todas las fichas `/cuadro/<slug>/` usan el diseño y el flujo de compra que se probó con el lienzo «El Amor de Cristo»: galería, tamaños, «PAGAR AL RECIBIR», formulario contra entrega con región, provincia y distrito, «Combina con» y descuento por cantidad.
- **Plantilla:** `tools/ficha.html`. Los estilos están en `pdp.css` y se incrustan en cada ficha; la lógica está en `pdp.js`. `tools/build.py` llena la plantilla con los datos de cada cuadro (`window.PDP`).
- **Medidas y precios:** `config.lienzo` en `data/catalogo.json`.
  - Las medidas son 45 × 65, 65 × 95 y 95 × 135 cm; en los cuadros horizontales se giran.
  - Hay un precio para cada medida, otro para el tríptico y otro para el díptico (el juego completo), y un recargo para los personalizados.
  - Si cambias un precio ahí, se actualizan las fichas, las tarjetas del catálogo («Desde S/ …») y los cuadros del panel.
- **Fotos reales:** un cuadro puede traer fotos reales en su campo `lz` (`principal`, `fotos`, `medidas`, `vistas`, `pared`, y textos `cap`, `verso`, `vendidos`), como `el-amor-de-cristo`. Sin fotos, la galería se arma con la obra en 7 vistas: 1) de frente, 2) en un ambiente a escala, 3) girada en la pared con el canto de 3,5 cm, 4) en un segundo ambiente (según `a`: sala, dormitorio o sala con aparador; solo si entra a escala), 5) acercamiento con el tejido del lienzo, 6) medidas junto a una persona y 7) canto y bastidor por detrás (`config.lienzo.trasera`, la misma foto real para todos; reemplázala por una foto propia).
- **Personalizados:** los campos van en la ficha, sobre el botón, y la vista previa del lienzo cambia en vivo (`personaliza.js`). Los datos viajan en el pedido y en el mensaje de WhatsApp.
- **Dirección antigua del anuncio:** `/lienzo/el-amor-de-cristo/` redirige a `/cuadro/el-amor-de-cristo/` y conserva los parámetros (utm, fbclid, `?t=`). En los anuncios nuevos usa directamente `https://cuadrosfinos.plantify.pe/cuadro/el-amor-de-cristo/?utm_source=facebook&utm_medium=paid&utm_campaign=lienzo-amor-cristo`.
- **Circuito del anuncio de Meta:** `BASE=http://localhost:8765 node tools/circuito-anuncio.js` hace 100 compras simuladas desde Instagram y Facebook (celulares, tamaños, regiones, cuadros extra, pago adelantado, errores, volver a la página, computadora) y revisa textos encimados o cortados, imágenes, precios, el pedido y el mensaje de WhatsApp (`--solo 12`, `--capturas carpeta`).
- **Pruebas:** `LOCAL=1 node tools/anuncios-lienzo.js` y `anuncios-lienzo2.js` simulan 200 visitas desde anuncios. Con `PDP=/cuadro/<otro>/` prueban otra ficha.

## Probar
```bash
python3 -m http.server 8765 &
node tools/pruebas.js
python3 tools/validar-categorias.py   # menú, círculos y enlaces: cada categoría a su página, con 5+ cuadros
node tools/escenarios3.js  # 100 más: Tu ciudad, filtros y búsqueda, ficha a fondo, teclado y lector, rendimiento, seguridad, feeds
node tools/escenarios2.js  # 100 más: personas, textos, Google y redes, casos difíciles, celular real, navegadores, medición
node tools/escenarios.js   # 134 escenarios de compra: fricción, velocidad 4G, precios, fotos, anuncios, accesibilidad
```

## Qué incluye
- 100 páginas: inicio, 84 fichas (`/cuadro/<slug>/`), 8 colecciones, 3 especiales (más pedidos, nuevos, personalizados) y 4 por ambiente (sala, dormitorio, oficina, comedor).
- Cada cuadro tiene su página propia para compartir (WhatsApp, Facebook, copiar enlace) y para Google; Atrás vuelve al catálogo en el mismo lugar.
- “En tu pared”: el cuadro a escala sobre fotos reales de sala, dormitorio, oficina y escritorio.
- **3D y realidad aumentada**: el cuadro en 3D girable y «Ver en mi pared» con la cámara del celular, a tamaño real (model-viewer 4.3.1, alojado en `vendor/`).
- Personalizados con vista previa en vivo.
- **Un solo camino de compra, el del anuncio:** tocar un cuadro abre su ficha; «Agregar» abre el formulario contra entrega, donde se suman más cuadros al mismo pedido. No hay carrito ni «+» en las tarjetas.
  - Varios cuadros de una vez (botón «Pedir los 3» de «Ayúdame a elegir»): `/cuadro/<primero>/?con=slug,slug` abre la ficha del primero con el formulario abierto y los demás ya en el pedido.
  - Los enlaces viejos de selección compartida (`/?seleccion=…`) llevan a esa misma ficha. Lo que alguien tenía en el carrito viejo (`cf_bag`) le sale primero en «Combina con», sin meterse solo al pedido.
- **Categorías como la referencia:** menú Sala / Oficina / Dormitorio con subcategorías (`data/crecimiento.json → secciones`), círculos de portada (`circulosPortada`) y cuadros reclasificados por grupos (`productos[].g`); cada categoría tiene al menos 5 cuadros. Tabla completa en `docs/analisis-referencia-quadrosdecorativos.md` §9.
- **Diseño del sitio (portada, categorías, cabecera y pie)** tomado de la estructura de quadrosdecorativos.com (análisis en `docs/analisis-referencia-quadrosdecorativos.md`); la ficha del cuadro no se toca:
  - **Cabecera y portada:** cabecera con enlaces a la vista (Sala, Dormitorio, Oficina, Religiosos, Motivacionales, Personalizados, Todos), cinta en movimiento y `h1` centrado con categorías en círculos.
  - **Vitrinas y bloques:** vitrina de 20 cuadros, vitrinas por tema con «Ver más», bloques negros «Míralo en tu pared» y «El taller», filas por profesión, preguntas en tarjeta gris y texto para Google.
  - **Categorías:** título centrado con conteo, filtros Tema + **Formato** (verticales, horizontales, 2 y 3 piezas) y «Ordenar».
  - **Pie:** Dudas · Colecciones · Ideas · Atención, con formas de pago.
  - **Código:** `site_nav()`, `circulos()`, `cinta()` y `vitrina()` en `tools/build.py`. `nav_menu()` sigue siendo el menú de la ficha.
- “Ayúdame a elegir”, búsqueda sin tildes con palabras clave por tema (médico, abogado, regalo…) (tecla `/`), filtros compartibles (`?q=`, `?c=`, `?sub=`, `?amb=`).
- **SEO:** títulos y descripciones únicos, canonical, Open Graph con imagen propia por cuadro (WhatsApp/Facebook), datos estructurados (Store/LocalBusiness, Product con precio en PEN y envío, BreadcrumbList, FAQPage, ItemList, WebSite con buscador), sitemap con imágenes.
- **SEO técnico:** sitemap con `lastmod` real (solo cambia si cambia la página; huellas en `data/lastmod.json`), `hreflang` es-PE/es/x-default, fuentes que no bloquean el render, y enlaces internos a todas las páginas de cruce y profesión.
- **IndexNow:** tras cada publicación, `.github/workflows/indexnow.yml` ejecuta `tools/indexnow.py` y avisa a Bing, Yandex, Seznam y Naver (y por Bing, a ChatGPT y Copilot) qué páginas cambiaron. A mano: `python3 tools/indexnow.py --todo`.
- **Redes y devoluciones (opcional):** agrega en `config` de `data/catalogo.json` `"redes": {"instagram": "https://instagram.com/…", "facebook": "…", "tiktok": "…"}` (sale como `sameAs` y, para Instagram, como ícono en el pie de página y en el pie de cada ficha) y `"devoluciones": {"dias": 7}` (activo; `{"dias": 0}` si no se aceptan; `"costo": "FreeReturn"` o `"ReturnShippingFees"` si se quiere declarar quién paga el envío de vuelta) (sale en cada producto como política de devolución, que Google pide para la ficha de comercio).
- **GEO (buscadores con IA):** `llms.txt` y `llms-full.txt` con datos clave y catálogo completo, `robots.txt` que permite a GPTBot, ClaudeBot, PerplexityBot, etc.; descripciones factuales por cuadro.
- **SEO local:** Lima / Perú en datos estructurados, `geo.region`, páginas por ambiente y menciones de envío a provincias.
- Rendimiento: miniaturas de 400 px, imagen principal precargada, caché larga con versión, cabeceras de seguridad (`_headers`).
- Accesibilidad: teclado completo, foco atrapado en ventanas, `aria-*`, contraste, `prefers-reduced-motion`.
