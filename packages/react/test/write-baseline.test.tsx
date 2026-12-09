import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { it } from "vitest";
import { STARTER_MATRIX } from "./starter-matrix.js";

it.runIf(process.env.WRITE_BASELINE === "1")("writes the baseline", () => {
  const out: Record<string, string[]> = {};
  for (const [k, el] of Object.entries(STARTER_MATRIX)) out[k] = [...renderToStaticMarkup(el).matchAll(/class="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
  fs.writeFileSync(path.join(__dirname, "fixtures/starter-classes.json"), JSON.stringify(out, null, 1) + "\n");
});
