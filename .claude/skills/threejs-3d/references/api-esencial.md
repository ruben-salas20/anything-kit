# Three.js — el subconjunto que se usa el 90% del tiempo

Referencia de trabajo, no exhaustiva. Para cualquier clase existe la página oficial en
markdown: `https://threejs.org/docs/pages/{Clase}.html.md` — por ejemplo
`https://threejs.org/docs/pages/InstancedMesh.html.md`. Traerla con WebFetch antes de
usar algo que no esté aquí; es más fiable que recordar la firma.

La documentación oficial condensada está en `references/threejs-oficial.txt`
(descargada de `threejs.org/docs/llms-full.txt`), con la referencia completa de TSL.

---

## Geometrías

| Clase | Parámetros | Para qué |
|---|---|---|
| `BoxGeometry` | ancho, alto, fondo, segX, segY, segZ | cajas, bloques, celdas |
| `SphereGeometry` | radio, anchoSeg=32, altoSeg=16 | átomos, planetas, nodos |
| `CylinderGeometry` | radioSup, radioInf, alto, segRad | ejes, columnas, conos (radioSup 0) |
| `PlaneGeometry` | ancho, alto, segX, segY | suelos, cortes, pantallas |
| `TorusGeometry` | radio, tubo, segRad, segTub | órbitas, anillos, bucles |
| `TorusKnotGeometry` | radio, tubo, segTub, segRad, p, q | nudos, superficies complejas |
| `IcosahedronGeometry` | radio, detalle | esferas facetadas; detalle 0 = 20 caras |
| `TubeGeometry` | curva, segTub, radio, segRad | **trayectorias y flechas gruesas** |
| `LatheGeometry` | puntos, segmentos | sólidos de revolución |
| `ExtrudeGeometry` | formas, opciones | perfiles 2D extruidos |

`PlaneGeometry` nace en el plano XY, mirando a +Z. Para un suelo hay que tumbarla:
`suelo.rotation.x = -Math.PI / 2`.

Al reemplazar una geometría, liberar la anterior: `malla.geometry.dispose()`. En una
escena que regenera geometría con un slider, no hacerlo agota la memoria de la GPU.

**Geometría propia** — para curvas, campos y superficies matemáticas:

```js
const puntos = [];
for (let i = 0; i <= 200; i++) {
  const u = i / 200 * Math.PI * 2;
  puntos.push(new THREE.Vector3(Math.cos(u), Math.sin(u * 3) * 0.4, Math.sin(u)));
}
const curva = new THREE.CatmullRomCurve3(puntos, true);
const tubo = new THREE.Mesh(new THREE.TubeGeometry(curva, 400, 0.03, 12),
                            new THREE.MeshStandardMaterial({ color: 0x4c9aff }));
```

## Materiales

| Clase | Responde a la luz | Cuándo |
|---|---|---|
| `MeshBasicMaterial` | no | color plano: diagramas, códigos de color, siluetas |
| `MeshLambertMaterial` | sí, barato | mucha geometría, sombreado suave |
| `MeshStandardMaterial` | sí (PBR) | **el que se usa por defecto** |
| `MeshPhysicalMaterial` | sí (PBR+) | vidrio, barniz, transmisión |
| `MeshNormalMaterial` | no | depurar normales; colorea por orientación |
| `LineBasicMaterial` | no | líneas de 1 px |
| `PointsMaterial` | no | nubes de puntos |
| `SpriteMaterial` | no | marcadores que siempre miran a cámara |

Propiedades que más se tocan: `color`, `roughness` (0 espejo, 1 mate), `metalness`,
`emissive` (brilla sin luz: bueno para resaltar), `transparent` + `opacity`,
`side: THREE.DoubleSide` (para planos y cortes), `wireframe`, `flatShading`.

> **`linewidth` no funciona.** `LineBasicMaterial.linewidth` se ignora en casi todas
> las plataformas: toda línea sale de 1 px por mucho que se pida. Para una línea gruesa
> de verdad hay dos salidas: `TubeGeometry` sobre una curva (geometría real, recibe luz
> y sombra), o `Line2` + `LineMaterial` de `three/addons/lines/`, que sí acepta grosor
> pero necesita `material.resolution.set(w, h)` y actualizarlo al redimensionar.

> **Transparencia y orden.** Los objetos transparentes se dibujan después y se ordenan
> por distancia; dos superficies transparentes que se cruzan parpadean según el ángulo.
> Con `depthWrite: false` desaparece el artefacto, a costa de que no se oculten entre sí.
> Para cortes y volúmenes suele ser el compromiso correcto.
>
> Y hay un efecto peor: **un objeto transparente que escribe profundidad recorta todo lo
> que se dibuje después**. Un halo translúcido alrededor de una esfera abre un agujero
> con su forma en el suelo o en las líneas del fondo, y parece un fallo del render.
> Todo lo que sea halo, aura, niebla o rótulo volumétrico va con `depthWrite: false`.

## Luces

Desde r155 la iluminación es físicamente correcta y las intensidades cambiaron de escala.

```js
scene.add(new THREE.AmbientLight(0xffffff, 0.5));       // relleno plano
const sol = new THREE.DirectionalLight(0xffffff, 2.5);  // 1–3 es el rango normal
sol.position.set(5, 8, 4);
const foco = new THREE.PointLight(0xffffff, 50, 20);    // decae con el cuadrado:
                                                        // necesita decenas o cientos
scene.add(new THREE.HemisphereLight(0x88aaff, 0x443322, 1)); // cielo/suelo, muy natural
```

`AmbientLight` sola aplana el volumen y las figuras dejan de leerse. La receta que casi
siempre funciona: hemisférica floja + direccional fuerte en diagonal.

**Sombras** — hay que activarlas en tres sitios o no aparecen:

```js
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
luz.castShadow = true;
luz.shadow.mapSize.set(1024, 1024);
luz.shadow.camera.top = luz.shadow.camera.right = 10;    // el frustum por defecto es
luz.shadow.camera.bottom = luz.shadow.camera.left = -10; // pequeño: recorta la sombra
malla.castShadow = true;
suelo.receiveShadow = true;
```

## Cámaras

```js
new THREE.PerspectiveCamera(fov, aspecto, cerca, lejos)   // fov 45–55 es cómodo
new THREE.OrthographicCamera(izq, der, arriba, abajo, cerca, lejos)
```

La **ortográfica** es la elección correcta para diagramas técnicos, cortes y todo lo que
haya que medir: sin fuga de perspectiva, dos objetos del mismo tamaño se ven iguales
estén donde estén. La perspectiva da mejor sensación de espacio para escenas narrativas.

`cerca` y `lejos` acotados a lo que de verdad ocupa la escena: un rango de 0.1 a 10000
desperdicia precisión del buffer de profundidad y produce parpadeo entre superficies
cercanas (*z-fighting*).

## Ayudantes de depuración

`AxesHelper(5)`, `GridHelper(20, 20)`, `BoxHelper(objeto)`, `Box3Helper`,
`DirectionalLightHelper(luz)`, `CameraHelper(camara)`, `ArrowHelper(dir, origen, largo, color)`,
`PolarGridHelper`. `ArrowHelper` es la forma más rápida de dibujar un vector con punta.

## Jerarquía

Un hijo hereda posición, rotación y escala del padre. Es la herramienta principal para
articular mecanismos: un `Group` que gira arrastra consigo todo lo que contiene, y dentro
cada pieza gira además por su cuenta.

```js
const brazo = new THREE.Group();
brazo.add(antebrazo);          // antebrazo.rotation es relativa al brazo
escena.add(brazo);
objeto.getWorldPosition(v);    // coordenadas absolutas, ya compuestas
```

## Animación

```js
render.setAnimationLoop(() => { ... });   // no requestAnimationFrame: setAnimationLoop
                                          // es lo único que funciona igual en WebXR
```

Escribir el movimiento **en función del tiempo**, nunca acumulando:

```js
malla.rotation.y = t * 0.6;        // bien: reproducible, se puede saltar a cualquier t
malla.rotation.y += 0.01;          // mal: depende de los fotogramas, ni ?t= ni las
                                   // capturas dan dos veces el mismo resultado
```

Utilidades: `THREE.MathUtils.lerp(a, b, k)`, `.clamp`, `.degToRad`, `.smoothstep`.
Para interpolar posiciones, `objeto.position.lerpVectors(a, b, k)`.

## Interacción — señalar objetos con el ratón

```js
const rayo = new THREE.Raycaster(), raton = new THREE.Vector2();
addEventListener('pointermove', (e) => {
  raton.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  rayo.setFromCamera(raton, camara);
  const tocados = rayo.intersectObjects(escena.children, true);
  // tocados[0].object, .point, .distance, .face
});
```

Para líneas y puntos hay que ampliar la tolerancia o no se acierta nunca:
`rayo.params.Line.threshold = 0.1; rayo.params.Points.threshold = 0.2;`

## Muchas copias del mismo objeto

`InstancedMesh` dibuja miles de copias en una sola llamada. Es la diferencia entre
una escena fluida y una que se arrastra:

```js
const malla = new THREE.InstancedMesh(geometria, material, 5000);
const m = new THREE.Object3D();
for (let i = 0; i < 5000; i++) {
  m.position.set(...); m.updateMatrix();
  malla.setMatrixAt(i, m.matrix);
}
malla.instanceMatrix.needsUpdate = true;   // sin esto no se ve nada
```

## Texto

Tres vías, de menos a más coste:

1. **`CSS2DObject`** (usado en la plantilla) — HTML normal anclado a un objeto 3D.
   Siempre legible, se estiliza con CSS, no se deforma. Para etiquetas es lo correcto.
2. **`Sprite`** con una textura de canvas — vive dentro de la escena, se puede ocultar
   detrás de la geometría, escala con la distancia.
3. **`TextGeometry`** de `three/addons/geometries/TextGeometry.js` — letras con volumen
   real. Necesita cargar una fuente con `FontLoader` y pesa; solo si el texto es la figura.

## Color

Los colores dados como `0xff9f43` o `'#ff9f43'` se interpretan en sRGB y se convierten
solos. Las **texturas** de color, en cambio, hay que marcarlas a mano o salen lavadas:

```js
textura.colorSpace = THREE.SRGBColorSpace;   // solo en mapas de color, nunca en
                                             // mapas de normales, rugosidad o altura
```

## Cargar modelos

```js
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
new GLTFLoader().load(url, (gltf) => escena.add(gltf.scene), undefined, console.error);
```

glTF/GLB es el formato de la casa. Desde `file://` un modelo local **no** carga (el
navegador lo bloquea por CORS): o se sirve por HTTP, o se incrusta como data URI, o la
escena se construye con geometría propia — que para explicar suele ser mejor idea.

## Rendimiento

- Compartir geometrías y materiales entre objetos iguales; instanciar si son muchos.
- `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`: por encima de 2 no se aprecia
  y cuadruplica el coste.
- Bajar los segmentos de las esferas: `SphereGeometry(r, 32, 16)` sobra casi siempre.
- Las sombras son lo más caro: un solo emisor de sombras y un mapa de 1024 bastan.
- `render.info.render.calls` y `.triangles` dicen la verdad sobre el coste real.
