/** Valida un .excalidraw.md contra la checklist de la skill excalidraw-obsidian. */
const fs = require("fs");
const md = fs.readFileSync(process.argv[2], "utf8");
const fail = [];
const ok = (cond, msg) => { if (!cond) fail.push(msg); };

ok(/^---\r?\nexcalidraw-plugin: parsed/m.test(md), "falta 'excalidraw-plugin: parsed' en el frontmatter");
ok(/\n%%\r?\n# Excalidraw Data/.test(md), "falta el '%%' antes de '# Excalidraw Data'");
ok(/## Text Elements/.test(md), "falta la sección '## Text Elements'");
ok(md.trimEnd().endsWith("%%"), "el archivo no termina en '%%'");

const m = md.match(/\n##? Drawing\n```json\n([\s\S]*?)\n```\n/);
ok(!!m, "no se encontró el bloque ```json de '## Drawing'");
if (!m) { console.log("FALLOS:\n" + fail.join("\n")); process.exit(1); }

let scene;
try { scene = JSON.parse(m[1]); } catch (e) { fail.push("JSON inválido: " + e.message); }
if (!scene) { console.log("FALLOS:\n" + fail.join("\n")); process.exit(1); }

const els = scene.elements;
const byId = new Map(els.map((e) => [e.id, e]));
ok(byId.size === els.length, "hay ids duplicados");
els.forEach((e) => ok(/^[a-zA-Z0-9-]+$/.test(e.id), `id con caracteres no válidos: ${e.id}`));

// referencias de bloque declaradas en ## Text Elements
const sec = md.split("## Text Elements")[1].split("\n## ")[0];
const refs = new Set([...sec.matchAll(/\^([a-zA-Z0-9-]+)\s*$/gm)].map((x) => x[1]));
const textEls = els.filter((e) => e.type === "text");
textEls.forEach((t) => ok(refs.has(t.id), `elemento de texto sin entrada ^${t.id} en Text Elements`));
refs.forEach((r) => ok(byId.has(r), `^${r} en Text Elements no corresponde a ningún elemento`));

// CRÍTICO: toda línea no vacía de '## Text Elements' debe acabar en ^id.
// Un texto suelto multilínea deja una línea sin ^id, el parser del plugin pierde el sincronismo
// y a partir de ahí convierte las entradas que no empareja en elementos de texto nuevos,
// con el "^id" incluido como texto visible en el lienzo.
sec.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((l) => {
  ok(/\^[a-zA-Z0-9-]+$/.test(l), `línea sin ^id al final en Text Elements: "${l.slice(0, 60)}"`);
});
textEls.filter((t) => !t.containerId).forEach((t) => {
  ok(!t.rawText.includes("\n"),
    `texto suelto multilínea (${t.id}): divídelo en varios elementos de una línea`);
});

// texto: coherencia y contenedores
textEls.forEach((t) => {
  ok(t.originalText === t.rawText, `originalText != rawText en ${t.id}`);
  ok(t.text.replace(/\n/g, " ").replace(/\s+/g, " ") === t.originalText.replace(/\n/g, " ").replace(/\s+/g, " "),
    `text y originalText no coinciden en ${t.id}`);
  ok(typeof t.lineHeight === "number" && typeof t.fontSize === "number", `falta fontSize/lineHeight en ${t.id}`);
  if (t.containerId) {
    const c = byId.get(t.containerId);
    ok(!!c, `containerId inexistente en ${t.id}`);
    ok(c && (c.boundElements || []).some((b) => b.id === t.id && b.type === "text"),
      `el contenedor ${t.containerId} no declara boundElements hacia ${t.id}`);
    ok(t.autoResize === false, `texto en contenedor con autoResize true: ${t.id}`);
  }
});

// flechas y líneas
els.filter((e) => e.type === "arrow" || e.type === "line").forEach((a) => {
  ok(Array.isArray(a.points) && a.points.length >= 2, `points inválidos en ${a.id}`);
  ok(a.points[0][0] === 0 && a.points[0][1] === 0, `points[0] != [0,0] en ${a.id}`);
  const xs = a.points.map((p) => p[0]), ys = a.points.map((p) => p[1]);
  const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
  ok(Math.abs(w - a.width) < 1.5, `width ${a.width} no cuadra con los puntos (${w}) en ${a.id}`);
  ok(Math.abs(h - a.height) < 1.5, `height ${a.height} no cuadra con los puntos (${h}) en ${a.id}`);
  ["startBinding", "endBinding"].forEach((k) => {
    const b = a[k];
    if (!b) return;
    ok(byId.has(b.elementId), `${k} de ${a.id} apunta a un elemento inexistente`);
    ok(b.fixedPoint.every((v) => v !== 0.5), `${k} de ${a.id} usa 0.5 exacto en fixedPoint`);
    ok(["orbit", "inside"].includes(b.mode), `${k} de ${a.id} con mode inválido`);
    const t = byId.get(b.elementId);
    ok(t && (t.boundElements || []).some((x) => x.id === a.id && x.type === "arrow"),
      `${b.elementId} no declara boundElements hacia la flecha ${a.id}`);
  });
});

// campos obligatorios en todo elemento
const REQ = ["id","type","x","y","width","height","angle","strokeColor","backgroundColor","fillStyle",
  "strokeWidth","strokeStyle","roughness","opacity","seed","version","versionNonce","isDeleted",
  "groupIds","boundElements","link","locked","frameId","updated"];
els.forEach((e) => REQ.forEach((k) => ok(k in e, `falta '${k}' en ${e.id}`)));

// Bordes reales: en líneas y flechas x/y es el primer punto, así que con points negativos
// el elemento se extiende a la izquierda de x y 'x + width' no es el borde derecho.
const bx = [], by = [];
els.filter((e) => !e.isDeleted).forEach((e) => {
  if (Array.isArray(e.points) && e.points.length) {
    const px = e.points.map((p) => p[0]), py = e.points.map((p) => p[1]);
    bx.push(e.x + Math.min(...px), e.x + Math.max(...px));
    by.push(e.y + Math.min(...py), e.y + Math.max(...py));
  } else {
    bx.push(e.x, e.x + e.width);
    by.push(e.y, e.y + e.height);
  }
});
const r = (n) => Math.round(n);
console.log(`elementos: ${els.length} (textos: ${textEls.length}) · refs ^id: ${refs.size}`);
console.log(`lienzo: x ${r(Math.min(...bx))}..${r(Math.max(...bx))}, y ${r(Math.min(...by))}..${r(Math.max(...by))}`);
if (fail.length) { console.log("\nFALLOS (" + fail.length + "):\n- " + fail.join("\n- ")); process.exit(1); }
console.log("\nTODO OK");
