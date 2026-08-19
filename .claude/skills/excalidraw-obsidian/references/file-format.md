# Formato del archivo `.excalidraw.md`

Extraído del código fuente del plugin (`src/shared/ExcalidrawData.ts` → `generateMDBase()`,
`getMarkdownDrawingSection()`; `src/constants/constants.ts` → `FRONTMATTER`, `MD_*`) y de
`ExcalidrawAutomate.ts` → `boxedElement()`.

## 1. Ensamblado del archivo

El plugin construye el archivo exactamente así:

1. Frontmatter + línea de aviso.
2. Cuerpo libre del usuario (texto markdown normal, opcional).
3. `%%` — a partir de aquí todo es dato, oculto en la vista de lectura.
4. `# Excalidraw Data`, línea en blanco, `## Text Elements`.
5. Una entrada por elemento de texto: `` `${rawText} ^${id}` `` + línea en blanco.
6. `## Element Links` — solo si hay enlaces. Entradas `` `${id}: ${enlace}` `` + línea en blanco.
7. `## Embedded Files` — solo si hay imágenes/ecuaciones. Entradas `` `${fileId}: [[ruta]]` ``
   o `` `${id}: $$latex$$` `` + línea en blanco.
8. `## Drawing` + bloque de código con el JSON de la escena.
9. `` ``` `` de cierre y `%%` final.

El JSON se serializa con `JSON.stringify(scene, null, "\t")` y contiene exactamente las claves
`type`, `version`, `source`, `elements`, `appState`, `files`.

### Regex de lectura (a qué es tolerante el parser)

```js
const DRAWING_REG = /\n##? Drawing\n[^`]*(```json\n)([\s\S]*?)```\n/gm;
const DRAWING_REG_COMPRESSED = /(\n##? Drawing\n[^`]*(?:```compressed-json\n))([\s\S]*?)(```\n)/gm;
const RE_EXCALIDRAWDATA_NOSECTION_OK = /^(%%\n+)?# Excalidraw Data(?:\n|$)/m;
const RE_TEXTELEMENTS_NOSECTION_OK = /^(%%\n+)?##? Text Elements(?:\n|$)/m;
```

Consecuencias prácticas:
- `# Drawing` y `## Drawing` valen igual (idem Text Elements).
- El `%%` de apertura es opcional. Si se omite, el bloque de datos se ve en modo lectura.
- La sección `## Drawing` debe ir **al final**.

### `appState` útil

```json
{"gridSize": null, "viewBackgroundColor": "#ffffff", "theme": "dark"}
```

Una escena en blanco del plugin es literalmente:

```json
{"type":"excalidraw","version":2,"source":".../2.0.0","elements":[],"appState":{"gridSize":null,"viewBackgroundColor":"#ffffff"},"files":{}}
```

### Claves de frontmatter reconocidas

`excalidraw-plugin` (`parsed` | `raw`), `excalidraw-export-transparent`, `excalidraw-export-dark`,
`excalidraw-export-padding`, `excalidraw-export-pngscale`, `excalidraw-export-embed-scene`,
`excalidraw-default-mode` (`view` | `zen`), `excalidraw-onload-script`, `excalidraw-link-prefix`,
`excalidraw-link-brackets`, `excalidraw-url-prefix`, `excalidraw-linkbutton-opacity`,
`excalidraw-autoexport`, `excalidraw-mask`, `excalidraw-open-md`, `excalidraw-export-internal-links`,
`cssclasses`.

## 2. Plantilla de elemento

Campos que el propio plugin escribe en cada elemento nuevo (`boxedElement`):

```json
{
  "id": "identificador-unico",
  "type": "rectangle",
  "x": 0, "y": 0, "width": 200, "height": 100,
  "angle": 0,
  "strokeColor": "#1e1e1e",
  "backgroundColor": "transparent",
  "fillStyle": "hachure",
  "strokeWidth": 2,
  "strokeStyle": "solid",
  "roughness": 1,
  "opacity": 100,
  "roundness": { "type": 3 },
  "seed": 12345,
  "version": 1,
  "versionNonce": 123456789,
  "updated": 1700000000000,
  "isDeleted": false,
  "groupIds": [],
  "boundElements": [],
  "link": null,
  "locked": false,
  "frameId": null
}
```

**IDs:** cualquier string único. Excalidraw usa nanoid; a mano conviene usar nombres legibles,
pero **solo `[a-zA-Z0-9-]`**, porque los IDs de los elementos de texto se escriben como
referencias de bloque de Obsidian (`^id`) y otros caracteres las rompen.

`seed`/`versionNonce` son enteros aleatorios: solo importa que existan y no cambien
(el `seed` fija la forma del trazo a mano alzada entre renders).

### Enumeraciones

| Campo | Valores |
|---|---|
| `fillStyle` | `hachure`, `cross-hatch`, `solid`, `zigzag` |
| `strokeStyle` | `solid`, `dashed`, `dotted` |
| `strokeWidth` | `1` fino, `2` medio, `4` grueso |
| `roughness` | `0` arquitecto, `1` artista, `2` caricatura |
| `roundness` | `null` esquinas rectas, `{"type":2}` radio proporcional (líneas), `{"type":3}` radio adaptativo (cajas) |
| `opacity` | 0–100 |
| `fontFamily` | `1` Excalifont (manuscrita), `2` Nunito (normal), `3` Cascadia (monoespaciada), `4` fuente local |
| `fontSize` | `16` S, `20` M, `28` L, `36` XL |
| `textAlign` | `left`, `center`, `right` |
| `verticalAlign` | `top`, `middle`, `bottom` |
| `arrowhead` | `null`, `arrow`, `bar`, `dot`, `circle`, `circle_outline`, `triangle`, `triangle_outline`, `diamond`, `diamond_outline`, y `cardinality_*` para diagramas E-R |

Tipos de elemento: `rectangle`, `diamond`, `ellipse`, `text`, `line`, `arrow`, `freedraw`,
`image`, `frame`, `embeddable`, `iframe`.

### Elemento de texto

Añade sobre la plantilla base:

```json
{
  "type": "text",
  "text": "Hola\nmundo",
  "originalText": "Hola\nmundo",
  "rawText": "Hola\nmundo",
  "fontSize": 20,
  "fontFamily": 1,
  "textAlign": "center",
  "verticalAlign": "middle",
  "containerId": null,
  "autoResize": true,
  "lineHeight": 1.25
}
```

Las tres propiedades de texto son distintas y deben actualizarse a la vez:
- `text` — texto **renderizado y con los saltos de ajuste automático** que Excalidraw inserta.
- `originalText` — renderizado pero sin ajuste; sus `\n` son saltos intencionados del usuario.
- `rawText` — el original con el markup markdown intacto (p. ej. `[[nota]]` con corchetes).
  **Es este el que se escribe en `## Text Elements`.**

`lineHeight`: 1.25 con `fontFamily` 1, 1.35 con 2, 1.2 con 3.
`autoResize: true` → el ancho se ajusta al texto; `false` → el texto se ajusta al ancho.

### Texto dentro de un contenedor

El vínculo es **bidireccional** y los dos lados son obligatorios:

- en el texto: `"containerId": "<id-de-la-caja>"`, `"autoResize": false`
- en la caja: `"boundElements": [{"id": "<id-del-texto>", "type": "text"}]`

Excalidraw recalcula posición y tamaño del texto al abrir, así que basta con aproximar `x`/`y`.
El padding del contenedor es 5 px por lado.

### Flechas y líneas

```json
{
  "type": "arrow",
  "x": 200, "y": 50,
  "width": 200, "height": 0,
  "points": [[0, 0], [200, 0]],
  "startArrowhead": null,
  "endArrowhead": "arrow",
  "startBinding": { "elementId": "cajaA", "fixedPoint": [1, 0.5], "mode": "orbit" },
  "endBinding":   { "elementId": "cajaB", "fixedPoint": [0, 0.5], "mode": "orbit" },
  "elbowed": false
}
```

- `points` son **coordenadas locales** relativas a `x`/`y`; el primero es siempre `[0,0]`.
- `width`/`height` deben coincidir con la extensión de `points`.
- `fixedPoint` es un ratio 0–1 sobre el ancho y el alto del elemento vinculado:
  `[1,0.5001]` = centro del lado derecho, `[0,0.5001]` = centro del izquierdo, `[0.5001,0]` = centro del superior.
  **Nunca usar `0.5` exacto:** el plugin lo sustituye por `0.5001` (`normalizeFixedPoint`), porque el
  valor central exacto degenera el cálculo del anclaje. Los valores fuera de 0–1 se recortan a `0.5001`.
- `mode`: `orbit` (por defecto) mantiene la punta fuera de la forma, `inside` la deja llegar al punto
  exacto. `normalizeBindMode` fuerza cualquier otro valor a `orbit`. (`skip` solo existe en versiones
  posteriores a la 2.26.)
- Cada elemento vinculado debe listar la flecha en su `boundElements`:
  `{"id": "<id-de-la-flecha>", "type": "arrow"}`.
- `type: "line"` acepta además `"polygon": true` para cerrar la figura.

> **Versión.** El formato `{elementId, mode, fixedPoint}` está verificado contra el plugin
> **v2.26.4** instalado (se comprobó `addArrow` en su `main.js`). Versiones bastante anteriores
> usaban `{elementId, focus, gap}`. Ante la duda con otro vault, comprobarlo así:
> `Select-String -Path <vault>\.obsidian\plugins\obsidian-excalidraw-plugin\main.js -Pattern 'startBinding:\{'`.
> Una flecha sin `startBinding`/`endBinding` funciona en cualquier versión: se dibuja bien, pero no
> sigue a las cajas al moverlas.
>
> Los arrowheads `cardinality_*` (diagramas E-R) **no** existen en 2.26.4; son de versiones posteriores.

### Imágenes

El elemento lleva `"fileId": "<hash>"`, y el binario va en `files` de la escena, o bien se
referencia desde `## Embedded Files` como `fileId: [[imagen.png]]` (el modo recomendado en
Obsidian: la imagen queda en el vault, no incrustada en base64).

## 3. Ejemplo completo y válido

Dos cajas con texto y una flecha vinculada.

````markdown
---
excalidraw-plugin: parsed
tags: [excalidraw]
---
==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==

%%
# Excalidraw Data

## Text Elements
Entrada ^texto-a

Salida ^texto-b

## Drawing
```json
{
	"type": "excalidraw",
	"version": 2,
	"source": "https://github.com/zsviczian/obsidian-excalidraw-plugin/releases/tag/2.0.0",
	"elements": [
		{
			"id": "caja-a", "type": "rectangle",
			"x": 0, "y": 0, "width": 200, "height": 100, "angle": 0,
			"strokeColor": "#1971c2", "backgroundColor": "#a5d8ff",
			"fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
			"roughness": 1, "opacity": 100, "roundness": { "type": 3 },
			"seed": 481032, "version": 1, "versionNonce": 102938475,
			"updated": 1700000000000, "isDeleted": false,
			"groupIds": [], "boundElements": [
				{ "id": "texto-a", "type": "text" },
				{ "id": "flecha-1", "type": "arrow" }
			],
			"link": null, "locked": false, "frameId": null
		},
		{
			"id": "texto-a", "type": "text",
			"x": 60, "y": 37, "width": 80, "height": 25, "angle": 0,
			"strokeColor": "#1e1e1e", "backgroundColor": "transparent",
			"fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
			"roughness": 1, "opacity": 100, "roundness": null,
			"seed": 592013, "version": 1, "versionNonce": 203948576,
			"updated": 1700000000000, "isDeleted": false,
			"groupIds": [], "boundElements": [], "link": null,
			"locked": false, "frameId": null,
			"text": "Entrada", "originalText": "Entrada", "rawText": "Entrada",
			"fontSize": 20, "fontFamily": 1,
			"textAlign": "center", "verticalAlign": "middle",
			"containerId": "caja-a", "autoResize": false, "lineHeight": 1.25
		},
		{
			"id": "caja-b", "type": "rectangle",
			"x": 400, "y": 0, "width": 200, "height": 100, "angle": 0,
			"strokeColor": "#2f9e44", "backgroundColor": "#b2f2bb",
			"fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
			"roughness": 1, "opacity": 100, "roundness": { "type": 3 },
			"seed": 673924, "version": 1, "versionNonce": 304958677,
			"updated": 1700000000000, "isDeleted": false,
			"groupIds": [], "boundElements": [
				{ "id": "texto-b", "type": "text" },
				{ "id": "flecha-1", "type": "arrow" }
			],
			"link": null, "locked": false, "frameId": null
		},
		{
			"id": "texto-b", "type": "text",
			"x": 460, "y": 37, "width": 80, "height": 25, "angle": 0,
			"strokeColor": "#1e1e1e", "backgroundColor": "transparent",
			"fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
			"roughness": 1, "opacity": 100, "roundness": null,
			"seed": 784035, "version": 1, "versionNonce": 405968778,
			"updated": 1700000000000, "isDeleted": false,
			"groupIds": [], "boundElements": [], "link": null,
			"locked": false, "frameId": null,
			"text": "Salida", "originalText": "Salida", "rawText": "Salida",
			"fontSize": 20, "fontFamily": 1,
			"textAlign": "center", "verticalAlign": "middle",
			"containerId": "caja-b", "autoResize": false, "lineHeight": 1.25
		},
		{
			"id": "flecha-1", "type": "arrow",
			"x": 200, "y": 50, "width": 200, "height": 0, "angle": 0,
			"strokeColor": "#1e1e1e", "backgroundColor": "transparent",
			"fillStyle": "solid", "strokeWidth": 2, "strokeStyle": "solid",
			"roughness": 1, "opacity": 100, "roundness": { "type": 2 },
			"seed": 895146, "version": 1, "versionNonce": 506978879,
			"updated": 1700000000000, "isDeleted": false,
			"groupIds": [], "boundElements": [], "link": null,
			"locked": false, "frameId": null,
			"points": [[0, 0], [200, 0]],
			"startArrowhead": null, "endArrowhead": "arrow",
			"startBinding": { "elementId": "caja-a", "fixedPoint": [1, 0.5001], "mode": "orbit" },
			"endBinding": { "elementId": "caja-b", "fixedPoint": [0, 0.5001], "mode": "orbit" },
			"elbowed": false
		}
	],
	"appState": { "gridSize": null, "viewBackgroundColor": "#ffffff" },
	"files": {}
}
```
%%
````

## 4. Lista de comprobación antes de entregar un archivo

- [ ] `excalidraw-plugin: parsed` en el frontmatter.
- [ ] Cada elemento `text` tiene una entrada `^id` en `## Text Elements`, y viceversa.
- [ ] `text`, `originalText` y `rawText` coinciden entre sí.
- [ ] Todo `containerId` tiene su `boundElements` recíproco, y toda flecha vinculada figura en el `boundElements` de ambas cajas.
- [ ] Todos los `id` son únicos y solo usan `[a-zA-Z0-9-]`.
- [ ] En cada flecha/línea, `points[0]` es `[0,0]` y `width`/`height` cuadran con los puntos.
- [ ] El JSON parsea (`node -e` o `ConvertFrom-Json`) y la sección `## Drawing` va la última, cerrada con ` ``` ` y `%%`.
