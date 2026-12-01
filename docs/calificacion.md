# Calificación del catálogo (diciembre 2026)

Cada cuadro tiene en `data/catalogo.json`:
- `pts`: puntaje de 1 a 10 (impacto visual, calidad de imagen, coherencia con la marca blanco y negro, atractivo comercial).
  Ordena los cuadros dentro de cada grupo: «Más pedidos» y «Nuevos» siguen primero; dentro de ellos, el de mayor puntaje sube.
- `baja: 1`: **tentativa de baja**. Siguen a la venta y con su página, pero van al final de todas las listas y no llevan la etiqueta «Nuevo».
  Para darlos de baja definitivamente, bórralos del catálogo; para rescatarlos, quita `baja` y sube `pts`.

## Tentativa de baja
| Cuadro | Motivo |
|---|---|
| `nunca-fue-suerte` | En la pared se lee como un rectángulo negro: el texto es diminuto. |
| `cruz-de-piedra` | Blanco sobre blanco, casi sin contraste; la cruz se pierde. |
| `piedra-01` | Textura genérica; nombre de archivo, no de cuadro. |
| `horizonte` | Imagen borrosa, parece una foto desenfocada; no aguanta la impresión. |
| `marmol-negro` | Parece una muestra de encimera, no un cuadro. |
| `dunas-al-atardecer` | Oasis con palmeras (Sahara) dentro de «Perú»; genérico y fuera de lugar. |
| `horizonte-musgo` | Colores apagados y turbios; en foto no luce. |
| `circulo-de-transmutacion` | Símbolos esotéricos/alquímicos: choca con el público religioso de la tienda. |

Ojo: algunos aparecen en listas hechas a mano de `data/crecimiento.json` (páginas de profesiones, regalos y guías),
por ejemplo `horizonte`, `piedra-01`, `marmol-negro` y `nunca-fue-suerte`. Si los das de baja, reemplázalos ahí.

## Todos los puntajes
| Cuadro | Slug | Tema | Puntaje | |
|---|---|---|---|---|
| Tríptico Santísima Trinidad | `triptico-santisima-trinidad` | fe | 9 |  |
| Sagrado Corazón de fuego | `sagrado-corazon-de-fuego` | fe | 9 |  |
| Virgen del Rosario | `virgen-del-rosario` | fe | 9 |  |
| Sagrada Familia | `sagrada-familia` | fe | 9 |  |
| La Última Cena | `ultima-cena` | fe | 9 |  |
| León de Judá | `leon-de-juda` | fe | 9 |  |
| Tríptico Fuerza · Visión · Lealtad | `triptico-fuerza-vision-lealtad` | poder | 9 |  |
| León · Fuerza | `leon-fuerza` | poder | 9 |  |
| Águila · Visión | `aguila-vision` | poder | 9 |  |
| Árbol de la vida | `arbol-de-la-vida` | cosmos | 8 |  |
| Tu cielo · personalizado | `tu-cielo` | cosmos | 8 |  |
| El Pastor y su oveja | `pastor-y-su-oveja` | fe | 8 |  |
| León · Padre | `trinidad-padre` | fe | 8 |  |
| Señor de los Milagros | `senor-de-los-milagros` | fe | 8 |  |
| Bendice este hogar · con tu apellido | `bendice-este-hogar` | fe | 8 |  |
| San Miguel Arcángel | `san-miguel-arcangel` | fe | 8 |  |
| Manos en oración | `manos-en-oracion` | fe | 8 |  |
| Cristo con corona de espinas | `cristo-corona-de-espinas` | fe | 8 |  |
| Corazón de María | `corazon-de-maria` | fe | 8 |  |
| Virgen con el Niño | `virgen-con-el-nino` | fe | 8 |  |
| Tu ciudad · mapa | `tu-ciudad` | lugares | 8 |  |
| Machu Picchu en niebla | `machu-picchu-niebla` | lugares | 8 |  |
| Themis · Justicia | `themis-justicia` | oficio | 8 |  |
| Vara de Esculapio | `vara-de-esculapio` | oficio | 8 |  |
| Proporción | `plano-del-arquitecto` | oficio | 8 |  |
| Frente a Machu Picchu | `papa-frente-a-machu-picchu` | papa | 8 |  |
| Cruz en la cumbre al amanecer | `papa-cruz-en-la-cumbre-al-amanecer` | papa | 8 |  |
| León Rey · Corona dorada | `leon-rey-corona-dorada` | poder | 8 |  |
| Tríptico Foco · Disciplina · Ejecución | `foco-disciplina-ejecucion` | poder | 8 |  |
| Lobo · Lealtad | `lobo-lealtad` | poder | 8 |  |
| El rey | `rey-de-ajedrez` | poder | 8 |  |
| Gorila · Respeto | `gorila-respeto` | poder | 8 |  |
| Jaguar en la selva | `jaguar-en-la-selva` | poder | 8 |  |
| Familia de leones | `familia-de-leones` | poder | 8 |  |
| La escalera | `la-escalera` | poder | 8 |  |
| Búho del saber | `buho-del-saber` | poder | 8 |  |
| Niebla · díptico | `niebla-diptico` | abstracto | 7 |  |
| Trazo | `trazo-negro` | abstracto | 7 |  |
| Arcos terracota | `arcos-terracota` | abstracto | 7 |  |
| Mujer en línea | `mujer-en-linea` | abstracto | 7 |  |
| Monstera | `monstera` | botanico | 7 |  |
| Ave del paraíso | `ave-del-paraiso` | botanico | 7 |  |
| Olivo en la niebla | `olivo-en-la-niebla` | botanico | 7 |  |
| Flor de la vida | `flor-de-la-vida` | cosmos | 7 |  |
| Fases de la luna | `fases-de-la-luna` | cosmos | 7 |  |
| Cubo de Metatrón | `cubo-de-metatron` | cosmos | 7 |  |
| Nuestra fecha | `nuestra-fecha` | cosmos | 7 |  |
| Cordero · Hijo | `trinidad-hijo` | fe | 7 |  |
| Paloma · Espíritu Santo | `trinidad-espiritu-santo` | fe | 7 |  |
| Sagrado Corazón | `sagrado-corazon` | fe | 7 |  |
| Familia · tu apellido | `familia-apellido` | fe | 7 |  |
| Luna sobre el mar | `luna-sobre-el-mar` | lugares | 7 |  |
| Acantilados | `acantilados` | lugares | 7 |  |
| Toro | `toro-de-mercado` | oficio | 7 |  |
| La cima | `la-cima` | oficio | 7 |  |
| Mazo y códigos | `mazo-y-codigos` | oficio | 7 |  |
| Mente | `mente` | oficio | 7 |  |
| Saludo en la plaza | `papa-saludo-en-la-plaza` | papa | 7 |  |
| Huellas en el desierto | `papa-huellas-en-el-desierto` | papa | 7 |  |
| Muelle al atardecer | `papa-muelle-al-atardecer` | papa | 7 |  |
| Catedral del Cusco | `papa-catedral-del-cusco` | papa | 7 |  |
| Orilla del río amazónico | `papa-orilla-del-rio-amazonico` | papa | 7 |  |
| Caballo negro | `caballo-negro` | poder | 7 |  |
| Disciplina · Ejecución · Foco | `disciplina-ejecucion-foco` | poder | 7 |  |
| Tigre en el agua | `tigre-en-el-agua` | poder | 7 |  |
| León en pinceladas | `leon-pinceladas` | poder | 7 |  |
| Duna | `duna-textura` | abstracto | 6 |  |
| Piedras de río | `piedras-de-rio` | abstracto | 6 |  |
| Turquesa fluido | `fluir-turquesa` | abstracto | 6 |  |
| Virgen María | `virgen-en-linea` | fe | 6 |  |
| El Buen Pastor | `buen-pastor` | fe | 6 |  |
| Jesús sobre las aguas | `jesus-sobre-las-aguas` | fe | 6 |  |
| El abrazo | `abrazo-de-cristo` | fe | 6 |  |
| Cóndor de los Andes | `condor-de-los-andes` | lugares | 6 |  |
| En construcción | `en-construccion` | oficio | 6 |  |
| Cruz sobre muro inca | `papa-cruz-sobre-muro-inca` | papa | 6 |  |
| Misa frente al mar | `papa-misa-frente-al-mar` | papa | 6 |  |
| Vigilia con velas | `papa-vigilia-con-velas` | papa | 6 |  |
| Elefanta y su cría | `elefanta-y-su-cria` | poder | 6 |  |
| Chimpancé con vino | `chimpance-con-vino` | poder | 6 |  |
| Piedra 01 | `piedra-01` | abstracto | 5 | **Baja** |
| Mármol negro | `marmol-negro` | abstracto | 5 | **Baja** |
| Horizonte musgo | `horizonte-musgo` | abstracto | 5 | **Baja** |
| Círculo de transmutación | `circulo-de-transmutacion` | cosmos | 5 | **Baja** |
| Cruz de piedra | `cruz-de-piedra` | fe | 5 | **Baja** |
| Dunas al atardecer | `dunas-al-atardecer` | lugares | 5 | **Baja** |
| Nunca fue suerte | `nunca-fue-suerte` | poder | 5 | **Baja** |
| Horizonte | `horizonte` | abstracto | 4 | **Baja** |
