# Anything — un vault para aprender cualquier cosa

Un vault de Obsidian preparado para estudiar con un agente de IA (Claude Code, Codex o cualquier otro que lea `AGENTS.md`). Traes una curiosidad —un video, un enlace, una pregunta suelta— la estudian los dos, y el agente la convierte en una nota que sigue unas convenciones fijas.

No es un sistema de productividad ni una plantilla de Zettelkasten. Es un conjunto de reglas escritas para el agente, en `CLAUDE.md`, que definen cómo debe explicarte las cosas y cómo debe escribir las notas.

## La idea que sostiene todo: curiosidad ≠ ruta

Es lo único que hay que entender antes de empezar. Meter las dos cosas en el mismo sitio es lo que arruina un vault personal: o le pones tanta ceremonia a una curiosidad que nunca la escribes, o dejas un estudio largo como notas sueltas y se pierde.

|  | Curiosidad | Ruta |
|---|---|---|
| Qué es | Vi algo, me lo pregunté, quiero entenderlo y ya | Algo a lo que le voy a dedicar semanas |
| Dónde vive | `Notas/`, plano, sin carpeta propia | `Rutas/<Tema>/` con su MOC |
| Cómo empieza | Por defecto, **todo empieza aquí** | Solo cuando tú lo pidas explícitamente |

`Notas/` no tiene subcarpetas a propósito. La organización vive en los tags y en los enlaces, no en el árbol de archivos.

## Arranque

1. **Instala [Obsidian](https://obsidian.md)** y abre esta carpeta con *Open folder as vault*.
2. Obsidian avisará de que el vault trae plugins de la comunidad. Acéptalo y deja que instale los cinco de la lista. Reinicia después.
3. **Ya está.** La carpeta de adjuntos, la de plantillas y las consultas JavaScript de Dataview vienen configuradas.

Abre `Mapa.md` para comprobar que funciona: seis consultas de Dataview que deben renderizar vacías, sin errores.

### Los plugins

| Plugin | Para qué | |
|---|---|---|
| [Dataview](https://github.com/blacksmithgu/obsidian-dataview) | `Mapa.md` y los artefactos interactivos | obligatorio |
| [Templater](https://github.com/SilentVoid13/Templater) | la fecha automática de las plantillas | obligatorio |
| [Excalidraw](https://github.com/zsviczian/obsidian-excalidraw-plugin) | dibujos | obligatorio |
| [TikZJax](https://github.com/artisticat1/obsidian-tikzjax) | circuitos, gráficas, geometría | obligatorio |
| [LaTeX Suite](https://github.com/artisticat1/obsidian-latex-suite) | atajos al escribir fórmulas | recomendado |

Mermaid y las fórmulas con `$…$` son nativos de Obsidian, no necesitan nada.

## Cómo se usa

Abres el agente en la carpeta del vault y le hablas normal. Él lee `CLAUDE.md` al arrancar y ya sabe el resto.

```
> Estaba viendo un video sobre por qué el pan de masa madre sabe ácido
> y no entendí lo de las bacterias lácticas. Explícame eso.
```

A partir de ahí: te lo explica, te pregunta de dónde salió la curiosidad (el campo `origen`), decide contigo cuánto hay que profundizar, y escribe `Notas/Por que la masa madre sabe acida.md` con su frontmatter, sus enlaces a lo que ya tengas y dos o tres preguntas de repaso al final.

Tres detalles que conviene saber desde el principio, porque cambian bastante el resultado:

- **`profundidad`** decide cuánto entra el agente: `panorama` (media página, para dejar de picar), `funcional` (por defecto: el porqué, el cómo, un ejemplo) o `profundo` (mecanismo real, casos borde, lo que aún se discute).
- **`repaso`** es una fecha en el frontmatter, y es lo único que te va a hacer volver a una nota. `Mapa.md` lista lo vencido. Deliberadamente flojo: una nota sin `repaso` es una decisión válida, no un olvido.
- **Las preguntas de repaso se responden dentro de la nota**, y el agente te corrige en el chat.

El detalle completo —el frontmatter entero, cuándo usar cada motor visual, las reglas de LaTeX, qué no debe hacer el agente— está en [`CLAUDE.md`](CLAUDE.md). Está escrito para que lo lea él, pero se lee bien.

## Las skills

`.claude/skills/` y `.agents/skills/` traen dos capacidades extra, ya instaladas:

- **`excalidraw-obsidian`** — el agente dibuja esquemas a mano alzada y los deja embebidos en la nota.
- **`threejs-3d`** — genera escenas 3D interactivas en un `.html` autocontenido, para cuando la tercera dimensión *es* la información: un mecanismo, una superficie sobre dos variables, algo que hay que girar para entender.

Están duplicadas en las dos carpetas a propósito. El formato `SKILL.md` es un [estándar abierto](https://agentskills.io/specification) que leen Claude Code, Codex, Cursor y otros, pero cada agente las busca en su propia carpeta. Si el tuyo mira en otro sitio, copia una de las dos ahí; el contenido es idéntico.

## Opcional: videos

`CLAUDE.md` menciona [HyperFrames](https://www.npmjs.com/package/hyperframes) para explicaciones en video. No hace falta para nada de lo anterior. Si lo quieres: `npm i -g hyperframes`, y los proyectos van **fuera del vault** (`../Anything-Media/`) porque `node_modules/` dentro degrada la búsqueda y el arranque de Obsidian.

Si no lo instalas, borra esa sección de `CLAUDE.md` para que el agente no te la ofrezca.

## Qué vas a querer cambiar

`CLAUDE.md` está escrito en primera persona por alguien concreto y con sus manías. Eso es una virtud del formato, no un descuido: las reglas vagas no cambian el comportamiento de un agente. Adáptalo.

Lo primero que suele tocarse:

- **El idioma.** Todo está en español; si trabajas en otro, cámbialo en la sección *Idioma*.
- **El principio rector** (*lo mínimo que me haga entender*). Si prefieres notas exhaustivas, es la sección que hay que reescribir — manda sobre todas las demás.
- **La regla de que la explicación va en la nota y no en el chat.** Es agresiva a propósito y a mucha gente no le gusta.

Si cambias `CLAUDE.md`, cambia también `AGENTS.md`: son el mismo contenido para agentes distintos y se desincronizan solos.

## Licencia

MIT. Ver [`LICENSE`](LICENSE), que incluye la atribución del material de terceros que llevan las skills.
