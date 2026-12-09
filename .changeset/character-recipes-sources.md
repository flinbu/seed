---
"@flinbu/seed-tokens": minor
"@flinbu/seed": minor
---

Character and recipes. New Character tokens (border weights, focus width, offset and ring width, lip height and lip colors, lip highlight, sunken shade, container and overlay radii) with Light and Dark values; Seed's own values are the defaults, so nothing changes until a theme picks something else. `createTheme()` and `seed theme` take `surface`, `borders`, `focus`, `motion`, `lip`, `shape` and `recipes`, and return `recipes` and `recipeAttribute`. Recipes give Button (solid, tactile), Input, Textarea and Select (outlined, filled, underlined), Tabs (line, pill, segmented), Badge (rounded, pill, square) and Card (outlined, bordered, raised) a few looks, picked on the theme root with `data-seed-recipes` (or `ThemeProvider recipes`) or per instance with `recipe`. New `@flinbu/seed/sources`: the 12 starters as single self-contained files with recipes baked in (`getSource`, `getSpec`, `getSources`), plus `dist/sources/<Name>.tsx` and `specs.json`.

A section with its own `data-theme` inside another mode (a Dark panel on a Light page) now gets its own mode's focus rings and shadows: tokens.css and createTheme declare the shadows that read mode tokens again on `[data-theme]` and `[data-brand]`.
