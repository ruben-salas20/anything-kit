/**
 * Valida una escena Three.js autocontenida antes de abrirla.
 * Atrapa lo que produce un lienzo en blanco sin decir por qué:
 * un import que el importmap no resuelve, o una API que ya no existe.
 *
 *   node validar.js escena.html
 */
const fs = require("fs");
const path = require("path");

const ruta = process.argv[2];
if (!ruta) { console.log("uso: node validar.js escena.html"); process.exit(2); }
const html = fs.readFileSync(ruta, "utf8");

const fallos = [], avisos = [];
const exigir = (cond, msg) => { if (!cond) fallos.push(msg); };
const sugerir = (cond, msg) => { if (!cond) avisos.push(msg); };

// ── nombre del archivo ────────────────────────────────────────────────────
// Se teclea en la consola para capturarlo y acaba escrito dentro del iframe de la
// nota. Con espacios hay que entrecomillarlo en todas partes y los enlaces Markdown
// se cortan en el primer espacio; con tildes viaja mal entre Windows, git y las URL.
const base = path.basename(ruta, ".html");
// NFD separa la tilde de su letra y el rango la borra, as\u00ed que "\u00f1" queda en "n"
// y "acci\u00f3n" en "accion" sin ninguna tabla de equivalencias.
const limpio = base.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
exigir(base === limpio,
  `el nombre "${path.basename(ruta)}" tiene espacios, mayúsculas o acentos: renómbralo a "${limpio}.html" ` +
  `(el título con tildes va en el <title> y en la nota, no en el nombre del archivo)`);

// ── estructura ────────────────────────────────────────────────────────────
exigir(/<!DOCTYPE html>/i.test(html), "falta el <!DOCTYPE html>");
exigir(/<meta\s+charset=["']?utf-8/i.test(html), "falta <meta charset='utf-8'> (los acentos saldrán rotos)");
exigir(/<script\s+type=["']module["']/i.test(html), "el guion debe ser type=\"module\": sin eso el importmap no sirve");
sugerir(/id=["']diag["']/.test(html), "sin <div id=\"diag\"> scripts/captura.ps1 no puede comprobar si la escena arrancó");

// ── importmap ─────────────────────────────────────────────────────────────
const mapa = html.match(/<script\s+type=["']importmap["']\s*>([\s\S]*?)<\/script>/i);
exigir(!!mapa, "falta el <script type=\"importmap\">");

let imports = {};
if (mapa) {
  try {
    imports = JSON.parse(mapa[1]).imports || {};
  } catch (e) {
    fallos.push("el importmap no es JSON válido: " + e.message);
  }
  const tres = imports["three"] || "";
  exigir(/three@\d+\.\d+\.\d+/.test(tres),
    `la entrada "three" debe fijar una versión exacta (three@0.185.1), no "${tres}"`);
  sugerir(!/@latest|@\^|@~/.test(JSON.stringify(imports)),
    "el importmap usa un rango de versión: una actualización del CDN puede romper la escena sin avisar");
}

// ── todo import "pelado" tiene que estar en el mapa ────────────────────────
// Es el fallo número uno y no deja rastro en pantalla: el módulo no resuelve,
// el guion entero no se ejecuta y queda un lienzo vacío sin ningún error visible.
const guiones = [...html.matchAll(/<script\s+type=["']module["'][^>]*>([\s\S]*?)<\/script>/gi)]
  .map((m) => m[1]).join("\n");
const especificadores = new Set([
  ...[...guiones.matchAll(/\bimport\s+[\s\S]*?\bfrom\s*["']([^"']+)["']/g)].map((m) => m[1]),
  ...[...guiones.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)].map((m) => m[1]),
]);

const claves = Object.keys(imports);
for (const esp of especificadores) {
  if (/^(\.|\/|https?:|data:)/.test(esp)) {
    if (/^\./.test(esp)) avisos.push(`import relativo "${esp}": el archivo deja de ser autocontenido`);
    continue;
  }
  const resuelve = claves.some((k) => k === esp || (k.endsWith("/") && esp.startsWith(k)));
  exigir(resuelve, `el importmap no resuelve "${esp}" (declara esa clave o su prefijo)`);
}

// ── API retirada ──────────────────────────────────────────────────────────
// Three.js borra de verdad lo que deprecia. Copiar un ejemplo de hace tres años
// y que reviente en la primera línea es el segundo tropiezo más común.
const RETIRADO = [
  [/\bnew\s+THREE\.Geometry\b/, "THREE.Geometry se eliminó: usa BufferGeometry"],
  [/\bTHREE\.Face3\b/, "THREE.Face3 se eliminó junto con Geometry"],
  [/\b(Plane|Box|Sphere|Cylinder|Circle|Cone|Torus|Ring|Icosahedron|Dodecahedron|Octahedron|Tetrahedron|Lathe|Tube|Extrude|Shape|Text|Polyhedron|TorusKnot)BufferGeometry\b/,
   "las clases *BufferGeometry se eliminaron: hoy se llaman sin el 'Buffer' (PlaneGeometry, BoxGeometry…)"],
  [/\.outputEncoding\b/, ".outputEncoding se eliminó: usa renderer.outputColorSpace = THREE.SRGBColorSpace"],
  [/\bTHREE\.(sRGBEncoding|LinearEncoding|GammaEncoding)\b/, "las constantes *Encoding se eliminaron: usa THREE.SRGBColorSpace / THREE.LinearSRGBColorSpace"],
  [/\.encoding\s*=/, "texture.encoding se eliminó: usa texture.colorSpace"],
  [/\.physicallyCorrectLights\b/, "physicallyCorrectLights se eliminó: hoy es el comportamiento por defecto"],
  [/\.useLegacyLights\b/, "useLegacyLights se eliminó (r165)"],
  [/\.gamma(Factor|Input|Output)\b/, "las propiedades gamma* se eliminaron"],
  [/\bWebGLMultisampleRenderTarget\b/, "WebGLMultisampleRenderTarget se eliminó: usa WebGLRenderTarget con samples"],
  [/\bTHREE\.CanvasRenderer\b/, "CanvasRenderer se eliminó hace muchas versiones"],
  [/\.applyMatrix\s*\(/, ".applyMatrix() se eliminó: usa .applyMatrix4()"],
  [/three\/examples\/js\//, "three/examples/js/ (guiones globales) ya no existe: usa three/addons/ como módulo"],
  [/cdnjs\.cloudflare\.com\/ajax\/libs\/three\.js/, "ese CDN sirve versiones antiguas: usa el importmap con jsdelivr"],
  [/<script[^>]+src=[^>]*three(\.min)?\.js/i, "cargar three con <script src> es el patrón antiguo: usa el importmap"],
];
for (const [re, msg] of RETIRADO) if (re.test(html)) fallos.push(msg);

// ── el panel es solo mandos ───────────────────────────────────────────────
// La escena enseña la figura y deja moverla; la explicación va en la nota. Un panel
// con párrafos deja la nota sin razón de ser y encima se come media pantalla.
const panel = html.match(/<aside[^>]*id=["']panel["'][^>]*>([\s\S]*?)<\/aside>/i);
if (panel) {
  const prosa = panel[1].match(/<(p|h1|ul|ol|blockquote)\b/i);
  exigir(!prosa,
    `el panel contiene <${prosa ? prosa[1] : ""}>: la explicación va en la nota de Obsidian, ` +
    `no en la escena. En el panel solo caben deslizadores, casillas, pausa y vistas`);
  const texto = panel[1].replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  sugerir(texto.length < 200,
    `el panel lleva ${texto.length} caracteres de texto: son rótulos de mando o es explicación ` +
    `que debería estar en la nota`);
}

// ── hábitos que arruinan la escena sin romperla ───────────────────────────
sugerir(/setAnimationLoop\s*\(/.test(html),
  "usa renderer.setAnimationLoop() y no requestAnimationFrame(): es lo único que funciona igual en WebXR");
sugerir(/addEventListener\(\s*["']resize["']/.test(html),
  "no hay manejo de 'resize': al cambiar el tamaño de la ventana la escena saldrá estirada");
sugerir(!/\.(rotation|position)\.[xyz]\s*\+=/.test(guiones),
  "hay animación acumulativa (rotation.y += …): depende de los fotogramas, así que ni ?t= ni las capturas son reproducibles. Escríbela en función de t.");
sugerir(/enableDamping/.test(html), "OrbitControls sin enableDamping se siente brusco al arrastrar");
sugerir(!/shadowMap\.enabled\s*=\s*true/.test(html) || /castShadow/.test(html),
  "el mapa de sombras está activado pero ningún objeto tiene castShadow: es coste de GPU a cambio de nada");

// ── informe ───────────────────────────────────────────────────────────────
const ver = (imports["three"] || "").match(/three@([\d.]+)/);
console.log(`escena: ${ruta}`);
console.log(`three ${ver ? ver[1] : "?"} · imports: ${[...especificadores].length} · ${Math.round(html.length / 1024)} KB`);
if (avisos.length) console.log("\nAVISOS (" + avisos.length + "):\n- " + avisos.join("\n- "));
if (fallos.length) { console.log("\nFALLOS (" + fallos.length + "):\n- " + fallos.join("\n- ")); process.exit(1); }
console.log("\nTODO OK");
