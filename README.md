# Cuadros Finos — sitio web

Tienda de cuadros en blanco y negro con marco. Sitio estático (HTML, CSS y JS) generado con Python y publicado en Cloudflare Pages.
Catálogo e imágenes tomados de cuadros.plantify.pe (mismos dueños), con marca propia.

**En línea:** https://cuadrosfinos.plantify.pe (cuadrosfinos.pages.dev redirige aquí)

## Cómo está armado
| Archivo / carpeta | Qué es |
|---|---|
| `data/catalogo.json` | **Única fuente de datos**: precios, WhatsApp, dominio, colecciones, ambientes y los 84 cuadros |
| `tools/build.py` | Genera todas las páginas, `data.js`, `sitemap.xml`, `robots.txt`, `llms.txt`… |
| `tools/logo.py`, `tools/logo-png.js` | Logo (marco con destello): SVG con letras en trazos y PNG en blanco, negro y dorado en `img/marca/`, y `img/favicon.svg` |
| `tools/imagenes.py` | Genera miniaturas (`img/cuadros/t/`), imágenes para compartir (`img/og/`) e íconos |
| `tools/portada.py` | Fotos del carrusel de la portada: pone cualquier cuadro en la escena de la pared oscura con lámpara (`python3 tools/portada.py <slug>`), luego se agrega a `portada` en `data/catalogo.json` |
| `tools/normalizar.py` | **Estándar de imágenes web**: obra en 1200 × 1800 px (máx. 200 KB), miniatura de 600 px; reduce lo que sobra y lista qué cumple, qué es aceptable y qué hay que redibujar (`--informe`) |
| `tools/marco3d.py` | Genera los marcos 3D a tamaño real (`3d/*.glb`) para la vista 3D y la realidad aumentada |
| `tools/paredes.py` | Convierte fotos reales en paredes vacías calibradas a escala para «En tu pared» |
| `tools/normalizar.py` | **Estándar de imágenes web**: obra en 1200 × 1800 px (máx. 200 KB), miniatura de 600 px; reduce lo que sobra y lista qué cumple, qué es aceptable y qué hay que redibujar (`--informe`) |
| `tools/imprimir.py` | **Archivos para la imprenta**: JPG a la medida exacta (30×40 por defecto) a 300 dpi, ampliados con IA y con margen de seguridad. `python3 tools/imprimir.py leon-de-juda --zip` (guía en `.claude/skills/imprimir/`) |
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

**Precio por cantidad:** los cuadros sueltos de 30 × 37 se cobran de 3 en 3 a `precio.triptico` y 2 a `precio.diptico` (si es menor que 2 piezas). Se ajusta solo al cambiar esos precios.

**Pasar al dominio propio:** cambia `config.sitio` a `https://cuadrosfinos.pe` en `data/catalogo.json`, actualiza la redirección del `<head>` en `tools/build.py` y `admin/index.html`, ejecuta `build.py` y súbelo.

## Páginas para atraer tráfico (`tools/build_mas.py`)
`build.py` también genera, desde `data/crecimiento.json` y `mapas/`:
- **88 páginas de mapas** (`/mapa/` y `/mapa/<lugar>/`) con su vista previa. Si agregas mapas en `mapas/`, genera las imágenes con `node tools/mapas-previa.js` (no necesita servidor).
- **15 por profesión o rubro** (`/cuadros-para-abogados/`, `-dentistas/`, `-restaurantes/`…), **9 de regalos** (`/regalos/<ocasión>/`), **cruces ambiente × tema** (`/cuadros-para-sala/abstractos/`…), **6 guías** (`/guias/`, una con calculadora de tamaño) y **`/empresas/`** con cotizador (llega por WhatsApp y al panel como pedido `via: empresa`).
- `/cuadro/tu-ciudad/?f0=Arequipa` abre el personalizado con el lugar ya escrito.

## Página experimental para anuncios: lienzo «El Amor de Cristo»
`/lienzo/el-amor-de-cristo/` copia el diseño y el orden de una ficha de la competencia (tema Dawn de Shopify) para probarla con anuncios. No reemplaza ninguna ficha, no sale en el menú ni en el sitemap y no se indexa (`noindex`).
- Está hecha a mano (no la genera `build.py`). Precios, precio tachado, tamaños y textos están en el bloque `LIENZO` al inicio del script de la página.
- Todas las vistas (lienzo 3D, en la sala a escala, canto, detalle, medidas) salen de **una sola imagen**: `img/lienzo/el-amor-de-cristo/amor-de-cristo.webp`, vertical 47:67 (por ejemplo 1400 × 2000 px), obra de Arte Divino usada con su permiso. Si la cambias, usa un nombre nuevo de archivo (las imágenes quedan en caché 30 días). Fotos reales del producto van en `fotos`.
- Igual que la original, no hay «Agregar al carrito»: el botón «PAGAR AL RECIBIR» (también fijo abajo) abre un formulario de pago contra entrega con nombre, teléfono, dirección, región y ciudad. Al enviarlo, el pedido se guarda en el panel (`via: lienzo`, con cliente, teléfono, dirección y tipo de envío) y se abre WhatsApp con el mismo mensaje que usa la app de contra entrega. Mide igual que el resto (`view_item`, `begin_checkout`, `add_payment_info`, `generate_lead`).
- Los datos de tu negocio que muestra la original (años en el mercado, número de compradores, unidades disponibles, RUC y razón social, foto del taller) están en el bloque `LIENZO` y aparecen cuando los llenas.
- **Unidades disponibles** («Solo N und disponibles»): las calcula `/api/stock` con los pedidos reales del panel (sin los cancelados). Reglas en `functions/_lib/stock.js`: parte de 19, cada sábado (hora de Lima) se suman 20 sin pasar de 40 y, si baja a 5 o menos, se suman 20 de inmediato. Todos ven el mismo número; si el servidor no responde, la línea no se muestra.
- Enlace para el anuncio: `https://cuadrosfinos.plantify.pe/lienzo/el-amor-de-cristo/?utm_source=facebook&utm_medium=paid&utm_campaign=lienzo-amor-cristo` (agrega `&t=97x67` para abrir en otro tamaño).

## Probar
```bash
python3 -m http.server 8765 &
node tools/pruebas.js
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
- Selección de varios cuadros → un solo pedido por WhatsApp; se puede compartir por enlace (`?seleccion=`).
- Navegación: menú «Por ambiente» y «Por tema», bloque «Encuentra tu cuadro» en la portada, filtros Tema + Dónde con conteos en vivo y «Ver más».
- “Ayúdame a elegir”, búsqueda sin tildes con palabras clave por tema (médico, abogado, regalo…) (tecla `/`), filtros compartibles (`?q=`, `?c=`, `?sub=`, `?amb=`).
- **SEO:** títulos y descripciones únicos, canonical, Open Graph con imagen propia por cuadro (WhatsApp/Facebook), datos estructurados (Store/LocalBusiness, Product con precio en PEN y envío, BreadcrumbList, FAQPage, ItemList, WebSite con buscador), sitemap con imágenes.
- **SEO técnico:** sitemap con `lastmod` real (solo cambia si cambia la página; huellas en `data/lastmod.json`), `hreflang` es-PE/es/x-default, fuentes que no bloquean el render, y enlaces internos a todas las páginas de cruce y profesión.
- **IndexNow:** tras cada publicación, `.github/workflows/indexnow.yml` ejecuta `tools/indexnow.py` y avisa a Bing, Yandex, Seznam y Naver (y por Bing, a ChatGPT y Copilot) qué páginas cambiaron. A mano: `python3 tools/indexnow.py --todo`.
- **Redes y devoluciones (opcional):** agrega en `config` de `data/catalogo.json` `"redes": {"instagram": "https://instagram.com/…", "facebook": "…", "tiktok": "…"}` (sale como `sameAs`) y `"devoluciones": {"dias": 7}` (activo; `{"dias": 0}` si no se aceptan; `"costo": "FreeReturn"` o `"ReturnShippingFees"` si se quiere declarar quién paga el envío de vuelta) (sale en cada producto como política de devolución, que Google pide para la ficha de comercio).
- **GEO (buscadores con IA):** `llms.txt` y `llms-full.txt` con datos clave y catálogo completo, `robots.txt` que permite a GPTBot, ClaudeBot, PerplexityBot, etc.; descripciones factuales por cuadro.
- **SEO local:** Lima / Perú en datos estructurados, `geo.region`, páginas por ambiente y menciones de envío a provincias.
- Rendimiento: miniaturas de 400 px, imagen principal precargada, caché larga con versión, cabeceras de seguridad (`_headers`).
- Accesibilidad: teclado completo, foco atrapado en ventanas, `aria-*`, contraste, `prefers-reduced-motion`.
