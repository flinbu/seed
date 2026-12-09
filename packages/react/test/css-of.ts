import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { compile } from "tailwindcss";

const require = createRequire(import.meta.url);
const tw = path.dirname(require.resolve("tailwindcss/package.json"));
const tokensDist = path.join(path.dirname(require.resolve("@flinbu/seed-tokens/package.json")), "dist");

/** Compiles class names with Tailwind v4 and Seed's theme (and recipe variants), utilities only. */
export async function utilitiesCss(candidates: string[]): Promise<string> {
  const c = await compile(`@import "tailwindcss/theme.css" layer(theme);\n@import "./tailwind.css";\n@import "tailwindcss/utilities.css" layer(utilities);\n`, {
    base: tokensDist,
    loadStylesheet: async (id: string, base: string) => {
      const p = id.startsWith("tailwindcss/") ? path.join(tw, id.slice("tailwindcss/".length)) : path.resolve(base, id);
      return { path: p, base: path.dirname(p), content: fs.readFileSync(p, "utf8") };
    },
  });
  const css = c.build(candidates);
  // Only the utilities: drop the imported token, font and base layers.
  const i = css.indexOf("@layer utilities");
  return i < 0 ? "" : css.slice(i);
}
