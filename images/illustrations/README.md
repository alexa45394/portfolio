# Your art

Put files in this folder, then name them in `lib/illustrations.json`. A slot
set to `null` (or `[]`) shows nothing on alexamaxon.com, and a labelled dashed
box on previews and with `?draft` on the end of any URL.

```json
{ "name-handwriting": "name.png", "click-stamps": ["star.png", "curl.png"] }
```

## The landing card

| Slot | What it is | Export from Procreate |
| --- | --- | --- |
| `name-handwriting` | Your name writing itself on the landing card | Animated PNG, transparent, One Shot, about 1 s |
| `name-handwriting-still` | The finished name, used at the top of every inner page and on later visits | PNG, transparent |
| `pointer` | The one game pointer that moves next to the hovered menu word | PNG, transparent, about 48×48 |
| `crane` | The little red-crowned crane that flies across the paper. Facing right; the site flips it for the other direction | Animated PNG, transparent, looping wingbeat, about 240 px wide |
| `town` | The little town beside the menu. The cranes circle the spot where the tower is, so keep a tall building near the middle | PNG, transparent, about 720×920 |
| `click-stamps` | A list of small ornaments, one pressed into the paper at random on each click | PNG, transparent, about 64×64. Draw them in one colour; for night, light lines read best |
| `doodle` | Your little doodle of yourself under the menu | Animated PNG, transparent, looping |

## Project art

| Slot | Where it shows |
| --- | --- |
| `markets-break`, `language-recommender`, `scheduler`, `art-reference-search`, `finance-rag` | Beside each data science project in the Répertoire, 4:3 |
| `sketchbook`, `interests`, `puzzle-1`, `game-1` | Beside each entry on Curiosities, 4:3 |
| `walk-language-recommender-1` | Step 1 of the language recommender walkthrough |

New project? Add a slot here and set `"illustration": "<slot>"` on it in `lib/projects.json`.
Unfinished projects marked `"draft": true` stay hidden on the live site.
