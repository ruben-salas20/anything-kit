---
name: threejs-3d
description: Crear escenas 3D interactivas con Three.js para entender algo — mecanismos, estructuras, geometría, física, órbitas, moléculas, campos, superficies matemáticas, animadas o estáticas. Usar cuando el usuario quiera ver una figura o un fenómeno en tres dimensiones para comprenderlo mejor, pida una visualización, simulación o maqueta 3D, o quiera incrustar una escena interactiva en una nota de Obsidian.
---

# Escenas 3D con Three.js

Produce **dos piezas que se reparten el trabajo**: un archivo `.html` autocontenido que
se abre con doble clic en el navegador, y la nota de Obsidian que lo incrusta y lo
explica (`scripts/nota-obsidian.js`). Sin servidor, sin `npm install`, sin build:
Three.js entra por un importmap desde jsdelivr y el resto va dentro del archivo.

## El reparto: la escena muestra, la nota explica

**En el `.html` va la figura y los mandos para moverla. Nada más.** Ni título, ni
párrafos, ni leyenda de colores: el panel lateral lleva deslizadores, casillas, pausa y
vistas, y se acabó. La única excepción son las etiquetas 3D ancladas a las piezas, que
las **nombran** en dos o tres palabras —«aurícula derecha», «axón»— sin contar nada.

**La explicación entera vive en la nota**: qué se está viendo, la leyenda de colores, el
porqué del fenómeno y qué cambia cada control. Si la escena se explicara sola, la nota
sobraría; y una nota que solo envuelve un iframe no es una nota. Además, dentro del panel
el texto compite con la escena, no se puede buscar, no se enlaza y no aguanta más de tres
frases. `validar.js` rechaza un panel con `<p>` o `<h1>` justamente por esto.

**El markdown de la nota se escribe corrido: un párrafo por línea**, sin cortar a 90
columnas. Obsidian reajusta el texto al ancho de la ventana y los saltos manuales se ven
como saltos de verdad en el editor, dejando el texto picado. Las tablas sí van alineadas.

**El iframe es de 700×700 fijos**, no al 100% del ancho. Es el tamaño con el que se leyó
bien en el vault, y la escena cuenta con él: a ese tamaño el panel de controles arranca
plegado en un botón para no comerse la figura.

## Nombres de archivo

**Minúsculas ASCII y guiones: `como-bombea-el-corazon.html`.** Sin espacios, sin tildes,
sin ñ, sin mayúsculas. Ese nombre se teclea en la consola para capturarlo, se escribe
entero dentro del iframe de la nota y se enlaza desde otras notas: con un espacio hay que
entrecomillarlo en todas partes y los enlaces Markdown se cortan en el primer espacio.
El título bonito no se pierde — va en el `<title>`, en el encabezado de la nota y como
`aliases:` del frontmatter, así que `[[Cómo bombea el corazón]]` sigue funcionando.
La nota toma su nombre del mismo modo, del título: `como-bombea-el-corazon.md`.
`validar.js` lo comprueba y `nota-obsidian.js` lo genera solo.

## Antes de empezar: ¿toca 3D?

Si lo que hay que explicar es una jerarquía, un proceso, una comparación de cantidades o
una secuencia, un diagrama plano lo hace mejor — usar `excalidraw-obsidian`. El 3D gana
cuando la tercera dimensión **es** la información: formas que hay que girar mentalmente,
piezas que se ocultan entre sí, mecanismos en movimiento, campos que llenan el espacio,
superficies sobre dos variables. `references/patrones-didacticos.md` desarrolla el
criterio y trae doce patrones con código.

## Flujo

1. **Partir de `assets/plantilla.html`.** Copiarla **ya con el nombre definitivo en
   minúsculas y guiones** y sustituir la sección marcada `CONTENIDO`. El andamiaje de
   arriba —importmap, cámara, luces, órbita, panel, etiquetas 3D, pausa, vistas fijas,
   captura de errores— ya está resuelto y probado.
2. **Validar**: `node scripts/validar.js escena.html`. Comprueba lo que produce un
   lienzo en blanco sin decir por qué: un import que el importmap no resuelve y APIs
   que Three.js ya eliminó.
3. **Capturar y MIRAR**:
   `powershell scripts/captura.ps1 -In escena.html -Out captura.png -T 2.5`
   Renderiza con Edge headless (WebGL2 por software, sin GPU) y devuelve el diagnóstico
   que la escena deja en `#diag`. **Leer el PNG con Read, siempre.** Los defectos que
   importan —el objeto fuera de encuadre, etiquetas superpuestas, una pieza oscura
   invisible sobre fondo oscuro, la escena aplastada por exceso de luz ambiental— no los
   ve ningún validador.
4. Para una animación, capturar **varios instantes** (`-T 0`, `-T 2`, `-T 4`) y
   comprobar que el movimiento va a alguna parte. Un solo fotograma no dice nada del
   movimiento.
5. **Escribir la explicación** en un markdown aparte y montarla en la nota:
   `node scripts/nota-obsidian.js escena.html "Título legible" --cuerpo explicacion.md`.
   Se escribe **después** de mirar las capturas, no antes: lo que hay que explicar es lo
   que se ve, con los nombres que llevan las etiquetas y los colores que salieron.
6. Solo entonces entregar, y decir cómo se maneja.

## Reglas de la plantilla

> **La animación se escribe en función de `t`, nunca acumulando.**
> `malla.rotation.y = t * 0.6` — bien. `malla.rotation.y += 0.01` — mal: depende de los
> fotogramas, así que `?t=` no reproduce nada y dos capturas de la misma escena salen
> distintas. Todo el movimiento va dentro de `actualizar(t)`, que debe ser una función
> pura del tiempo. Es lo que hace la escena verificable.

> **El cierre del modo captura es delicado: no tocarlo sin motivo.** Mientras quede un
> `requestAnimationFrame` vivo, el navegador headless no da por terminada la página y la
> captura se cuelga para siempre. Pero cortar el bucle sin más produce **un PNG negro con
> las etiquetas HTML flotando encima**: WebGL vacía su lienzo al componerlo, y sin más
> fotogramas el compositor fotografía la nada. La plantilla lo cierra pidiendo
> `preserveDrawingBuffer` en modo captura y congelando el resultado en un `<img>` del DOM
> antes de parar. Ese fallo es intermitente —a veces sale bien—, así que si aparece una
> vez, está ahí siempre.

Parámetros de URL que entiende la plantilla: `?t=` congela el tiempo, `?captura=1` para
el bucle, `?vista=iso|frente|lado|arriba` fija el encuadre, `?panel=0` oculta el panel.

Helpers disponibles: `etiqueta(objeto, texto, {color, alto})` ancla una etiqueta HTML a
un objeto 3D; `deslizador(nombre, {min,max,paso,valor}, fn)` y `casilla(nombre, valor, fn)`
añaden controles al panel; `mirarDesde('iso')` salta a una vista de `VISTAS`;
`encuadrarJuntoAlPanel()` descentra la proyección con `setViewOffset` para que el panel
no se coma media escena — sin eso, lo interesante acaba debajo del panel la mitad de las
veces, y mover el objetivo de la cámara en su lugar deja el ratón orbitando en falso.

**El panel se pliega en un botón** y arranca plegado cuando se lleva más del 30% del
ancho, que es lo que pasa dentro del iframe de 700 px. Por eso `mirarDesde` corrige la
distancia según la relación de aspecto: el fov de una cámara en perspectiva es vertical,
así que en una ventana cuadrada no se pierde alto sino **ancho**, y un encuadre elegido
en pantalla apaisada deja la figura fuera por los lados. Las etiquetas encogen por CSS
por debajo de 820 px, o a ese tamaño se tapan entre sí.

**Registrar los controles después de crear lo que manejan.** `deslizador` y `casilla`
invocan su callback al registrarse; si el objeto se declara con `const` más abajo, salta
un `ReferenceError` por la zona muerta temporal y la escena entera no arranca.

## Trampas ya pagadas, no volver a pisarlas

- **Una captura que «sale bien» puede ser la página de error del navegador.** El script
  informa del tamaño del PNG aunque lo que haya dentro sea `ERR_FILE_NOT_FOUND`. Por eso
  la comprobación real es el `diag:` que devuelve, y por eso hay que abrir la imagen.
- **En PowerShell, `"$ruta?"` dentro de una cadena se lee como la variable `ruta?`**, que
  no existe, y deja la ruta vacía. Concatenar (`"file:///" + $ruta + "?"`) o usar `${ruta}`.
- **`WaitForExit(ms)` no espera a los procesos hijos.** El navegador muere pero sus
  renderers siguen escribiendo en el archivo redirigido: leerlo enseguida da un archivo a
  medias o bloqueado. `captura.ps1` reintenta hasta poder abrirlo en exclusiva.
- **Cada invocación del navegador con su propio `--user-data-dir`.** Compartido, la
  segunda choca con el bloqueo que la primera no ha soltado y devuelve una página vacía.
- **`--window-size` no es el viewport.** Con `1400,900` la página ve `1374×760`: el
  navegador descuenta su propio marco. Cualquier umbral que dependa de `innerWidth` o
  `innerHeight` hay que medirlo, no suponerlo — una página mínima que escriba
  `innerWidth + 'x' + innerHeight` en `#diag` lo resuelve en una captura.
- **En PowerShell 5.1, redirigir el stderr de un `.exe`** convierte cada línea de aviso
  en un error de PowerShell y aborta el script. Por eso se lanza con `Start-Process`.
- **Desde `file://` no se pueden cargar modelos ni texturas locales** (el navegador lo
  bloquea por CORS), aunque el CDN sí funciona porque envía cabeceras abiertas. Para
  explicar, construir la geometría en código sale mejor que cargar un `.glb`.
- **`LineBasicMaterial.linewidth` se ignora**: toda línea sale de 1 px. Para grosor real,
  `TubeGeometry` sobre una curva o `Line2` de `three/addons/lines/`.

## Obsidian

Obsidian no ejecuta `<script>` dentro de una nota, así que la escena solo puede vivir en
un `<iframe>`. Cómo resuelve ese iframe la ruta a un archivo del vault depende de la
versión, y no se deduce: se prueba.

```
node scripts/nota-obsidian.js escena.html --probar
```

genera una nota con las tres variantes rotuladas (relativa, `app://local/…`, `file:///…`)
para abrirla en modo Lectura y ver cuál se muestra.

**Resultado en esta instalación (Obsidian sobre Windows 11, comprobado):** funciona
**`file:///` con ruta absoluta**. La ruta relativa y `app://local/` no muestran nada. Ese
es ya el modo por defecto, así que basta con:

```
node scripts/nota-obsidian.js escena.html "Título legible" --cuerpo explicacion.md
```

`--cuerpo` inserta el markdown de la explicación bajo el iframe. **Sin él la nota sale con
las secciones marcadas** —qué se está viendo, cómo leerlo, cómo funciona, qué hacen los
controles— y el script lo dice por consola: una nota con los huecos sin rellenar no está
entregada. El archivo se llama con el slug del título y el título con tildes queda como
`aliases:`, de modo que `[[Cómo bombea el corazón]]` sigue resolviendo.

La contrapartida de la ruta absoluta: va escrita entera dentro de la nota, así que
**mover el archivo o el vault deja el iframe en blanco** y hay que regenerarla. La nota
incluye siempre un enlace para abrir la escena en el navegador, que va más fluido y
sobrevive a las mudanzas. Si la escena es el contenido principal, mejor el enlace que
el iframe: dentro de la nota compite con el scroll y se maneja peor.

## Referencias

- `references/api-esencial.md` — geometrías, materiales, luces, cámaras, jerarquía,
  raycasting, instancias, texto y rendimiento, con las trampas de cada uno.
- `references/patrones-didacticos.md` — cuándo el 3D explica, doce patrones (corte,
  explosionado, campos, rastros, paso a paso…) y las reglas de legibilidad.
- `references/threejs-oficial.txt` — la documentación oficial condensada
  (`threejs.org/docs/llms-full.txt`), con la referencia completa de TSL.
- Para cualquier clase concreta, la página oficial en markdown:
  `https://threejs.org/docs/pages/{Clase}.html.md` — traerla con WebFetch antes de usar
  algo que no esté en las referencias.

## WebGL o WebGPU

Por defecto **WebGLRenderer**: máxima compatibilidad y es lo que renderiza el navegador
headless para las capturas. Pasar a `WebGPURenderer` solo si hacen falta shaders propios
con TSL o cómputo en GPU — y entonces avisar de que la captura headless puede no
funcionar y hay que mirarlo en el navegador de verdad. La referencia de TSL está en
`references/threejs-oficial.txt`.

Requisitos: Node para generar y validar, Edge o Chrome para las capturas, conexión a
internet la primera vez que se abre cada escena (el CDN se cachea después).
