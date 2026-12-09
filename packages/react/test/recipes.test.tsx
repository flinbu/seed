import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RECIPES as TOKEN_RECIPES } from "@flinbu/seed-tokens";
import { Badge, Button, Card, Input, Select, SelectTrigger, Tabs, TabsList, TabsTrigger, Textarea } from "../src/index.js";
import { STARTER_MATRIX } from "./starter-matrix.js";
import { utilitiesCss } from "./css-of.js";
import { rulesOf, type Rule } from "./css-rules.js";

const require = createRequire(import.meta.url);
const fixtures = path.join(__dirname, "fixtures");
const classLists = (el: React.ReactElement) => [...renderToStaticMarkup(el).matchAll(/class="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const tokensOf = (lists: string[]) => lists.flatMap((s) => s.split(/\s+/)).filter(Boolean);

/* Seed's default value of every token (tokens.css :root and Light, plus tailwind.css's --seed-* aliases). Rules are compared
   with each var() resolved to that value, so a class that now reads a new token (--border-weight, --focus-width,
   --radius-container, --field-focus…) compares by what it draws, not by its name. A token missing here stays as written. */
const tokensDist = path.join(path.dirname(require.resolve("@flinbu/seed-tokens/package.json")), "dist");
const defaultsFor = (mode: "light" | "dark") => {
  const map = new Map<string, string>();
  const read = (css: string, head: RegExp) => {
    for (const m of css.matchAll(new RegExp(head.source + "\\s*\\{([^}]*)\\}", "g"))) for (const d of m[1].matchAll(/--([\w-]+):\s*([^;]+);/g)) map.set(d[1], d[2].trim());
  };
  const tokens = fs.readFileSync(path.join(tokensDist, "tokens.css"), "utf8");
  read(tokens, /(?:^|\n):root/);
  read(tokens, mode === "light" ? /:root,\n\[data-theme="light"\]/ : /\n\[data-theme="dark"\]/);
  read(tokens, /:root,\n\[data-brand\],\n\[data-theme\]/);
  read(fs.readFileSync(path.join(tokensDist, "tailwind.css"), "utf8"), /:root,\n\[data-brand\],\n\[data-theme\]/);
  return map;
};
const DEFAULTS_BY_MODE = { light: defaultsFor("light"), dark: defaultsFor("dark") };
let DEFAULTS = DEFAULTS_BY_MODE.light;
function resolveVars(v: string, depth = 0): string {
  if (depth > 12) return v;
  let out = "", i = 0;
  for (;;) {
    const at = v.indexOf("var(", i);
    if (at < 0) return out + v.slice(i);
    let j = at + 4, open = 1;
    while (j < v.length && open) { if (v[j] === "(") open++; else if (v[j] === ")") open--; j++; }
    const inner = v.slice(at + 4, j - 1);
    const comma = inner.indexOf(",");
    const name = (comma < 0 ? inner : inner.slice(0, comma)).trim().replace(/^--/, "");
    const fallback = comma < 0 ? null : inner.slice(comma + 1).trim();
    const known = DEFAULTS.get(name);
    out += v.slice(i, at) + (known != null ? resolveVars(known, depth + 1) : fallback != null && !name.startsWith("tw-") ? resolveVars(fallback, depth + 1) : `var(${inner})`);
    i = j;
  }
}
const norm = (s: string) => resolveVars(s).replace(/\s+/g, " ");
const RECIPE = /data-seed-recipes|data-recipe/;

/** What an element's classes do with no recipe chosen: each declaration with the state it applies in. */
function effect(classes: string[], rules: Rule[]): string[] {
  const by = new Map<string, Rule[]>();
  for (const r of rules) by.set(r.cls, [...(by.get(r.cls) ?? []), r]);
  return classes.flatMap((c) => (by.get(c) ?? []).filter((r) => !RECIPE.test(r.context)).flatMap((r) => r.decls.map((d) => norm(`${r.context} => ${d}`)))).sort();
}

describe("recipes leave Seed's own look alone", () => {
  for (const mode of ["light", "dark"] as const) it(`every starter renders the same CSS as before recipes, with no recipe chosen (${mode} values)`, async () => {
    DEFAULTS = DEFAULTS_BY_MODE[mode];
    const before = JSON.parse(fs.readFileSync(path.join(fixtures, "starter-classes.json"), "utf8")) as Record<string, string[]>;
    const beforeRules = rulesOf(fs.readFileSync(path.join(fixtures, "starter-classes.css"), "utf8"));
    const now = Object.fromEntries(Object.entries(STARTER_MATRIX).map(([k, el]) => [k, classLists(el)]));
    const nowRules = rulesOf(await utilitiesCss([...new Set(Object.values(now).flatMap(tokensOf))]));
    expect(Object.keys(now)).toEqual(Object.keys(before));
    for (const k of Object.keys(before)) {
      expect(now[k].length, k).toBe(before[k].length);
      before[k].forEach((cls, i) => expect(effect(tokensOf([cls]), beforeRules).length, `${k}, element ${i + 1} has styles`).toBeGreaterThan(0));
      before[k].forEach((cls, i) => expect(effect(tokensOf([now[k][i]]), nowRules), `${k}, element ${i + 1}`).toEqual(effect(tokensOf([cls]), beforeRules)));
    }
    DEFAULTS = DEFAULTS_BY_MODE.light;
  });
  it("every recipe class sits behind its recipe's variant", async () => {
    const all = [...new Set(Object.values(STARTER_MATRIX).flatMap((el) => tokensOf(classLists(el))))];
    const recipeClasses = all.filter((c) => new RegExp(`^(${Object.keys(TOKEN_RECIPES).join("|")})-[a-z]+:`).test(c));
    expect(recipeClasses.length).toBeGreaterThan(40);
    const rules = rulesOf(await utilitiesCss(recipeClasses));
    const unscoped = rules.filter((r) => recipeClasses.includes(r.cls) && !RECIPE.test(r.context));
    expect(unscoped.map((r) => r.cls)).toEqual([]);
    // Every recipe class builds CSS: none is a typo Tailwind skips.
    const built = new Set(rules.map((r) => r.cls));
    expect(recipeClasses.filter((c) => !built.has(c))).toEqual([]);
  });
});

describe("picking a recipe", () => {
  it("the recipe prop sets data-recipe on the element that carries the classes", () => {
    const html = renderToStaticMarkup(<div>
      <Button recipe="tactile">Send</Button><Input recipe="filled" /><Textarea recipe="underlined" /><Badge recipe="square">New</Badge><Card recipe="raised">x</Card>
      <Select><SelectTrigger recipe="filled" placeholder="Pick" /></Select>
      <Tabs defaultValue="a"><TabsList variant="segmented"><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>
    </div>);
    for (const r of ["tactile", "filled", "underlined", "square", "raised", "segmented"]) expect(html).toContain(`data-recipe="${r}"`);
    expect(html.match(/<button[^>]*data-recipe="tactile"[^>]*class="[^"]*button-tactile:shadow-lip-primary/)).toBeTruthy();
  });
  it("no recipe prop, no data-recipe: the root decides", () => {
    expect(renderToStaticMarkup(<Button>Send</Button>)).not.toContain("data-recipe");
    expect(renderToStaticMarkup(<Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>)).not.toContain("data-recipe");
  });
  it("the variants match a theme root or the instance, and an instance with its own recipe ignores the root", async () => {
    const css = await utilitiesCss(["button-tactile:shadow-lip-primary"]);
    expect(css).toContain(':where([data-seed-recipes~="button:tactile"] :not([data-recipe]), [data-recipe="tactile"])');
  });
  it("tactile: the lip, a press that sinks by its height, and a dim instead of a move with reduced motion", async () => {
    const tokens = tokensOf(classLists(<Button>Send</Button>));
    const rules = rulesOf(await utilitiesCss(tokens)).filter((r) => RECIPE.test(r.context));
    const has = (ctx: RegExp, decl: RegExp) => rules.some((r) => ctx.test(r.context) && r.decls.some((d) => decl.test(d)));
    expect(has(/^:where/, /--tw-shadow: var\(--lip-primary\)/)).toBe(true);
    expect(has(/prefers-reduced-motion: no-preference.*:active/, /--tw-translate-y: var\(--lip-height\)/)).toBe(true);
    expect(has(/prefers-reduced-motion: reduce.*:active/, /brightness\(90%\)/)).toBe(true);
    expect(has(/prefers-reduced-motion: reduce/, /translate/)).toBe(false);
    expect(has(/^:where/, /margin-bottom: var\(--lip-height\)/)).toBe(true);
    expect(has(/:focus-visible/, /--tw-shadow: var\(--lip-primary\), var\(--button-focus-primary\)/)).toBe(true);
  });
  it("tactile: a pressed button keeps its hit area, and a disabled or loading one doesn't sink", async () => {
    const tokens = tokensOf(classLists(<Button loading>Send</Button>));
    expect(renderToStaticMarkup(<Button loading>Send</Button>)).toContain('aria-disabled="true"');
    const rules = rulesOf(await utilitiesCss(tokens)).filter((r) => RECIPE.test(r.context));
    const sink = rules.filter((r) => r.decls.some((d) => /--tw-translate-y: var\(--lip-height\)/.test(d)));
    expect(sink.length).toBeGreaterThan(0);
    for (const r of sink) expect(r.context).toMatch(/:active.*:not\(\*:disabled\)|:active/), expect(r.context).toMatch(/aria-disabled/);
    const before = rules.filter((r) => /::before/.test(r.context) && /:active/.test(r.context) && /aria-disabled/.test(r.context));
    const decls = before.flatMap((r) => r.decls).join("; ");
    expect(decls).toMatch(/position: absolute/);
    expect(decls).toMatch(/bottom: 100%/);
    expect(decls).toMatch(/height: var\(--lip-height\)/);
  });
  it("ghost and link buttons stay flat in tactile", () => {
    for (const v of ["ghost", "link"] as const) expect(tokensOf(classLists(<Button variant={v}>x</Button>)).some((c) => c.startsWith("button-tactile:shadow"))).toBe(false);
  });
});
