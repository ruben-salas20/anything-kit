/**
 * Crea la nota de Obsidian que enseña una escena Three.js dentro del vault.
 *
 *   node nota-obsidian.js escena.html "Título legible" [--ancho 700] [--alto 700]
 *                         [--cuerpo explicacion.md] [--modo archivo|relativo|app|enlace]
 *   node nota-obsidian.js escena.html --probar     ← nota con las tres variantes a la vez
 *
 * La nota NO es un envoltorio del iframe: es donde vive la explicación entera. La
 * escena enseña la forma y deja moverla; el porqué se lee aquí. Por eso `--cuerpo`
 * admite un markdown ya escrito, y sin él la nota sale con las secciones marcadas
 * para rellenarlas — nunca vacía y nunca dándose por terminada.
 *
 * Obsidian no ejecuta <script> dentro de una nota, así que una escena solo puede
 * vivir dentro de un <iframe>. Lo que no está garantizado es cómo resuelve ese
 * iframe la ruta a un archivo del vault: depende de la versión y del sistema.
 * Por eso existe --probar: genera una nota con las variantes rotuladas para ver
 * de una vez cuál funciona aquí, en lugar de adivinar.
 *
 * COMPROBADO en esta instalación (Obsidian sobre Windows 11): funciona `file:///`
 * con ruta absoluta, y NO la ruta relativa ni `app://local/`. De ahí el modo por
 * defecto. Ojo a la consecuencia: la ruta va escrita entera dentro de la nota, así
 * que mover el archivo o el vault deja el iframe en blanco y hay que regenerarla.
 */
const fs = require("fs");
const path = require("path");

const args = process.argv.slice(2);
const htmlRuta = args[0];
if (!htmlRuta) {
  console.log('uso: node nota-obsidian.js escena.html "Título" [--ancho 700] [--alto 700] [--cuerpo texto.md]');
  process.exit(2);
}
const opcion = (nombre, pordefecto) => {
  const i = args.indexOf("--" + nombre);
  return i >= 0 && args[i + 1] ? args[i + 1] : pordefecto;
};
const probar = args.includes("--probar");
// 700×700 fijos, no un ancho al 100%: es el tamaño con el que se leyó bien en el
// vault y el que la escena da por supuesto para arrancar con el panel plegado.
const alto = parseInt(opcion("alto", "700"), 10);
const ancho = opcion("ancho", "700");
const modo = opcion("modo", "archivo");
const cuerpoRuta = opcion("cuerpo", null);

/**
 * Nombre de archivo utilizable sin comillas ni escapes: minúsculas ASCII, guiones y
 * nada más. Los espacios obligan a entrecomillar en consola y rompen los enlaces
 * Markdown; las tildes y la ñ sobreviven mal a los rodeos entre Windows, git y las
 * URL. El título bonito no se pierde: va dentro de la nota y como alias.
 */
const slug = (s) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "")   // quita los diacriticos
    .replace(/[ñÑ]/g, "n")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "escena";

const titulo = args[1] && !args[1].startsWith("--")
  ? args[1]
  : path.basename(htmlRuta, ".html");
const nombre = slug(titulo);

// El .html tiene que cumplir la misma regla: es la ruta que acaba escrita en el
// iframe y la que se teclea en la consola para capturarlo.
const baseHtml = path.basename(htmlRuta, ".html");
if (baseHtml !== slug(baseHtml)) {
  console.log(`AVISO: "${path.basename(htmlRuta)}" tiene espacios o acentos.`);
  console.log(`       Renómbralo a "${slug(baseHtml)}.html" y vuelve a generar la nota.`);
}

const absoluta = path.resolve(htmlRuta).replace(/\\/g, "/");
const relativa = path.basename(htmlRuta);
// Los enlaces Markdown se cortan en el primer espacio del nombre del archivo, así que
// las rutas van entre <> en los enlaces. En el src del iframe, en cambio, el espacio
// literal funciona y es lo que se comprobó: no tocarlo.
const marco = (src, extra = "") =>
  `<iframe src="${src}" width="${ancho}" height="${alto}" ` +
  `style="border:1px solid var(--background-modifier-border);border-radius:8px"` +
  `${extra}></iframe>`;

// Los párrafos van CORRIDOS: una línea por párrafo, sin cortes duros de columna.
// En el editor de Obsidian los saltos manuales se ven como saltos de verdad y el
// texto queda picado; además estorban al reajustarse al ancho de la ventana.
const ESQUELETO = `## Qué se está viendo

<!-- Una o dos frases: qué es la figura y por qué merece verse en tres dimensiones. -->

## Cómo leerlo

<!-- La leyenda: qué significa cada color y cada pieza con nombre en la escena. Va aquí y no en el panel, que solo lleva mandos. -->

## Cómo funciona

<!-- La explicación de verdad, con el detalle que haga falta. Esta sección es la razón de ser de la nota: si se queda en dos líneas, la escena no hacía falta. -->

## Qué hacen los controles

<!-- Un renglón por deslizador o casilla: qué cambia y qué se aprende al moverlo. -->`;

let cuerpoExplicacion = ESQUELETO;
if (cuerpoRuta) {
  if (!fs.existsSync(cuerpoRuta)) {
    console.log(`no existe el archivo de cuerpo: ${cuerpoRuta}`);
    process.exit(2);
  }
  cuerpoExplicacion = fs.readFileSync(cuerpoRuta, "utf8").trim();
}

let cuerpo;
if (probar) {
  cuerpo = `# ${titulo} — prueba de incrustación

Abre esta nota en **modo Lectura**. Solo una de las tres tiene que verse; la que
funcione es la que usará la skill a partir de ahora.

## A — ruta relativa a la nota

${marco(relativa)}

## B — ruta absoluta por el protocolo de Obsidian

${marco("app://local/" + absoluta)}

## C — ruta de archivo directa

${marco("file:///" + absoluta)}

---

Si no se ve ninguna, queda la salida de siempre: abrir
[la escena en el navegador](<file:///${absoluta}>) con doble clic.
`;
} else {
  const src = modo === "app" ? "app://local/" + absoluta
            : modo === "relativo" ? relativa
            : modo === "enlace" ? null
            : "file:///" + absoluta;
  // El alias deja escribir [[Título legible]] aunque el archivo se llame en kebab-case.
  const frontmatter = nombre !== titulo
    ? `---\naliases: ["${titulo.replace(/"/g, "'")}"]\n---\n`
    : "";
  cuerpo = `${frontmatter}# ${titulo}

${src ? marco(src) : `[Abrir la escena en el navegador](<file:///${absoluta}>)`}

> [!tip]- Cómo se maneja
> Arrastrar gira la escena, la rueda acerca y el botón derecho la desplaza. El engranaje de la esquina pliega y despliega los controles. Los botones de vista devuelven a un encuadre conocido y el de pausa congela el tiempo. Si el iframe se queda corto, [ábrela en el navegador](<file:///${absoluta}>): va más fluido.

${cuerpoExplicacion}

---

> [!warning]- La ruta está escrita entera
> El iframe apunta a \`${absoluta}\`. Si mueves el archivo o el vault, se queda en blanco: hay que regenerar la nota.
`;
}

const destino = path.join(path.dirname(path.resolve(htmlRuta)), nombre + ".md");
if (fs.existsSync(destino)) {
  console.log(`YA EXISTE, no se sobrescribe: ${destino}`);
  process.exit(1);
}
fs.writeFileSync(destino, cuerpo, "utf8");
console.log(`nota -> ${destino}`);
if (probar) {
  console.log("modo prueba: ábrela en Obsidian y mira cuál de las tres se ve.");
} else {
  console.log(`iframe en modo "${modo}", alto ${alto}px`);
  if (!cuerpoRuta) console.log("SIN EXPLICACIÓN: la nota lleva las secciones marcadas. Rellénalas antes de entregar.");
}
