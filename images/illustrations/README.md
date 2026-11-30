# Illustrations

Drop your drawings in this folder, then point the matching slot at the file in
`lib/illustrations.json`. Any slot set to `null` shows a dashed placeholder.

```json
{ "home-doodle": "me-doodle.png" }
```

| Slot | Where it shows | Shape |
| --- | --- | --- |
| `home-doodle` | Small round doodle overlapping your photo on the home page | square, transparent PNG, ~300×300 |
| `markets-break`, `language-recommender`, `scheduler`, `art-reference-search`, `finance-rag` | Project art on Home and Projects | 4:3, ~1200×900 |
| `sketchbook`, `interests` | Illustration & interests tab | 4:3 |
| `puzzle-1`, `game-1` | Puzzles & games tab | 4:3 |
| `walk-language-recommender-1` | Step 1 of the language recommender walkthrough | 4:3 |

New project? Add a slot name here and set `"illustration": "<slot>"` on the project in `lib/projects.json`.
