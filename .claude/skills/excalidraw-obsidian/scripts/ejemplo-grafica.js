/**
 * Genera un .excalidraw.md explicando cómo leer un electrocardiograma.
 * Helpers heredados de la skill excalidraw-obsidian (ids opacos, sin textos sueltos multilínea).
 */
const fs = require("fs");

let SEED = 21;
const rnd = (max) => { SEED = (SEED * 9301 + 49297) % 233280; return Math.floor((SEED / 233280) * max); };

const ALPHA = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const idMap = new Map(), idsUsados = new Set();
function ID(name) {
  if (!idMap.has(name)) {
    let s;
    do { s = ""; for (let i = 0; i < 8; i++) s += ALPHA[rnd(ALPHA.length)]; } while (idsUsados.has(s));
    idsUsados.add(s); idMap.set(name, s);
  }
  return idMap.get(name);
}

const els = [], texts = [];

const TINTA = "#1e1e1e", GRIS = "#5c5c5c";
const AZUL = "#1971c2", AZUL_BG = "#a5d8ff";
const VERDE = "#2f9e44", VERDE_BG = "#b2f2bb";
const ROJO = "#e03131", ROJO_BG = "#ffc9c9";
const NARANJA = "#f08c00", AMARILLO_BG = "#ffec99";

const charW = (f) => f * 0.58;
const lineH = (f) => Math.round(f * 1.25);

function base(id, type, x, y, w, h, o = {}) {
  return {
    id, type, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100,
    width: Math.round(w * 100) / 100, height: Math.round(h * 100) / 100, angle: 0,
    strokeColor: o.stroke ?? TINTA, backgroundColor: o.bg ?? "transparent",
    fillStyle: o.fillStyle ?? "solid", strokeWidth: o.strokeWidth ?? 2,
    strokeStyle: o.strokeStyle ?? "solid", roughness: o.roughness ?? 1,
    opacity: o.opacity ?? 100,
    roundness: o.roundness !== undefined ? o.roundness : { type: 3 },
    seed: 10000 + rnd(90000), version: 1, versionNonce: 100000 + rnd(900000000),
    updated: 1735689600000, isDeleted: false, groupIds: o.groupIds ?? [],
    boundElements: [], link: null, locked: false, frameId: null,
  };
}

function wrap(text, maxW, f) {
  const maxChars = Math.max(4, Math.floor(maxW / charW(f)));
  const out = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const word of para.split(" ")) {
      if (line && (line + " " + word).length > maxChars) { out.push(line); line = word; }
      else line = line ? line + " " + word : word;
    }
    out.push(line);
  }
  return out;
}

function label(name, x, y, text, o = {}) {
  if (text.includes("\n")) throw new Error(`label "${name}": los textos sueltos NO pueden ser multilínea`);
  const id = ID(name), f = o.fontSize ?? 20;
  const w = text.length * charW(f) * 1.08, h = lineH(f);
  const el = base(id, "text", x, y, w, h, { ...o, roundness: null });
  Object.assign(el, {
    text, originalText: text, rawText: text,
    fontSize: f, fontFamily: o.fontFamily ?? 1,
    textAlign: o.textAlign ?? "left", verticalAlign: "top",
    containerId: null, autoResize: true, lineHeight: 1.25,
  });
  els.push(el); texts.push({ id, raw: text });
  return el;
}

function boxWithText(name, x, y, w, h, text, o = {}) {
  const id = ID(name), f = o.fontSize ?? 20;
  const box = base(id, o.shape ?? "rectangle", x, y, w, h, o);
  const tid = ID(name + "-t");
  const lines = wrap(text, w - 16, f);
  const th = lines.length * lineH(f);
  const t = base(tid, "text", x + 8, y + Math.round((h - th) / 2), w - 16, th,
    { stroke: o.textColor ?? TINTA, roundness: null, roughness: o.roughness ?? 1 });
  Object.assign(t, {
    text: lines.join("\n"), originalText: text, rawText: text,
    fontSize: f, fontFamily: o.fontFamily ?? 1,
    textAlign: "center", verticalAlign: "middle",
    containerId: id, autoResize: false, lineHeight: 1.25,
  });
  box.boundElements.push({ id: tid, type: "text" });
  els.push(box, t); texts.push({ id: tid, raw: text });
  return box;
}

function shape(name, type, x, y, w, h, o = {}) {
  const el = base(ID(name), type, x, y, w, h, {
    ...o, roundness: o.roundness !== undefined ? o.roundness : (type === "rectangle" ? { type: 3 } : null),
  });
  els.push(el); return el;
}

function poly(name, pts, o = {}) {
  const [x0, y0] = pts[0];
  const rel = pts.map((p) => [Math.round((p[0] - x0) * 100) / 100, Math.round((p[1] - y0) * 100) / 100]);
  const rx = rel.map((p) => p[0]), ry = rel.map((p) => p[1]);
  const el = base(ID(name), "line", x0, y0,
    Math.max(...rx) - Math.min(...rx), Math.max(...ry) - Math.min(...ry),
    { ...o, roundness: o.roundness !== undefined ? o.roundness : { type: 2 } });
  Object.assign(el, { points: rel, startArrowhead: null, endArrowhead: null, startBinding: null, endBinding: null });
  els.push(el); return el;
}

function arrow(name, x1, y1, x2, y2, o = {}) {
  const id = ID(name);
  const from = o.from ? ID(o.from) : null, to = o.to ? ID(o.to) : null;
  const el = base(id, "arrow", x1, y1, Math.abs(x2 - x1), Math.abs(y2 - y1),
    { ...o, roundness: o.roundness !== undefined ? o.roundness : { type: 2 } });
  Object.assign(el, {
    points: [[0, 0], [x2 - x1, y2 - y1]],
    startArrowhead: o.startArrowhead ?? null,
    endArrowhead: o.endArrowhead === undefined ? "arrow" : o.endArrowhead,
    elbowed: false,
    startBinding: from ? { elementId: from, fixedPoint: o.fromPt ?? [0.5001, 1], mode: "orbit" } : null,
    endBinding: to ? { elementId: to, fixedPoint: o.toPt ?? [0.5001, 0], mode: "orbit" } : null,
  });
  els.push(el);
  if (from) els.find((e) => e.id === from)?.boundElements.push({ id, type: "arrow" });
  if (to) els.find((e) => e.id === to)?.boundElements.push({ id, type: "arrow" });
  return el;
}

/** Cota con topes en los extremos, para marcar un intervalo. */
function cota(name, x1, x2, y, texto, o = {}) {
  const c = o.stroke ?? AZUL;
  poly(name + "-l", [[x1, y], [x2, y]], { stroke: c, strokeWidth: 2, roughness: 0 });
  poly(name + "-t1", [[x1, y - 9], [x1, y + 9]], { stroke: c, strokeWidth: 2, roughness: 0 });
  poly(name + "-t2", [[x2, y - 9], [x2, y + 9]], { stroke: c, strokeWidth: 2, roughness: 0 });
  if (texto) label(name + "-lbl", x2 + 14, y - 12, texto, { fontSize: o.fontSize ?? 17, stroke: c });
}

// ======================= PAPEL MILIMETRADO =======================
/** Cuadrícula de ECG: finas cada 20 px (1 mm), gruesas cada 100 px (5 mm). */
function papel(name, x, y, w, h) {
  for (let i = 0; i * 20 <= w; i++)
    poly(`${name}-fv${i}`, [[x + i * 20, y], [x + i * 20, y + h]],
      { stroke: ROJO_BG, strokeWidth: 1, roughness: 0, opacity: 70 });
  for (let j = 0; j * 20 <= h; j++)
    poly(`${name}-fh${j}`, [[x, y + j * 20], [x + w, y + j * 20]],
      { stroke: ROJO_BG, strokeWidth: 1, roughness: 0, opacity: 70 });
  for (let i = 0; i * 100 <= w; i++)
    poly(`${name}-gv${i}`, [[x + i * 100, y], [x + i * 100, y + h]],
      { stroke: ROJO, strokeWidth: 1, roughness: 0, opacity: 35 });
  for (let j = 0; j * 100 <= h; j++)
    poly(`${name}-gh${j}`, [[x, y + j * 100], [x + w, y + j * 100]],
      { stroke: ROJO, strokeWidth: 1, roughness: 0, opacity: 35 });
}

/** Forma de onda PQRST como suma de gaussianas. t normalizado dentro del latido. */
const gauss = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2));
function pqrst(t) {
  return 0.15 * gauss(t, 0.16, 0.030)   // P  despolarización auricular
       - 0.08 * gauss(t, 0.295, 0.009)  // Q
       + 1.00 * gauss(t, 0.325, 0.012)  // R  despolarización ventricular
       - 0.25 * gauss(t, 0.365, 0.013)  // S
       + 0.30 * gauss(t, 0.580, 0.050); // T  repolarización ventricular
}
/** Traza la curva. period = ancho de un latido en px; amp = altura de R en px. */
function trazado(name, x0, xEnd, baseY, period, amp, paso = 3, o = {}) {
  const pts = [];
  for (let x = x0; x <= xEnd; x += paso) {
    const t = ((x - x0) % period) / period;
    pts.push([x, baseY - amp * pqrst(t)]);
  }
  return poly(name, pts, { stroke: TINTA, strokeWidth: 2, roughness: 0, ...o });
}

// ============================ TÍTULO ============================
label("titulo", 0, -180, "Cómo leer un electrocardiograma", { fontSize: 40 });
label("subtitulo", 0, -118, "Cada latido deja el mismo dibujo. Leerlo es recorrer siempre los mismos siete pasos, en el mismo orden.",
  { fontSize: 20, stroke: GRIS });

// ==================== BLOQUE A: el trazado ====================
const PX0 = 60, PY0 = 60, PW = 1000, PH = 400;   // papel
const BASE = 340, PERIOD = 700, AMP = 180;        // trazado
papel("papel1", PX0 - 20, PY0, PW, PH);
trazado("ecg1", PX0, PX0 + 980, BASE, PERIOD, AMP);

// línea isoeléctrica de referencia
poly("isoelectrica", [[PX0 - 20, BASE], [PX0 + 980, BASE]],
  { stroke: GRIS, strokeWidth: 1, strokeStyle: "dashed", roughness: 0, opacity: 60 });
// +18 y no +6: pegado a la línea, el texto se monta sobre el propio trazado
label("lbl-iso", PX0 - 16, BASE + 18, "línea isoeléctrica (basal)", { fontSize: 14, stroke: GRIS });

// letras de las ondas
const xOnda = (t) => PX0 + t * PERIOD;
label("onda-p", xOnda(0.16) - 8, 258, "P", { fontSize: 26, stroke: AZUL });
label("onda-q", xOnda(0.295) - 24, 394, "Q", { fontSize: 26, stroke: VERDE });
// a la derecha del pico y por debajo de la cota R-R, que ocupa y 89..107
label("onda-r", xOnda(0.325) + 14, 128, "R", { fontSize: 26, stroke: VERDE });
label("onda-s", xOnda(0.365) + 10, 394, "S", { fontSize: 26, stroke: VERDE });
label("onda-t", xOnda(0.580) - 8, 232, "T", { fontSize: 26, stroke: NARANJA });

// intervalo R-R dentro del papel
cota("rr", xOnda(0.325), xOnda(0.325) + PERIOD, 98, "", { stroke: ROJO });
label("lbl-rr", xOnda(0.325) + 250, 68, "intervalo R-R (un latido)", { fontSize: 17, stroke: ROJO });

// cotas de los intervalos, bajo el papel
cota("pr", xOnda(0.105), xOnda(0.285), 500, "PR  0,12–0,20 s", { stroke: AZUL });
cota("qrs", xOnda(0.285), xOnda(0.405), 540, "QRS  menos de 0,12 s", { stroke: VERDE });
cota("qt", xOnda(0.285), xOnda(0.700), 580, "QT  0,35–0,44 s", { stroke: NARANJA });

// qué significa cada onda
label("sig-p", 60, 630, "P  ·  las aurículas se despolarizan y se contraen", { fontSize: 18, stroke: AZUL });
label("sig-qrs", 60, 662, "QRS  ·  los ventrículos se despolarizan: es la contracción que bombea la sangre", { fontSize: 18, stroke: VERDE });
label("sig-t", 60, 694, "T  ·  los ventrículos se repolarizan, es decir, se relajan", { fontSize: 18, stroke: NARANJA });
label("sig-nota", 60, 726, "La relajación de las aurículas no se ve: queda escondida dentro del QRS.", { fontSize: 16, stroke: GRIS });

// =================== BLOQUE B: el papel ===================
label("t-papel", 40, 800, "El papel: medir es contar cuadros", { fontSize: 26, stroke: TINTA });

// un cuadro grande ampliado, con sus 5 x 5 pequeños
const CX = 60, CY = 860, CS = 200;
shape("cuadro-grande", "rectangle", CX, CY, CS, CS,
  { stroke: ROJO, bg: "transparent", strokeWidth: 2, roughness: 0, roundness: null, opacity: 60 });
for (let i = 1; i < 5; i++) {
  poly(`cg-v${i}`, [[CX + i * 40, CY], [CX + i * 40, CY + CS]], { stroke: ROJO_BG, strokeWidth: 1, roughness: 0 });
  poly(`cg-h${i}`, [[CX, CY + i * 40], [CX + CS, CY + i * 40]], { stroke: ROJO_BG, strokeWidth: 1, roughness: 0 });
}
shape("cuadro-peque", "rectangle", CX, CY, 40, 40,
  { stroke: ROJO, bg: ROJO_BG, strokeWidth: 2, roughness: 0, roundness: null });
// sin cota bajo el cuadro: chocaba con el título del bloque siguiente y las líneas de al lado ya lo dicen

label("papel-1", 300, 866, "1 cuadro pequeño  =  0,04 s de ancho  ·  0,1 mV de alto", { fontSize: 18, stroke: TINTA });
label("papel-2", 300, 900, "1 cuadro grande  =  5 pequeños  =  0,20 s  ·  0,5 mV", { fontSize: 18, stroke: TINTA });
label("papel-3", 300, 934, "5 cuadros grandes  =  1 segundo", { fontSize: 18, stroke: TINTA });
label("papel-4", 300, 976, "Todo esto solo vale si el registro va a la velocidad estándar:", { fontSize: 16, stroke: GRIS });
label("papel-5", 300, 1004, "25 mm/s  y  10 mm = 1 mV. Compruébalo siempre antes de medir.", { fontSize: 16, stroke: GRIS });

// ============== BLOQUE C: frecuencia cardíaca ==============
label("t-fc", 40, 1090, "Calcular la frecuencia", { fontSize: 26, stroke: TINTA });
label("fc-sub", 40, 1130, "Sitúate en una R que caiga sobre una línea gruesa y canta los cuadros grandes hasta la R siguiente:",
  { fontSize: 17, stroke: GRIS });

const FX = 60, FY = 1180, FS = 100;
const REGLA = ["300", "150", "100", "75", "60", "50"];
REGLA.forEach((n, i) => {
  shape("fcq-" + i, "rectangle", FX + i * FS, FY, FS, FS,
    { stroke: ROJO, bg: i === 2 ? AMARILLO_BG : "transparent", strokeWidth: 1, roughness: 0, roundness: null, opacity: 60 });
  label("fcn-" + i, FX + i * FS + 22, FY + FS + 14, n, { fontSize: 24, stroke: i === 2 ? NARANJA : TINTA });
});
poly("fc-linea", [[FX, FY + FS], [FX + 6 * FS, FY + FS]], { stroke: TINTA, strokeWidth: 2, roughness: 0 });
label("fc-lpm", FX + 6 * FS + 16, FY + FS + 14, "latidos por minuto", { fontSize: 17, stroke: GRIS });
label("fc-r1", FX - 4, FY - 30, "R", { fontSize: 22, stroke: VERDE });
label("fc-ej", 60, FY + FS + 60, "Si la R siguiente cae en el tercer cuadro grande, la frecuencia es 100 lpm.", { fontSize: 17, stroke: NARANJA });

boxWithText("fc-formula", 60, FY + FS + 100, 500, 80,
  "Más preciso: 1500 ÷ (cuadros pequeños entre dos R)", { stroke: AZUL, bg: AZUL_BG, fontSize: 18, roughness: 0 });
boxWithText("fc-irregular", 590, FY + FS + 100, 510, 80,
  "Si el ritmo es irregular: cuenta los QRS de 30 cuadros grandes (6 s) y multiplica por 10", { stroke: VERDE, bg: VERDE_BG, fontSize: 16, roughness: 0 });

// ============== BLOQUE D: valores normales ==============
label("t-normal", 40, 1560, "Lo normal, de un vistazo", { fontSize: 26, stroke: TINTA });
const NORMALES = [
  ["Frecuencia", "60–100 lpm"],
  ["Onda P", "< 0,12 s"],
  ["Intervalo PR", "0,12–0,20 s"],
  ["Complejo QRS", "< 0,12 s"],
  ["Intervalo QT", "0,35–0,44 s"],
];
NORMALES.forEach(([k, v], i) => {
  const x = 60 + i * 210;
  boxWithText("nk-" + i, x, 1610, 190, 60, k, { stroke: AZUL, bg: AZUL_BG, fontSize: 17, roughness: 0 });
  boxWithText("nv-" + i, x, 1674, 190, 60, v, { stroke: TINTA, bg: "transparent", fontSize: 18, roughness: 0 });
});
label("normal-nota", 60, 1756, "Por debajo de 60 lpm se llama bradicardia; por encima de 100 lpm, taquicardia.", { fontSize: 17, stroke: GRIS });

// ============== COLUMNA DERECHA: el orden de lectura ==============
const SX = 1200, SW = 320, SH = 100, SGAP = 32;
label("t-pasos", SX, -40, "Léelo siempre en este orden", { fontSize: 26, stroke: TINTA });
const PASOS = [
  ["Ritmo", "¿La distancia entre las R es siempre la misma?"],
  ["Frecuencia", "Aplica la regla del 300 entre dos R"],
  ["Onda P", "¿Hay una P delante de cada QRS, y todas iguales?"],
  ["Intervalo PR", "Cuenta de 3 a 5 cuadros pequeños"],
  ["QRS", "Menos de 3 cuadros pequeños: estrecho y puntiagudo"],
  ["Segmento ST", "¿Se mantiene a la altura de la línea basal?"],
  ["Onda T", "¿Positiva, redondeada y en la misma dirección que el QRS?"],
];
PASOS.forEach(([tit, txt], i) => {
  const y = 20 + i * (SH + SGAP);
  boxWithText("pnum-" + i, SX - 6, y + 26, 48, 48, String(i + 1),
    { shape: "ellipse", stroke: NARANJA, bg: AMARILLO_BG, fontSize: 20, roughness: 0 });
  shape("pcaja-" + i, "rectangle", SX + 60, y, SW, SH, { stroke: AZUL, bg: "transparent", roughness: 0 });
  label("ptit-" + i, SX + 76, y + 12, tit, { fontSize: 19, stroke: AZUL });
  wrap(txt, SW - 32, 15).forEach((linea, j) =>
    label(`ptxt-${i}-${j}`, SX + 76, y + 42 + j * 20, linea, { fontSize: 15, stroke: TINTA }));
  if (i > 0) arrow("pfl-" + i, SX + 220, y - SGAP, SX + 220, y,
    { from: "pcaja-" + (i - 1), to: "pcaja-" + i, stroke: GRIS, strokeWidth: 2, roughness: 0 });
});

boxWithText("alerta", SX - 6, 20 + 7 * (SH + SGAP) + 20, SW + 66, 110,
  "Si algo se sale de lo normal, descríbelo antes de ponerle nombre: dónde, cuánto y en qué derivaciones.",
  { stroke: ROJO, bg: ROJO_BG, fontSize: 17, roughness: 0 });

// ============================ SERIALIZAR ============================
const scene = {
  type: "excalidraw", version: 2,
  source: "https://github.com/zsviczian/obsidian-excalidraw-plugin/releases/tag/2.26.4",
  elements: els,
  appState: { gridSize: null, viewBackgroundColor: "#ffffff" },
  files: {},
};

const md = `---
excalidraw-plugin: parsed
tags: [excalidraw, medicina, ecg]
---
==⚠  Switch to EXCALIDRAW VIEW in the MORE OPTIONS menu of this document. ⚠==

%%
# Excalidraw Data

## Text Elements
${texts.map((t) => `${t.raw} ^${t.id}`).join("\n\n")}

## Drawing
\`\`\`json
${JSON.stringify(scene, null, "\t")}
\`\`\`
%%`;

const out = process.argv[2];
fs.writeFileSync(out, md, "utf8");
console.log(`OK  ${els.length} elementos, ${texts.length} textos -> ${out}`);
