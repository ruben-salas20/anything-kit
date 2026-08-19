/**
 * Descomprime el bloque ```compressed-json de un .excalidraw.md y diagnostica los textos.
 *   node descomprimir.js dibujo.excalidraw.md [escena.json]
 *
 * Sin dependencias: lleva incorporado decompressFromBase64 de lz-string (MIT, Pieroxy),
 * que es el algoritmo que usa el plugin para comprimir la escena. Así funciona en
 * cualquier sesión y cualquier directorio, sin npm install.
 */
const fs = require("fs");

// ---------------------------------------------------------------- lz-string
const KEY_B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
const baseReverseDic = {};
function getBaseValue(alphabet, character) {
  if (!baseReverseDic[alphabet]) {
    baseReverseDic[alphabet] = {};
    for (let i = 0; i < alphabet.length; i++) baseReverseDic[alphabet][alphabet.charAt(i)] = i;
  }
  return baseReverseDic[alphabet][character];
}
function decompressFromBase64(input) {
  if (input == null) return "";
  if (input === "") return null;
  return _decompress(input.length, 32, (index) => getBaseValue(KEY_B64, input.charAt(index)));
}
function _decompress(length, resetValue, getNextValue) {
  const dictionary = [];
  let enlargeIn = 4, dictSize = 4, numBits = 3, entry = "", result = [];
  let i, w, bits, resb, maxpower, power, c;
  const data = { val: getNextValue(0), position: resetValue, index: 1 };
  const f = String.fromCharCode;

  for (i = 0; i < 3; i += 1) dictionary[i] = i;

  const readBits = (n) => {
    let b = 0, mp = Math.pow(2, n), p = 1;
    while (p !== mp) {
      resb = data.val & data.position;
      data.position >>= 1;
      if (data.position === 0) { data.position = resetValue; data.val = getNextValue(data.index++); }
      b |= (resb > 0 ? 1 : 0) * p;
      p <<= 1;
    }
    return b;
  };

  bits = readBits(2);
  switch (bits) {
    case 0: c = f(readBits(8)); break;
    case 1: c = f(readBits(16)); break;
    case 2: return "";
  }
  dictionary[3] = c;
  w = c;
  result.push(c);

  while (true) {
    if (data.index > length) return "";
    c = readBits(numBits);
    switch (c) {
      case 0:
        dictionary[dictSize++] = f(readBits(8));
        c = dictSize - 1;
        enlargeIn--;
        break;
      case 1:
        dictionary[dictSize++] = f(readBits(16));
        c = dictSize - 1;
        enlargeIn--;
        break;
      case 2:
        return result.join("");
    }
    if (enlargeIn === 0) { enlargeIn = Math.pow(2, numBits); numBits++; }

    if (dictionary[c]) entry = dictionary[c];
    else if (c === dictSize) entry = w + w.charAt(0);
    else return null;

    result.push(entry);
    dictionary[dictSize++] = w + entry.charAt(0);
    enlargeIn--;
    w = entry;
    if (enlargeIn === 0) { enlargeIn = Math.pow(2, numBits); numBits++; }
  }
}

// ---------------------------------------------------------------- diagnóstico
const file = process.argv[2];
if (!file) { console.error("uso: node descomprimir.js dibujo.excalidraw.md [escena.json]"); process.exit(1); }
const md = fs.readFileSync(file, "utf8");

let json;
const mc = md.match(/\n##? Drawing\n```compressed-json\n([\s\S]*?)```/);
const mp = md.match(/\n##? Drawing\n```json\n([\s\S]*?)\n```/);
if (mc) {
  // el plugin trocea el base64 con saltos de línea: hay que recomponerlo antes de descomprimir
  json = decompressFromBase64(mc[1].replace(/[\n\r\s]/g, ""));
  if (!json) { console.error("no se pudo descomprimir"); process.exit(1); }
  console.log("formato: compressed-json");
} else if (mp) {
  json = mp[1];
  console.log("formato: json plano");
} else {
  console.error("no se encontró el bloque de '## Drawing'"); process.exit(1);
}

const scene = JSON.parse(json);
const els = scene.elements.filter((e) => !e.isDeleted);
const textEls = els.filter((e) => e.type === "text");
console.log(`elementos vivos: ${els.length} · de texto: ${textEls.length}`);

const ids = textEls.map((t) => t.id);
const dup = [...new Set(ids.filter((v, i) => ids.indexOf(v) !== i))];
console.log(`ids duplicados dentro del JSON: ${dup.length}${dup.length ? " -> " + dup.join(", ") : ""}`);

const sec = md.split("## Text Elements")[1].split("\n## ")[0];
const refs = [...sec.matchAll(/\^([a-zA-Z0-9-]+)\s*$/gm)].map((x) => x[1]);
const refSet = new Set(refs), idSet = new Set(ids);
const huerfanas = [...refSet].filter((r) => !idSet.has(r));
const faltantes = [...idSet].filter((i) => !refSet.has(i));
console.log(`\nentradas en '## Text Elements': ${refs.length} (${refSet.size} ids únicos)`);
console.log(`huérfanas (en la sección pero no en la escena): ${huerfanas.length}${huerfanas.length ? " -> " + huerfanas.join(", ") : ""}`);
console.log(`faltantes (en la escena pero no en la sección): ${faltantes.length}${faltantes.length ? " -> " + faltantes.join(", ") : ""}`);
if (refs.length !== textEls.length || huerfanas.length)
  console.log("\n⚠  La sección está desincronizada: síntoma de textos sueltos multilínea (ver SKILL.md).");

const out = process.argv[3];
if (out) { fs.writeFileSync(out, JSON.stringify(scene, null, "\t"), "utf8"); console.log(`\nJSON volcado en ${out}`); }
