# Your art

Put files in this folder, then name them in `lib/illustrations.json`. A slot
set to `null` (or `[]`) shows nothing on alexamaxon.com, and a labelled dashed
box on previews and with `?draft` on the end of any URL.

```json
{ "name-handwriting": "name.png", "splashes": ["splash1.png", "splash2.png"] }
```

## The intro and the ink

| Slot | What it is | Export from Procreate |
| --- | --- | --- |
| `intro-video` | Your filmed ink drops for the landing page. Replaces the stand-in drops. White paper disappears into the page (multiply blend) | MP4, 1920×1080, about 1.5 s, under 3 MB |
| `name-handwriting` | Your name writing itself on the landing page | Animated PNG, transparent, One Shot |
| `name-handwriting-still` | The finished name, used at the top of every inner page and when the intro is skipped | PNG, transparent |
| `pointer` | The one game pointer that moves next to the hovered menu word | PNG, transparent, about 48×48 |
| `brush-cursor` | The mouse cursor over the menu. Put the bristle tip in the top-left corner | PNG, transparent, 32×32 or 64×64 |
| `splashes` | A list of 4 to 6 splashes, used at random when someone clicks the paper | PNG or Animated PNG, transparent, about 400×400 |
| `ink-flood` | The full-screen ink that fills the page when a menu word is picked | MP4, 1920×1080, about 1 s |
| `doodle` | Your little doodle of yourself under the menu | Animated PNG, transparent, looping |

## Project art

| Slot | Where it shows |
| --- | --- |
| `markets-break`, `language-recommender`, `scheduler`, `art-reference-search`, `finance-rag` | Beside each project in the Répertoire, 4:3 |
| `sketchbook`, `interests`, `puzzle-1`, `game-1` | Illustration & interests, Puzzles & games |
| `walk-language-recommender-1` | Step 1 of the language recommender walkthrough |

New project? Add a slot here and set `"illustration": "<slot>"` on it in `lib/projects.json`.
Unfinished projects marked `"draft": true` stay hidden on the live site.
