import fs from "node:fs";
import path from "node:path";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge, Button, Card, Input, Select, SelectTrigger, Tabs, TabsList, TabsTrigger, Textarea } from "../src/index.js";
import { STARTER_MATRIX } from "./starter-matrix.js";
import { utilitiesCss } from "./css-of.js";
import { rulesOf, type Rule } from "./css-rules.js";

const fixtures = path.join(__dirname, "fixtures");
const classLists = (el: React.ReactElement) => [...renderToStaticMarkup(el).matchAll(/class="([^"]*)"/g)].map((m) => m[1].replace(/&amp;/g, "&"));
const tokensOf = (lists: string[]) => lists.flatMap((s) => s.split(/\s+/)).filter(Boolean);

/* New variables whose defaults are the values the old classes wrote, and renamed radii that point at the same size. */
const SAME = [
  [/var\(--border-weight\)/g, "1px"], [/var\(--focus-width\)/g, "2px"], [/var\(--focus-offset\)/g, "2px"],
  [/--seed-radius-container/g, "--seed-radius-xl"], [/--seed-radius-overlay/g, "--seed-radius-2xl"],
] as const;
const norm = (s: string) => SAME.reduce((a, [re, to]) => a.replace(re, to), s);
const RECIPE = /data-seed-recipes|data-recipe/;

/** What an element's classes do with no recipe chosen: each declaration with the state it applies in. */
function effect(classes: string[], rules: Rule[]): string[] {
  const by = new Map<string, Rule[]>();
  for (const r of rules) by.set(r.cls, [...(by.get(r.cls) ?? []), r]);
  return classes.flatMap((c) => (by.get(c) ?? []).filter((r) => !RECIPE.test(r.context)).flatMap((r) => r.decls.map((d) => norm(`${r.context} => ${d}`)))).sort();
}

describe("recipes leave Seed's own look alone", () => {
  it("every starter renders the same CSS as before recipes, with no recipe chosen", async () => {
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
  });
  it("every recipe class sits behind its recipe's variant", async () => {
    const all = [...new Set(Object.values(STARTER_MATRIX).flatMap((el) => tokensOf(classLists(el))))];
    const recipeClasses = all.filter((c) => /^(button|input|tabs|badge|card)-[a-z]+:/.test(c));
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
  it("ghost and link buttons stay flat in tactile", () => {
    for (const v of ["ghost", "link"] as const) expect(tokensOf(classLists(<Button variant={v}>x</Button>)).some((c) => c.startsWith("button-tactile:shadow"))).toBe(false);
  });
});
