import fs from "node:fs";
import path from "node:path";
import { it } from "vitest";
import { utilitiesCss } from "./css-of.js";

it.runIf(process.env.WRITE_BASELINE === "1")("writes the baseline CSS", async () => {
  const classes = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/starter-classes.json"), "utf8")) as Record<string, string[]>;
  const all = [...new Set(Object.values(classes).flat().flatMap((s) => s.split(/\s+/)).filter(Boolean))].sort();
  fs.writeFileSync(path.join(__dirname, "fixtures/starter-classes.css"), await utilitiesCss(all));
});
