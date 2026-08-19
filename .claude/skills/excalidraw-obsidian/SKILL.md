---
name: excalidraw-obsidian
description: Crear y editar dibujos de Excalidraw en Obsidian — escribir archivos .excalidraw.md directamente (diagramas, mapas mentales, flujos) o generar scripts de ExcalidrawAutomate. Usar cuando el usuario pida un dibujo, diagrama, esquema o gráfico para su vault de Obsidian, o quiera automatizar Excalidraw.
---

# Excalidraw para Obsidian

Plugin: `zsviczian/obsidian-excalidraw-plugin`. Hay **dos vías** para producir un dibujo.
Elegir conscientemente antes de escribir nada.

## Vía A — Escribir el archivo `.excalidraw.md` (por defecto desde Claude Code)

Se escribe el archivo en el vault y el usuario lo abre. No requiere Obsidian en ejecución.
Es la vía correcta cuando el resultado es *un dibujo concreto*.

**Detalle completo del formato y plantillas de elementos: `references/file-format.md`. Leerlo antes de generar el JSON.**

Esqueleto mínimo (todo el bloque de datos va comentado entre `%%`):

````markdown
---
excalidraw-plugin: parsed
tags: [excalidraw]
---
==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==

%%
# Excalidraw Data

## Text Elements
Texto del elemento ^IdDelElementoDeTexto

## Element Links
IdElemento: [[Otra nota]]

## Embedded Files
fileId: [[imagen.png]]

## Drawing
```json
{"type":"excalidraw","version":2,"source":"https://github.com/zsviczian/obsidian-excalidraw-plugin/releases/tag/2.0.0","elements":[],"appState":{"gridSize":null,"viewBackgroundColor":"#ffffff"},"files":{}}
```
%%
````

Reglas que hacen que el archivo abra limpio:

- `excalidraw-plugin: parsed` en el frontmatter es obligatorio.
- Las secciones `## Element Links` y `## Embedded Files` se omiten si están vacías; `## Text Elements` va siempre.
- Cada línea de `## Text Elements` es `<rawText> ^<id-del-elemento-de-texto>` seguida de **una línea en blanco**.
- El bloque de dibujo puede ser ```` ```json ```` (legible, editable) o ```` ```compressed-json ```` (LZ-string). **Escribir siempre `json` plano** — el comprimido no se puede generar a mano. El usuario puede comprimirlo luego con la paleta de comandos.
- Al final del bloque, siempre ` ``` ` y luego `%%`.

> ### Las dos reglas que corrompen el archivo si se incumplen
>
> **1. Ningún texto suelto puede ser multilínea.** Toda línea no vacía de `## Text Elements` tiene
> que acabar en `^id`. Un texto sin contenedor con `\n` dentro deja una línea huérfana, el parser
> del plugin pierde el sincronismo y, a partir de ahí, cada entrada que no logra emparejar **la
> crea como un elemento de texto nuevo en el lienzo, con el `^id` incluido como texto visible**.
> El daño se acumula en cada guardado: un archivo pasó de 33 textos a 76 entradas, y a 88 tras
> otra apertura, con copias del título esparcidas por el dibujo. Para una etiqueta de dos líneas,
> usa dos elementos de texto. **Esto vale también para el texto de un contenedor**: en la sección
> se escribe su `rawText`, así que un `\n` ahí rompe el archivo igual. El que sí lleva saltos —
> y debe llevarlos — es el campo `text`, que es la versión ya envuelta; deja que los calcule el
> generador y pasa siempre el texto en una sola línea lógica.
>
> **2. Ids opacos, no legibles.** Usar nombres como `lbl-titulo` o `paso-0-t` fue lo que permitió
> que el desajuste pasara desapercibido y se propagara. Genera ids al estilo nanoid (8 caracteres
> de `[0-9A-Za-z]`) y mantén los nombres legibles solo como variables dentro del generador —
> `scripts/ejemplo-generador.js` lo resuelve con una función `ID(nombre)` que mapea uno a otro.
>
> `scripts/validar.js` comprueba las dos. Pasarlo no es opcional.

### Flujo recomendado para dibujos de más de ~15 elementos

Escribir 100 elementos de JSON a mano invita a errores de bindings y de aritmética. En su lugar:

1. **Generar** con un script de Node que tenga helpers (`label`, `boxWithText`, `arrow`, `poly`).
   `scripts/ejemplo-generador.js` es uno completo y funcional: cópialo y cambia el contenido.
   Sus helpers ya resuelven los `boundElements` recíprocos y el centrado del texto.
2. **Validar**: `node scripts/validar.js dibujo.excalidraw.md` — recorre toda la checklist
   (ids, `^refs`, contenedores, bindings, `points[0]`, campos obligatorios) y sale con error si algo falla.
3. **Previsualizar**: `powershell scripts/preview.ps1 -In dibujo.excalidraw.md -Out preview.png`
   y **mirar el PNG con Read**. Es un render aproximado (sin roughness ni la tipografía real), pero
   revela solapes de etiquetas y desequilibrios de layout que el validador no puede ver.
   En un póster grande el PNG se reduce al leerlo y los solapes se vuelven invisibles:
   `powershell scripts/franjas.ps1 -In preview.png -Prefix f -N 4` lo parte en franjas legibles.
4. Solo entonces copiar el archivo al vault.

Dos defectos que solo salen mirando el render: **una línea de retorno que atraviesa una caja**
(las rutas largas hay que hacerlas pasar por los pasillos entre columnas) y **texto que se sale
de su caja**. Lo segundo conviene detectarlo en el generador: comparar el alto que pide el texto
envuelto contra el alto de la caja y avisar por consola.

Para inspeccionar un dibujo **ya existente** (el plugin los guarda comprimidos y son ilegibles):
`node scripts/descomprimir.js dibujo.excalidraw.md escena.json` — descomprime el bloque
`compressed-json` y además informa de entradas huérfanas o duplicadas en `## Text Elements`.
Sin dependencias: lleva el descompresor incorporado.

Requisitos: Node para generar y validar, PowerShell + System.Drawing (Windows) para la vista previa.
Nada más — no hace falta `npm install` ni tener Obsidian abierto.

Si el usuario ya editó el archivo en Obsidian, **avisarle de que cierre la nota antes de
sobrescribirla**: con el archivo abierto, Obsidian guarda encima y machaca los cambios.

Trampas ya pagadas, no volver a pisarlas:
- En líneas y flechas, `x`/`y` es **el primer punto**, no la esquina del bounding box; los `points`
  se normalizan respecto a `points[0]` y pueden ser negativos.
- `fixedPoint` nunca con `0.5` exacto (ver `references/file-format.md`).
- En PowerShell los nombres de variable **no** distinguen mayúsculas: un `$w` dentro de un bucle
  pisa el `$W` del lienzo sin avisar.

## Vía B — Script de ExcalidrawAutomate

Un `.md` en la carpeta de scripts del vault, ejecutado con el Script Engine dentro de Obsidian.
Es la vía correcta cuando se pide *automatizar*, transformar la selección, o generar dibujos
con bindings complejos (`ea.connectObjects` calcula el anclaje de las flechas solo).

**Guía oficial completa: `references/excalidraw-automate.md`. Leerla antes de escribir un script.**
Tipos: `references/type-definitions.md`. Índice de qué método usa cada script de ejemplo: `references/api-usage-index.md`. Utilidades sin vista activa: `references/excalidraw-lib-functions.md`.

Lo esencial:

```js
ea.clear();
ea.style.strokeColor = "#1e1e1e";
const a = ea.addRect(0, 0, 200, 100);
const b = ea.addRect(400, 0, 200, 100);
ea.connectObjects(a, "right", b, "left", { endArrowHead: "arrow" });
await ea.addElementsToView(false, true);
```

- Los elementos de la escena son **inmutables**: `getViewElements()` → `copyViewElementsToEAforEditing()` → modificar → `await ea.addElementsToView()`.
- Borrar = `isDeleted = true`. Ocultar = `opacity = 0`.
- Casi todo es `async`: usar `await`.
- Preferir métodos `ea.*` sobre `window.ExcalidrawLib.*`.

## Elegir la vía

| Petición | Vía |
|---|---|
| "hazme un diagrama de X" | A |
| "un mapa mental de estos conceptos" | A |
| "un script que ordene lo que seleccione" | B |
| "genera 50 tarjetas desde este CSV" | B |
| diagrama con muchas flechas conectadas | B si Obsidian está a mano; si no, A con bindings manuales |

## Calidad del dibujo (aplica a ambas vías)

- **Rejilla mental de 20 px.** Coordenadas múltiplos de 20; separación entre cajas ≥ 80 px.
- **Texto en caja**: nunca un `text` suelto encima de un `rectangle`. Usar contenedor +
  `containerId`/`boundElements` (vía A) o `ea.addText(x, y, txt, {box: true})` (vía B).
- **Ancho de caja** ≈ `8 × nº de caracteres` a `fontSize` 20, con mínimo 140 px.
- **Paleta nativa de Excalidraw** — no inventar colores:
  trazo `#1e1e1e` `#e03131` `#2f9e44` `#1971c2` `#f08c00`;
  fondo `transparent` `#ffc9c9` `#b2f2bb` `#a5d8ff` `#ffec99`.
- `roughness: 1` y `fillStyle: "hachure"` dan el aspecto dibujado a mano típico;
  `roughness: 0` + `fillStyle: "solid"` para diagramas técnicos limpios.
- Agrupar lo que es una unidad conceptual con un `groupIds` compartido.
