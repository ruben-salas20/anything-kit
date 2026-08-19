# Patrones para explicar en 3D

Una escena 3D no enseña por ser tridimensional. Enseña cuando la tercera dimensión
*es* la información y cuando el espectador puede hacer algo con ella.

## Antes de nada: ¿hace falta 3D?

**No lo uses** cuando lo que se explica es una jerarquía, un proceso, una relación
causal, una comparación de cantidades o una secuencia temporal. Todo eso se lee mejor
en un diagrama plano — para eso está la skill `excalidraw-obsidian`. Un organigrama
flotando en el espacio es peor organigrama, no mejor.

**Úsalo** cuando la respuesta a "¿por qué esto es así?" está en la forma, en el volumen,
en cómo encajan dos piezas, en una trayectoria que se cruza consigo misma o en un campo
que llena el espacio. Señales de que toca 3D:

- La explicación exige girar algo mentalmente (estructuras cristalinas, orbitales, plegamientos).
- Hay oclusión: piezas que tapan a otras, y ese tapar es parte del asunto.
- Un mecanismo con partes que se mueven unas respecto a otras.
- Un fenómeno con tres variables independientes (una superficie sobre dos ejes).
- Algo cuya escala real no se cree hasta verla.

Duda razonable: si el dibujo plano equivalente ya lo explica, hazlo plano.

---

## Patrones

### 1. Corte — enseñar el interior

Un plano de recorte revela lo de dentro sin desmontar nada. Lo mejor de todo: se puede
mover con un slider y ver cómo cambia la sección.

```js
render.localClippingEnabled = true;
const plano = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
material.clippingPlanes = [plano];
material.side = THREE.DoubleSide;   // si no, el corte se ve hueco
deslizador('Altura del corte', { min: -2, max: 2, valor: 0 }, (v) => { plano.constant = v; });
```

El interior cortado se ve vacío porque las superficies no tienen espesor. Si molesta,
poner detrás una copia del objeto con `side: THREE.BackSide` y color apagado.

### 2. Explosionado — enseñar cómo se monta

Separar las piezas a lo largo de su eje de ensamblaje, con un slider que va de montado
a desmontado. Es el patrón más rentable para cualquier cosa que tenga partes.

```js
piezas.forEach((p) => { p.userData.base = p.position.clone(); });
deslizador('Separar piezas', { min: 0, max: 1, valor: 0 }, (k) => {
  piezas.forEach((p) => p.position.copy(p.userData.base).addScaledVector(p.userData.dir, k * 3));
});
```

### 3. Vectores y campos

`ArrowHelper` para un vector suelto; `InstancedMesh` de conos para un campo entero.
Codificar la magnitud en la longitud **y** en el color: solo con la longitud, las
flechas que apuntan hacia la cámara se ven cortas por escorzo y engañan.

### 4. Trayectoria con rastro

Una partícula que se mueve enseña poco; el camino que ha dejado lo enseña todo. Guardar
las posiciones y dibujarlas como tubo o como línea:

```js
const rastro = new THREE.CatmullRomCurve3(historial);
malla.geometry.dispose();
malla.geometry = new THREE.TubeGeometry(rastro, historial.length * 2, 0.02, 8);
```

Si el rastro es fijo (una órbita, una función), calcularlo entero de golpe y animar solo
un marcador que lo recorre: mucho más barato y se ve el destino desde el principio.

### 5. Comparación lado a lado

Dos copias de lo mismo con un parámetro distinto, animadas por el **mismo** reloj. Es la
manera más honesta de enseñar el efecto de una variable: la diferencia salta a la vista
porque todo lo demás es idéntico. Etiquetar cada lado con su valor.

### 6. Capas conmutables

Cada sistema en su `Group`, una casilla por grupo. Deja explorar por capas en lugar de
tragarse todo a la vez, y convierte una escena recargada en varias escenas legibles.

### 7. Paso a paso

Etapas discretas con botones «Anterior / Siguiente». Interpolar la cámara y las piezas
entre estados en vez de saltar: el movimiento continuo es lo que permite seguir qué se
transformó en qué.

```js
const ETAPAS = [
  { titulo: 'En reposo',  camara: [6, 4, 7], aplicar: () => {…} },
  { titulo: 'Bajo carga', camara: [3, 2, 9], aplicar: () => {…} },
];
```

En el panel va el nombre de la etapa y nada más: es un indicador de estado, no una
explicación. Lo que ocurre en cada etapa se cuenta en la nota, con un apartado por etapa
y el mismo título, para poder ir leyendo y pulsando a la vez.

### 8. Escala

Una escala se entiende comparada, no en cifras. Poner al lado algo conocido —una figura
humana de 1,7 m, un coche, un edificio— hace más que cualquier número en el panel. Si el
rango es enorme, escala logarítmica y **decirlo en el panel**, porque deforma la lectura.

### 9. Marcar lo que importa

Para dirigir la mirada, por orden de sutileza: `emissive` en la pieza señalada, aristas
con `EdgesGeometry`, una etiqueta con línea de guía, atenuar todo lo demás
(`opacity: 0.25`). Atenuar el resto funciona mejor que iluminar el objetivo.

### 10. Sección que barre

Un plano semitransparente que recorre el objeto mientras a un lado se dibuja la sección
que le corresponde. Para geometrías complicadas es lo que convierte «no entiendo esa
forma» en «ah, es eso».

---

## Reglas de legibilidad

**La primera vista tiene que explicarse sola.** Mucha gente no va a girar nada. El
encuadre inicial debe contener ya la idea principal; lo demás es propina. Elegir la vista
inicial a conciencia y dejar botones para volver a ella.

**El color significa algo o no está.** Como mucho cinco o seis colores, cada uno con su
entrada en la leyenda de la nota. Colores decorativos sin significado enseñan al
espectador a ignorar el color, y entonces el que sí significa algo se pierde.

**Rotación automática, con moderación.** Un giro lento ayuda a leer el volumen; uno
rápido marea e impide fijar la vista. Si la escena gira sola, que haya un botón de pausa
—y que la pausa sea de verdad, congelando el tiempo, no solo la cámara.

**Etiquetas siempre.** Una figura sin nombres es decoración. `CSS2DObject` mantiene el
texto legible a cualquier distancia y no se deforma con la perspectiva.

**Un objeto, un mensaje.** Ante la tentación de meterlo todo en una escena, hacer dos.
Dos escenas claras enseñan más que una completa.

**El panel es solo mandos; la explicación va en la nota.** Deslizadores, casillas, pausa
y vistas — ni título, ni párrafos, ni leyenda. Lo que dice qué se está mirando y por qué
es el texto de la nota de Obsidian, donde se puede leer entero, buscar y enlazar. Dentro
del panel competiría con la escena y no pasaría de tres frases.

**Entonces la escena tiene que nombrar sus piezas.** Si el texto se ha ido a la nota, lo
único que ancla lo que se ve a lo que se lee son las etiquetas 3D: cada pieza con el
mismo nombre que usa la nota, y los colores que la nota describe en su leyenda. Un color
que la nota nombra y la escena no señala obliga a adivinar.

## Fallos que solo se ven mirando el render

Estos no los detecta ningún validador; hay que capturar y mirar (`scripts/captura.ps1`):

- El objeto sale del encuadre, o queda diminuto en el centro de un vacío enorme.
- El panel tapa justo la pieza importante — ocupa la esquina superior izquierda: capturar
  con `-SinPanel` para comprobar qué hay debajo.
- La escena no dice cómo se llama nada: sin etiquetas 3D, la leyenda de la nota habla de
  piezas que el lector no sabe identificar.
- Etiquetas superpuestas entre sí o contra el borde de la pantalla.
- Contraste insuficiente: una pieza oscura sobre fondo oscuro desaparece.
- Todo plano por exceso de luz ambiental: el volumen se pierde y parece un dibujo 2D.
- Sombras recortadas en seco por el frustum del emisor de sombras.
- Superficies que parpadean donde se tocan (*z-fighting*): separarlas un poco o acotar
  `cerca`/`lejos` de la cámara.
