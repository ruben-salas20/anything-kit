/**
 * Genera un .excalidraw.md explicando la transmisión sináptica.
 * Formato verificado contra el plugin v2.26.x (ver skill excalidraw-obsidian).
 */
const fs = require("fs");

// ---------- utilidades deterministas (nada de Math.random: reproducible) ----------
let SEED = 7;
const rnd = (max) => {
  SEED = (SEED * 9301 + 49297) % 233280;
  return Math.floor((SEED / 233280) * max);
};

// Ids opacos al estilo nanoid. Los nombres legibles se usan solo dentro de este script:
// escribir ids legibles en el archivo desincronizaba el parser del plugin.
const ALPHA = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const idMap = new Map();
const idsUsados = new Set();
function ID(name) {
  if (!idMap.has(name)) {
    let s;
    do { s = ""; for (let i = 0; i < 8; i++) s += ALPHA[rnd(ALPHA.length)]; } while (idsUsados.has(s));
    idsUsados.add(s);
    idMap.set(name, s);
  }
  return idMap.get(name);
}

const els = [];
const texts = []; // {id, raw} para la sección ## Text Elements

const AZUL = "#1971c2", AZUL_BG = "#a5d8ff";
const VERDE = "#2f9e44", VERDE_BG = "#b2f2bb";
const ROJO = "#e03131", ROJO_BG = "#ffc9c9";
const NARANJA = "#f08c00", AMARILLO_BG = "#ffec99";
const TINTA = "#1e1e1e";

const charW = (fs_) => fs_ * 0.58;
const lineH = (fs_) => Math.round(fs_ * 1.25);

function base(id, type, x, y, w, h, o = {}) {
  return {
    id, type, x, y, width: w, height: h, angle: 0,
    strokeColor: o.stroke ?? TINTA,
    backgroundColor: o.bg ?? "transparent",
    fillStyle: o.fillStyle ?? "solid",
    strokeWidth: o.strokeWidth ?? 2,
    strokeStyle: o.strokeStyle ?? "solid",
    roughness: o.roughness ?? 1,
    opacity: o.opacity ?? 100,
    roundness: o.roundness !== undefined ? o.roundness : { type: 3 },
    seed: 10000 + rnd(90000),
    version: 1,
    versionNonce: 100000 + rnd(900000000),
    updated: 1735689600000,
    isDeleted: false,
    groupIds: o.groupIds ?? [],
    boundElements: [],
    link: null,
    locked: false,
    frameId: null,
  };
}

/** Envuelve el texto para calcular las líneas que ocupará dentro de una caja. */
function wrap(text, maxW, fs_) {
  const maxChars = Math.max(4, Math.floor(maxW / charW(fs_)));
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

/** Texto suelto (sin contenedor). Prohibido el salto de línea: ver nota al pie del script. */
function label(name, x, y, text, o = {}) {
  if (text.includes("\n")) throw new Error(`label "${name}": los textos sueltos NO pueden ser multilínea`);
  const id = ID(name);
  const fs_ = o.fontSize ?? 20;
  const lines = text.split("\n");
  // 8% de holgura: Excalifont es más ancha que la estimación y con autoResize se recalcula igual
  const w = Math.max(...lines.map((l) => l.length)) * charW(fs_) * 1.08;
  const h = lines.length * lineH(fs_);
  const el = base(id, "text", x, y, Math.round(w), h, { ...o, roundness: null });
  Object.assign(el, {
    text, originalText: text, rawText: text,
    fontSize: fs_, fontFamily: o.fontFamily ?? 1,
    textAlign: o.textAlign ?? "left", verticalAlign: "top",
    containerId: null, autoResize: true, lineHeight: 1.25,
  });
  els.push(el);
  texts.push({ id, raw: text });
  return el;
}

/** Caja con texto dentro: crea contenedor + texto y los enlaza en ambos sentidos. */
function boxWithText(name, x, y, w, h, text, o = {}) {
  const id = ID(name);
  const fs_ = o.fontSize ?? 20;
  const box = base(id, o.shape ?? "rectangle", x, y, w, h, o);
  const tid = ID(name + "-t");
  const lines = wrap(text, w - 16, fs_);
  const th = lines.length * lineH(fs_);
  const tw = w - 16;
  const t = base(tid, "text", x + 8, y + Math.round((h - th) / 2), tw, th, {
    stroke: o.textColor ?? TINTA, roundness: null, roughness: o.roughness ?? 1,
  });
  Object.assign(t, {
    text: lines.join("\n"), originalText: text, rawText: text,
    fontSize: fs_, fontFamily: o.fontFamily ?? 1,
    textAlign: "center", verticalAlign: "middle",
    containerId: id, autoResize: false, lineHeight: 1.25,
  });
  box.boundElements.push({ id: tid, type: "text" });
  els.push(box, t);
  texts.push({ id: tid, raw: text });
  return box;
}

function shape(name, type, x, y, w, h, o = {}) {
  const id = ID(name);
  const el = base(id, type, x, y, w, h, {
    ...o,
    roundness: o.roundness !== undefined ? o.roundness : (type === "rectangle" ? { type: 3 } : null),
  });
  els.push(el);
  return el;
}

function poly(name, pts, o = {}) {
  const id = ID(name);
  // x/y del elemento = primer punto; los points son relativos a él y pueden ser negativos.
  const [x0, y0] = pts[0];
  const rel = pts.map((p) => [p[0] - x0, p[1] - y0]);
  const rx = rel.map((p) => p[0]), ry = rel.map((p) => p[1]);
  const el = base(id, "line", x0, y0,
    Math.max(...rx) - Math.min(...rx), Math.max(...ry) - Math.min(...ry), {
    ...o, roundness: o.roundness !== undefined ? o.roundness : { type: 2 },
  });
  Object.assign(el, {
    points: rel,
    startArrowhead: null, endArrowhead: null,
    startBinding: null, endBinding: null,
  });
  els.push(el);
  return el;
}

/** Flecha. Con o.from/o.to (ids) queda vinculada a las cajas y las sigue al moverlas. */
function arrow(name, x1, y1, x2, y2, o = {}) {
  const id = ID(name);
  const from = o.from ? ID(o.from) : null;
  const to = o.to ? ID(o.to) : null;
  const el = base(id, "arrow", x1, y1, Math.abs(x2 - x1), Math.abs(y2 - y1), {
    ...o, roundness: o.roundness !== undefined ? o.roundness : { type: 2 },
  });
  Object.assign(el, {
    points: [[0, 0], [x2 - x1, y2 - y1]],
    startArrowhead: o.startArrowhead ?? null,
    endArrowhead: o.endArrowhead === undefined ? "arrow" : o.endArrowhead,
    elbowed: false,
    // OJO: 0.5 exacto lo normaliza el plugin a 0.5001 — se escribe ya normalizado.
    startBinding: from ? { elementId: from, fixedPoint: o.fromPt ?? [0.5001, 1], mode: "orbit" } : null,
    endBinding: to ? { elementId: to, fixedPoint: o.toPt ?? [0.5001, 0], mode: "orbit" } : null,
  });
  els.push(el);
  if (from) els.find((e) => e.id === from)?.boundElements.push({ id, type: "arrow" });
  if (to) els.find((e) => e.id === to)?.boundElements.push({ id, type: "arrow" });
  return el;
}

// ============================ TÍTULO ============================
label("titulo", 0, -170, "Cómo se transmite la información entre neuronas", { fontSize: 36 });
label("subtitulo", 0, -110,
  "Dentro de la neurona viaja como impulso ELÉCTRICO · entre neuronas cruza como mensaje QUÍMICO",
  { fontSize: 20, stroke: "#5c5c5c" });

// ==================== BANDA 1: vista general ====================
label("lbl-pre", 60, -40, "NEURONA PRESINÁPTICA — envía", { fontSize: 18, stroke: AZUL });
label("lbl-post", 800, -40, "NEURONA POSTSINÁPTICA — recibe", { fontSize: 18, stroke: VERDE });

// dendritas presinápticas
[[[120,140],[60,100],[20,70]], [[122,155],[50,140],[10,125]],
 [[125,195],[55,215],[15,240]], [[135,215],[85,255],[50,290]]]
  .forEach((pts, i) => poly("dend-pre-" + i, pts, { stroke: AZUL }));

shape("soma1", "ellipse", 120, 110, 120, 120, { stroke: AZUL, bg: AZUL_BG });
shape("nucleo1", "ellipse", 160, 150, 40, 40, { stroke: AZUL, bg: "#ffffff" });
shape("axon1", "rectangle", 240, 150, 380, 40, { stroke: AZUL, bg: AZUL_BG, roundness: { type: 2 } });
[270, 380, 490].forEach((x, i) =>
  shape("mielina-" + i, "rectangle", x, 142, 80, 56, { stroke: NARANJA, bg: AMARILLO_BG, roundness: { type: 2 } }));
shape("terminal1", "ellipse", 610, 130, 90, 80, { stroke: AZUL, bg: AZUL_BG });

arrow("pa1", 270, 108, 600, 108, { stroke: NARANJA, strokeWidth: 4 });
label("lbl-pa", 300, 66, "potencial de acción", { fontSize: 16, stroke: NARANJA });

label("lbl-dend", 0, 26, "dendritas", { fontSize: 16, stroke: AZUL });
label("lbl-soma", 150, 246, "soma", { fontSize: 16, stroke: AZUL });
label("lbl-axon", 300, 206, "axón mielinizado", { fontSize: 16, stroke: AZUL });
label("lbl-term", 545, 246, "terminal presináptico", { fontSize: 16, stroke: AZUL });

// dendritas postsinápticas
[[[870,140],[820,110],[790,88]], [[872,205],[825,235],[795,258]]]
  .forEach((pts, i) => poly("dend-post-" + i, pts, { stroke: VERDE }));

shape("dendrita-post", "rectangle", 760, 155, 110, 30, { stroke: VERDE, bg: VERDE_BG, roundness: { type: 2 } });
shape("soma2", "ellipse", 870, 110, 120, 120, { stroke: VERDE, bg: VERDE_BG });
shape("nucleo2", "ellipse", 910, 150, 40, 40, { stroke: VERDE, bg: "#ffffff" });
shape("axon2", "rectangle", 990, 150, 200, 40, { stroke: VERDE, bg: VERDE_BG, roundness: { type: 2 } });
arrow("pa2", 1010, 128, 1180, 128, { stroke: NARANJA, strokeWidth: 4 });
label("lbl-pa2", 1000, 86, "nuevo potencial de acción", { fontSize: 16, stroke: NARANJA });
arrow("sigue", 1200, 170, 1290, 170, { stroke: "#5c5c5c", strokeWidth: 2 });
label("lbl-sigue", 1210, 186, "y sigue…", { fontSize: 16, stroke: "#5c5c5c" });

// marco de zoom sobre la sinapsis + líneas hacia el detalle
shape("zoombox", "rectangle", 590, 95, 210, 140,
  { stroke: NARANJA, strokeStyle: "dashed", strokeWidth: 2, roundness: { type: 3 } });
poly("zoomline1", [[590, 235], [20, 380]], { stroke: NARANJA, strokeStyle: "dashed", strokeWidth: 1 });
poly("zoomline2", [[800, 235], [720, 380]], { stroke: NARANJA, strokeStyle: "dashed", strokeWidth: 1 });

// ==================== BANDA 2: zoom de la sinapsis ====================
// a la derecha: en x=20 la línea de zoom pasaría por encima del texto
label("lbl-zoom", 380, 344, "ZOOM · qué ocurre en la sinapsis", { fontSize: 20, stroke: NARANJA });
shape("marco-zoom", "rectangle", 20, 380, 700, 540,
  { stroke: NARANJA, strokeStyle: "dashed", strokeWidth: 1, roundness: { type: 3 } });

// terminal presináptico ampliado
shape("term-big", "rectangle", 60, 410, 620, 210, { stroke: AZUL, bg: AZUL_BG, roundness: { type: 3 } });
label("lbl-termbig", 78, 420, "terminal presináptico", { fontSize: 16, stroke: AZUL });

// vesículas cargadas de neurotransmisor
[[210, 450], [310, 435], [410, 450], [510, 435]].forEach(([x, y], i) =>
  shape("vesicula-" + i, "ellipse", x, y, 64, 64,
    { stroke: ROJO, bg: ROJO_BG, fillStyle: "cross-hatch" }));
// vesícula fusionándose con la membrana
shape("vesicula-fus", "ellipse", 350, 556, 64, 64, { stroke: ROJO, bg: ROJO_BG, fillStyle: "cross-hatch" });
label("lbl-vesic-1", 74, 452, "vesículas con", { fontSize: 14, stroke: ROJO });
label("lbl-vesic-2", 74, 471, "neurotransmisor", { fontSize: 14, stroke: ROJO });

// canales de calcio en la membrana del terminal
[170, 470].forEach((x, i) =>
  shape("canal-ca-" + i, "rectangle", x, 598, 44, 40,
    { stroke: NARANJA, bg: AMARILLO_BG, roundness: { type: 2 } }));
arrow("flecha-ca-0", 192, 700, 192, 646, { stroke: NARANJA, strokeWidth: 2 });
arrow("flecha-ca-1", 492, 700, 492, 646, { stroke: NARANJA, strokeWidth: 2 });
label("lbl-ca", 136, 706, "Ca²⁺", { fontSize: 16, stroke: NARANJA });

// hendidura sináptica: moléculas de neurotransmisor
// nada entre x 240..340 e y>720: ahí va la etiqueta "receptores"
[[240,700],[290,650],[330,690],[370,730],[420,660],[400,700],
 [460,690],[520,720],[350,655],[440,742]].forEach(([x, y], i) =>
  shape("nt-" + i, "ellipse", x, y, 16, 16, { stroke: ROJO, bg: ROJO, strokeWidth: 1 }));
label("lbl-hend-1", 74, 648, "hendidura", { fontSize: 14, stroke: "#5c5c5c" });
label("lbl-hend-2", 74, 667, "sináptica", { fontSize: 14, stroke: "#5c5c5c" });
label("lbl-nt", 566, 654, "neurotransmisor", { fontSize: 14, stroke: ROJO });

// membrana postsináptica y receptores
shape("membrana-post", "rectangle", 60, 760, 620, 140, { stroke: VERDE, bg: VERDE_BG, roundness: { type: 3 } });
// receptores y flechas de iones alineados en x: NT -> receptor -> iones se lee en vertical
[380, 480, 580].forEach((x, i) =>
  shape("receptor-" + i, "diamond", x, 732, 56, 56, { stroke: NARANJA, bg: AMARILLO_BG }));
label("lbl-recep", 250, 742, "receptores", { fontSize: 14, stroke: NARANJA });
[408, 508, 608].forEach((x, i) => arrow("ion-" + i, x, 800, x, 872, { stroke: VERDE, strokeWidth: 2 }));
// etiquetas a la izquierda, en la mitad libre de la membrana
label("lbl-membpost", 78, 790, "membrana postsináptica", { fontSize: 16, stroke: VERDE });
label("lbl-iones-1", 78, 828, "entran iones (Na⁺, Cl⁻)", { fontSize: 14, stroke: VERDE });
label("lbl-iones-2", 78, 847, "y cambia el voltaje", { fontSize: 14, stroke: VERDE });

// ==================== BANDA 3: los pasos ====================
const PASOS = [
  "El potencial de acción recorre el axón y llega al terminal",
  "El voltaje abre los canales de calcio y entra Ca²⁺",
  "El Ca²⁺ empuja las vesículas a fusionarse con la membrana",
  "El neurotransmisor se libera y cruza la hendidura",
  "Encaja en los receptores y abre canales iónicos",
  "Si la suma supera el umbral (−55 mV) nace un nuevo impulso",
];
const PX = 790, PW = 260, PH = 104, PGAP = 22;
PASOS.forEach((txt, i) => {
  const y = 396 + i * (PH + PGAP);
  boxWithText("num-" + i, PX - 4, y + 28, 48, 48, String(i + 1),
    { shape: "ellipse", stroke: NARANJA, bg: AMARILLO_BG, fontSize: 20 });
  boxWithText("paso-" + i, PX + 60, y, PW, PH, txt,
    { stroke: i === 5 ? NARANJA : AZUL, bg: "transparent", fontSize: 16 });
  if (i > 0) arrow("flecha-paso-" + i, PX + 190, y - PGAP, PX + 190, y,
    { from: "paso-" + (i - 1), to: "paso-" + i, stroke: "#5c5c5c", strokeWidth: 2 });
});

// cierre
// debajo del último paso (la columna termina en y=1130), no a media altura
boxWithText("cierre", 20, 1180, 1090, 110,
  "Y para que el mensaje no se quede encendido: el neurotransmisor sobrante se recapta, lo degradan enzimas o difunde fuera de la hendidura.",
  { stroke: ROJO, bg: ROJO_BG, fillStyle: "hachure", fontSize: 18 });

// ============================ SERIALIZAR ============================
const scene = {
  type: "excalidraw",
  version: 2,
  source: "https://github.com/zsviczian/obsidian-excalidraw-plugin/releases/tag/2.26.4",
  elements: els,
  appState: { gridSize: null, viewBackgroundColor: "#ffffff" },
  files: {},
};

const md = `---
excalidraw-plugin: parsed
tags: [excalidraw, neurociencia]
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
