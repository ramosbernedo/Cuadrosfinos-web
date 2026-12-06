# Análisis de referencia: quadrosdecorativos.com

Revisado el 5 de diciembre de 2026, en escritorio (1440 px) y móvil (iPhone 13).
Páginas vistas: portada y categoría «Quadros para Sala».

**Regla del encargo:** la ficha del cuadro (PDP: `cuadro/`, `pdp.css`, `pdp.js`) se queda
como está. Lo que se toma de la referencia es todo lo demás: cabecera, portada, categorías y pie.

**Qué se copia y qué no:** copiamos la *estructura*, el orden de las secciones, el ritmo y los
patrones de interfaz. No copiamos su marca, sus textos, sus fotos, sus obras ni su verde
corporativo: todo eso es suyo. El contenido sigue siendo el de Cuadros Finos (lienzo, Lima, S/,
WhatsApp, Yape/Plin) y la paleta sigue siendo blanco, grises y negro.

---

## 1. Lo que hace bien la referencia (en una línea)

Es una **galería de productos con poco texto**: casi toda la portada son rejillas de cuadros
agrupadas por tema, cada una con un título grande centrado y un «Ver más». La confianza
(clientes, fábrica, preguntas) va intercalada entre rejilla y rejilla, nunca antes del primer producto.

## 2. Estructura de la portada, en orden

| # | Sección de la referencia | Qué es | Equivalente en Cuadros Finos |
|---|---|---|---|
| 1 | Barra de anuncio | Franja fina arriba con la promoción y un cupón copiable | No existe → **crear** («Envío gratis a todo el Perú · Lienzos desde S/ 139.90») |
| 2 | Cabecera | Logo a la izquierda, 6–7 enlaces de texto en línea (Sala, Oficina, Dormitorio, Personalizados, Todos, Ver en mi pared, Artistas), lupa y carrito a la derecha. Fija al hacer scroll | Hoy es menú con desplegable «Por tema» → **pasar a enlaces planos en línea** |
| 3 | Banner principal | Carrusel de 3 imágenes a todo el ancho con titular y botón | Hero actual con la pared blanca y lámpara → se mantiene, opcionalmente con 2–3 diapositivas |
| 4 | Cinta en movimiento | Franja con texto que se desplaza (envío, % de descuento, tiempo limitado) | **Crear** con mensajes propios (Hecho en Lima · Envío gratis · Listo para colgar · Pago con Yape) |
| 5 | H1 + subtítulo centrado | «Cuadros decorativos…» grande, una línea de apoyo | El H1 hoy está dentro del hero → **bajarlo aquí**, centrado |
| 6 | Carrusel de categorías en círculos | 12 círculos con foto y etiqueta en mayúsculas pequeñas (Religiosos, Motivación, Abstractos, León…) | Hoy es la sección «¿Qué cuadro buscas?» → **convertir en fila de círculos** justo debajo del H1 |
| 7 | Vitrina principal | Rejilla 4 columnas × 5 filas (20 cuadros), sin título | «Lo que más se cuelga» → **ampliar a 16–20 cuadros**, sin cabecera |
| 8 | «Quien ya compró» | Carrusel de fotos de clientes con su cuadro colgado | «Ya cuelgan en sus casas» (reseñas en texto) → **pasar a carrusel de fotos** con nombre y cuadro |
| 9 | Bloque «Míralo en tu pared» | Tarjeta negra redondeada, texto a la izquierda, imagen con esquinas de visor a la derecha, botón blanco | «Míralo en tu pared» ya existe → **rediseñar como tarjeta negra** |
| 10 | Lanzamientos | Título centrado + subtítulo + rejilla 4×3 + «Ver más ›» | Hay página `nuevos/` → **añadir rejilla «Nuevos»** |
| 11 | Bloque fábrica | Fondo negro, texto «quién hace tus cuadros» + video vertical | «Cada cuadro se arma a pedido» → **pasar a fondo negro con video/foto del taller** |
| 12–17 | Rejillas por tema | 6 rejillas seguidas (Jesús, León, Oficina, 3D, Personalizados, Abstractos), cada una 4×3 + «Ver más» | **Crear**: Religiosos, Motivacionales, Para oficina/profesionales, Trípticos (3 piezas), Personalizados, Abstractos |
| 18 | Artistas | Filas horizontales deslizables, una por artista, con «Ver todas las obras ›» | No aplica tal cual → **reutilizar el patrón como filas por profesión** (Abogados, Médicos, Psicólogos…) |
| 19 | Serie de videos | 3 videos de YouTube en fila | Opcional; omitir hasta tener contenido |
| 20 | Preguntas frecuentes | Título «¿Preguntas? Respuestas.» + acordeón en tarjeta gris clara | «Lo que nos preguntan» ya existe → **misma tarjeta gris con acordeón +** |
| 21 | Texto SEO | Fondo gris, 3 bloques H2 con enlaces internos a categorías | Hoy el texto SEO está en las categorías → **añadir bloque al pie de la portada** |
| 22 | Franja Instagram | Usuario, nº de seguidores, barra de meta, botón «Seguir» | **Crear** versión simple (Instagram / TikTok + botón) |
| 23 | Pie | 4 columnas: Dudas · Programas · Información · Soporte (WhatsApp, teléfono, correo, horario); medios de pago en logos; razón social y dirección abajo | Pie actual con 3 columnas → **pasar a 4 columnas** + logos Yape/Plin/Visa + RUC y dirección |
| — | Botón WhatsApp flotante | Verde, abajo a la derecha, en todas las páginas | Revisar que esté en todas |

## 3. Página de categoría

Orden de arriba abajo:

1. Misma cabecera y barra de anuncio.
2. **Fila de círculos con subcategorías** (Religiosos, Sala de estar, Sala de jantar, Aparador…).
3. **Título centrado + contador**: «Cuadros para sala · 74 obras disponibles».
4. Una línea de ayuda con enlace: «¿Dudas con el tamaño? Mándanos una foto de tu pared».
5. **Chips de formato** en una fila: Todos · Verticales · Horizontales · 2 piezas · 3 piezas · Panorámicos.
   A la derecha, **«Ordenar: Más vendidos ▾»**.
6. **Rejilla de 5 columnas** en escritorio, 2 en móvil. Muchas fotos son del cuadro en un ambiente
   (sala con sofá), mezcladas con fotos del cuadro solo.
7. Preguntas frecuentes, franja de redes y pie.

Comparado con lo nuestro: hoy tenemos hero de categoría con texto largo, buscador y filtro por
tema antes de los productos. La referencia pone **los productos casi arriba del todo**; el texto
largo baja al final. Propuesta: quitar el `lhero` grande, dejar título + contador, pasar los temas
a círculos y los formatos a chips, y mover «Más específico / Sigue explorando» y el texto SEO debajo de la rejilla.

## 4. Tarjeta de producto (en todas las rejillas)

- Imagen sin recorte ni borde, sobre fondo blanco, proporción cuadrada; el cuadro se ve entero.
- Debajo: nombre en 15 px, peso medio, hasta 2 líneas.
- Precio: «desde» en gris + **precio anterior tachado** en gris + **precio actual en negrita**
  (ellos en verde; nosotros en negro).
- Sin botones, sin estrellas, sin etiquetas en la tarjeta. Toda la tarjeta es el enlace.
- Separación generosa entre filas (≈ 40 px).

## 5. Estilo visual

| Elemento | Referencia | Para Cuadros Finos |
|---|---|---|
| Fondo | Blanco, secciones alternas en gris muy claro (#f5f5f7) y bloques en negro | Igual (ya vamos en blanco/gris/negro) |
| Tipografía | Sans geométrica tipo Inter; títulos 40–48 px, peso 700, interletrado negativo | Usar la sans actual en negrita para títulos de sección |
| Títulos de sección | Centrados, con subtítulo de 2–3 líneas en gris | Igual |
| Etiquetas | Mayúsculas pequeñas, espaciadas, color acento («NUESTROS ARTISTAS», «SERIE EXCLUSIVA») | Igual, en gris oscuro |
| Esquinas | 12–16 px en tarjetas y bloques, botones píldora | Igual |
| Acento | Verde oscuro #1c5c46 (es su marca) | **No copiar**: negro |
| Animación | Aparición suave al hacer scroll, cinta en movimiento | Igual, respetando `prefers-reduced-motion` |
| Ancho | Contenido ≈ 1200 px centrado | Igual |

## 6. Móvil

- Cabecera: logo, lupa, carrito, hamburguesa.
- Barra de anuncio en dos líneas (texto + cupón).
- Banner con puntos de paginación.
- Círculos de categoría deslizables con el dedo.
- Rejillas a 2 columnas; filas de artistas deslizables en horizontal.

## 7. Lo que NO conviene copiar

- El aviso emergente de «compras desde fuera del país»: tapa la página y no aplica.
- Los nombres de famosos que compraron: solo si son clientes reales nuestros y con permiso.
- Los precios inflados para tachar: el precio anterior tachado debe ser un precio que de verdad
  se haya cobrado (Indecopi / Código de Protección al Consumidor).
- Su contador de seguidores y su meta: sirve solo si los números son reales.

## 8. Plan de trabajo propuesto (por orden de impacto)

1. **Cabecera + barra de anuncio + cinta**: enlaces planos, fija al hacer scroll. (`index.html`, `styles.css`, plantilla de categorías)
2. **Portada**: H1 centrado, círculos de categorías, vitrina de 16–20 cuadros arriba de todo.
3. **Rejillas por tema** con «Ver más» (Religiosos, Motivacionales, Profesionales, Trípticos, Personalizados, Abstractos).
4. **Tarjeta de producto** unificada (nombre + precio, sin adornos) para portada y categorías.
5. **Categorías**: título + contador, chips de formato, ordenar, rejilla de 5 columnas; texto abajo.
6. **Bloques negros**: «Míralo en tu pared» y «Hecho a mano en Lima».
7. **Clientes en fotos**, **FAQ en tarjeta gris**, **texto SEO** y **pie de 4 columnas**.

La ficha del cuadro no se toca en ninguno de estos pasos; solo hereda la cabecera y el pie nuevos.

---

## 9. Categorías de la referencia y cómo quedaron en Cuadros Finos (6 de diciembre de 2026)

La referencia ordena todo por **ambiente** (Sala · Escritório · Quarto · Personalizados · Todos) y, dentro de
cada uno, por **subcategorías de tema o de uso**. Se replicó esa estructura con nombres y obras propias.

| Referencia | Cuadros Finos | Página |
|---|---|---|
| **Quadros para Sala** | **Sala** | `/cuadros-para-sala/` |
| · Religiosos | Religiosos | `/cuadros-religiosos/` |
| · Sala de jantar | Comedor | `/cuadros-para-comedor/` |
| · Aparador | Aparador | `/cuadros-para-aparador/` (nueva) |
| · Abstratos | Abstractos | `/cuadros-abstractos/` |
| · Leão | León | `/cuadros-de-leon/` (nueva) |
| · Paisagem | Paisajes | `/cuadros-de-paisajes/` (nueva) |
| · Cozinha | Cocina | `/cuadros-para-cocina/` |
| · Madeira | — (solo vendemos lienzo) | — |
| — | Botánicos, 3 piezas | `/cuadros-botanicos/`, `/cuadros-de-3-piezas/` |
| **Quadros para Escritório** | **Oficina** | `/cuadros-para-oficina/` |
| · Motivação | Motivación | `/cuadros-motivacionales/` |
| · Advocacia | Abogados | `/cuadros-para-abogados/` |
| · Contabilidade | Contadores | `/cuadros-para-contadores/` |
| · Cultura empresarial | Cultura empresarial | `/cuadros-de-cultura-empresarial/` (nueva) |
| · Criptomoedas | Criptomonedas | `/cuadros-de-criptomonedas/` (nueva) |
| · Gangsters | Animales con traje (obras originales, sin personajes de películas) | `/cuadros-de-animales-con-traje/` (nueva) |
| · Odontologia / Consultório / Psicologia | Dentistas / Médicos / Psicólogos | `/cuadros-para-…/` |
| — | Arquitectos, Emprendedores | `/cuadros-para-…/` |
| **Quadros para Quarto** | **Dormitorio** | `/cuadros-para-dormitorio/` |
| · Mapas | Mapas | `/mapa/` |
| · Quarto de bebê | Bebé (colección Infantiles) | `/cuadros-infantiles/` (nueva) |
| · Quarto de casal | Parejas | `/cuadros-para-parejas/` (nueva) |
| · Quarto de solteiro | Juveniles | `/cuadros-juveniles/` (nueva) |
| · Quarto feminino / masculino | Para mujer / Para hombre | `/cuadros-para-mujer/` (nueva), `/cuadros-para-hombre/` |
| **Personalizados** | Personalizados | `/cuadros-personalizados/` |

**Dónde se configura**
- `data/crecimiento.json → secciones`: el menú Sala / Oficina / Dormitorio con sus subcategorías (nombre, página, cuadro de la foto).
  Sale en el menú (desplegable en escritorio, agrupado en el celular) y como círculos en la página de cada ambiente y sus subcategorías.
- `data/crecimiento.json → circulosPortada`: los círculos de la portada (como los 13 de la referencia).
- `data/catalogo.json → productos[].g`: **grupos** de cada cuadro (la reclasificación). Una página de `busquedas` muestra
  su lista `s` más todos los cuadros que llevan su id en `g`. Para sumar un cuadro a «León», agrega `"cuadros-de-leon"` a su `g`.
- Cada categoría tiene al menos 5 cuadros; para llegar se agregaron 16 obras nuevas (cripto, animales con traje,
  infantiles, botánicos y una de pareja).
