import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { RECIPES as TOKEN_RECIPES } from "@flinbu/seed-tokens";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import { DEFAULT_RECIPES, RECIPES, SOURCE_NAMES, bakeRecipes, getSource, getSpec, getSources, type Recipes, type SourceName } from "../src/sources/index.js";
import { RAW_SOURCES } from "../src/sources/generated.js";
import { STARTER_MATRIX, starterMatrix } from "./starter-matrix.js";
import { utilitiesCss } from "./css-of.js";
import { rulesOf } from "./css-rules.js";

const ALLOWED = ["react", "react-dom", "radix-ui", "class-variance-authority", "clsx", "tailwind-merge", "lucide-react"];
const dir = path.join(__dirname, ".sources");
const COMPONENTS = Object.keys(TOKEN_RECIPES).join("|");
const OTHER_RECIPES = Object.values(TOKEN_RECIPES).flatMap((l) => l.slice(1)).join("|");
const RECIPE_CLASS = new RegExp(`^(${COMPONENTS})-[a-z]+:`);

/** Every recipe of every component once, Seed's own included: one bake per recipe. */
const BAKES: { label: string; recipes: Partial<Recipes> }[] = [
  { label: "default", recipes: {} },
  ...(Object.keys(RECIPES) as (keyof Recipes)[]).flatMap((c) => RECIPES[c].slice(1).map((r) => ({ label: `${c}-${r}`, recipes: { [c]: r } as Partial<Recipes> }))),
];
const fileOf = (label: string, name: string) => path.join(dir, label, `${name}.tsx`);

beforeAll(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  for (const b of BAKES) {
    fs.mkdirSync(path.join(dir, b.label), { recursive: true });
    for (const name of SOURCE_NAMES) fs.writeFileSync(fileOf(b.label, name), getSource(name, { recipes: b.recipes }));
  }
});

/** Class names in a file's string literals. */
function classStrings(code: string): string[] {
  const out: string[] = [];
  const sf = ts.createSourceFile("x.tsx", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const walk = (n: ts.Node) => {
    if (ts.isLiteralTypeNode(n)) return; // "solid" | "tactile" are names, not classes
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
    if (ts.isTemplateExpression(n)) { out.push(n.head.text); for (const s of n.templateSpans) out.push(s.literal.text); }
    ts.forEachChild(n, walk);
  };
  walk(sf);
  return out;
}

describe("single-file sources", () => {
  it("there are the 12 starters", () => {
    expect(SOURCE_NAMES).toEqual(["Button", "Input", "Textarea", "Select", "Checkbox", "Radio", "Switch", "Badge", "Avatar", "Card", "Tabs", "Dialog"]);
  });

  it("each one imports only react, react-dom, radix-ui, cva, clsx, tailwind-merge and lucide-react", () => {
    for (const name of SOURCE_NAMES) {
      const sf = ts.createSourceFile("x.tsx", getSource(name), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const specs = sf.statements.filter(ts.isImportDeclaration).map((i) => (i.moduleSpecifier as ts.StringLiteral).text);
      expect(specs.filter((s) => !ALLOWED.includes(s)), name).toEqual([]);
      expect(sf.statements.some((s) => ts.isExportDeclaration(s) && s.moduleSpecifier), `${name} re-exports`).toBe(false);
    }
  });

  it("each bake compiles on its own with strict TypeScript", () => {
    const files = BAKES.flatMap((b) => SOURCE_NAMES.map((n) => fileOf(b.label, n)));
    const prog = ts.createProgram(files, {
      strict: true, noEmit: true, jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022, lib: ["lib.es2022.d.ts", "lib.dom.d.ts"], skipLibCheck: true, isolatedModules: true, types: [],
      noUnusedLocals: false,
    });
    const diags = ts.getPreEmitDiagnostics(prog).map((d) => `${d.file ? path.relative(dir, d.file.fileName) : ""}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`);
    expect(diags).toEqual([]);
  }, 120_000);

  it("a bake has one look: no recipe variants, no recipe prop, no data-recipe", () => {
    for (const b of BAKES) for (const name of SOURCE_NAMES) {
      const code = getSource(name, { recipes: b.recipes });
      expect(code, `${b.label} ${name}`).not.toMatch(new RegExp(`\\b(${COMPONENTS})-(${OTHER_RECIPES}):`));
      expect(code, `${b.label} ${name}`).not.toMatch(/recipeAttr|data-recipe|recipe\?:/);
    }
  });

  it("uses only tokens: no raw colors or sizes, no palette classes", () => {
    const PALETTE = /(^|[\s:])(bg|text|border|outline|ring|fill|stroke)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|brand)-\d{2,3}\b/;
    const RAW = /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|\d+(\.\d+)?(px|rem|em|vh|vw)\b/i;
    for (const b of BAKES) for (const name of SOURCE_NAMES) {
      const bad: string[] = [];
      for (const s of classStrings(getSource(name, { recipes: b.recipes }))) for (const c of s.split(/\s+/)) {
        const arb = /\[([^\]]+)\]|\((--[^)]+)\)/.exec(c);
        const v = arb ? (arb[1] ?? arb[2]).replace(/var\(--[\w-]+\)/g, "").replace(/--[\w-]+/g, "") : "";
        if ((arb && RAW.test(v)) || PALETTE.test(" " + c)) bad.push(c);
      }
      expect(bad, `${b.label} ${name}`).toEqual([]);
    }
  });

  it("every class a bake writes builds CSS with Seed's Tailwind theme", async () => {
    const all = new Set<string>();
    for (const b of BAKES) for (const name of SOURCE_NAMES) for (const s of classStrings(getSource(name, { recipes: b.recipes }))) for (const c of s.split(/\s+/)) if (/^[!a-z-[]/i.test(c) && /[a-z]/.test(c) && !/\s/.test(c)) all.add(c);
    // Strings that aren't classes: element names, prop values, aria values, data attributes, imports, words.
    const candidates = [...all].filter((c) => /[-:[(]/.test(c) || /^(flex|grid|block|hidden|relative|absolute|fixed|sticky|inline|truncate|group|peer|border|rounded|shadow|underline|uppercase|italic|grow|shrink|transition|outline|sr-only|isolate|contents)$/.test(c));
    const built = new Set(rulesOf(await utilitiesCss(candidates)).map((r) => r.cls));
    const MARKERS = new Set(["group", "peer"]);
    const notClasses = (c: string) => /^(aria|data|use|react|radix|class-variance|tailwind|seed-field|lucide)-/.test(c) || /^--/.test(c) || /^[a-z]+-[a-z]+$/.test(c) && !built.has(c) && !/^(bg|text|border|rounded|shadow|ring|outline|font|gap|p|px|py|m|mx|my|h|w|size|min|max|items|justify|self|place|leading|tracking|whitespace|select|cursor|pointer|inline|object|overflow|z|opacity|fill|stroke|ease|duration|animate|label|body|mono|title|heading|display|caption|reading)-/.test(c);
    // Id pieces like `${id}-desc` and "seed-checkbox-" aren't classes either.
    const missing = candidates.filter((c) => !built.has(c) && !MARKERS.has(c) && !notClasses(c) && !/^-|-$/.test(c));
    expect(missing).toEqual([]);
  }, 60_000);

  it("Seed's own bake draws the starters exactly as the package does, recipe classes aside", async () => {
    const mods = await Promise.all(SOURCE_NAMES.map((n) => import(/* @vite-ignore */ fileOf("default", n))));
    const kit = Object.assign({}, ...mods);
    const fromSources = starterMatrix(kit);
    const strip = (html: string) => html.replace(/ data-recipe="[^"]*"/g, "").replace(/class="([^"]*)"/g, (_m, c: string) => `class="${c.replace(/&amp;/g, "&").split(/\s+/).filter((t) => t && !RECIPE_CLASS.test(t)).join(" ")}"`);
    for (const [k, el] of Object.entries(STARTER_MATRIX)) expect(strip(renderToStaticMarkup(fromSources[k])), k).toBe(strip(renderToStaticMarkup(el)));
  });

  it("a recipe bake draws that recipe's classes without their variant", async () => {
    const { Button } = await import(/* @vite-ignore */ fileOf("button-tactile", "Button"));
    const html = renderToStaticMarkup(<Button variant="secondary">Send</Button>);
    expect(html).toContain("shadow-lip-secondary");
    expect(html).toContain("mb-(--lip-height)");
    expect(html).not.toContain("shadow-elevation-raised"); // tailwind-merge keeps the recipe's shadow over the base one
    const { TabsList } = await import(/* @vite-ignore */ fileOf("tabs-segmented", "Tabs"));
    const { Tabs, TabsTrigger } = await import(/* @vite-ignore */ fileOf("tabs-segmented", "Tabs"));
    const tabs = renderToStaticMarkup(<Tabs defaultValue="a"><TabsList><TabsTrigger value="a">A</TabsTrigger></TabsList></Tabs>);
    expect(tabs).toContain("border-primary");
    expect(tabs).not.toContain("gap-lg");
  });

  it("bakeRecipes refuses recipes that don't exist", () => {
    expect(() => bakeRecipes("", { button: "glass" as never })).toThrow(/isn't a button recipe/);
    expect(() => bakeRecipes("", { toast: "x" } as never)).toThrow(/no recipes for "toast"/);
    expect(() => getSource("Toast" as SourceName)).toThrow(/no source for "Toast"/);
  });

  it("raw sources carry every recipe, and the default bake equals no options", () => {
    expect(RAW_SOURCES.Button).toContain("button-tactile:shadow-lip-primary");
    expect(getSource("Button")).toBe(getSource("Button", { recipes: { ...DEFAULT_RECIPES } }));
    expect(getSource("Tabs", { recipes: { tabs: "pill" } })).toMatch(/^\/\/ Recipes: tabs pill\.$/m);
    expect(getSource("Dialog", { recipes: { button: "tactile" } })).toContain("shadow-lip-primary");
  });
});

describe("specs", () => {
  it("each spec has Fenly's shape and names props that the code declares", () => {
    for (const { name, code, spec } of getSources()) {
      expect(spec.summary, name).not.toBe("");
      expect(spec.props.length, name).toBeGreaterThan(0);
      expect(spec.accessibility.length, name).toBeGreaterThan(0);
      for (const p of spec.props) {
        expect(typeof p.type, `${name}.${p.name}`).toBe("string");
        expect(p.description.length, `${name}.${p.name}`).toBeGreaterThan(0);
      }
      for (const t of spec.tokens) expect(code, `${name} token ${t}`).toContain(t);
      expect(spec.anatomy.length, name).toBeGreaterThan(0);
    }
  });
  it("Fenly's starters' required props are there", () => {
    const has = (n: SourceName, ...props: string[]) => expect(getSpec(n).props.map((p) => p.name), n).toEqual(expect.arrayContaining(props));
    has("Button", "variant", "size", "disabled", "loading");
    has("Input", "size", "invalid", "disabled", "placeholder");
    has("Textarea", "rows", "invalid", "disabled");
    has("Select", "value", "onValueChange", "disabled");
    has("Checkbox", "checked", "onCheckedChange", "disabled");
    has("Switch", "checked", "onCheckedChange", "disabled");
    has("Tabs", "value", "onValueChange");
    has("Dialog", "open", "onOpenChange");
  });
  it("variants come from the props' named values, defaults from the code", () => {
    const b = getSpec("Button");
    expect(b.variants.map((v) => v.name)).toEqual(["Primary", "Secondary", "Tertiary", "Ghost", "Destructive", "Success", "Link", "Small", "Medium", "Large"]);
    expect(b.props.find((p) => p.name === "size")?.default).toBe('"md"');
    expect(b.states).toEqual(expect.arrayContaining(["hover", "focus", "disabled", "loading"]));
  });
  it("a recipe's spec lists that recipe's tokens", () => {
    expect(getSpec("Button").tokens).not.toContain("shadow-lip-primary");
    expect(getSpec("Button", { recipes: { button: "tactile" } }).tokens).toContain("shadow-lip-primary");
    expect(getSpec("Button", { recipes: { button: "tactile" } }).recipes).toEqual({ button: "tactile" });
  });
  it("the spec never offers the recipe prop: a file has one look", () => {
    for (const name of SOURCE_NAMES) expect(getSpec(name).props.map((p) => p.name), name).not.toContain("recipe");
  });
});

describe("copied files", () => {
  it("carry Seed's MIT notice and nothing about recipes they don't use", () => {
    for (const b of BAKES) for (const name of SOURCE_NAMES) {
      const code = getSource(name, { recipes: b.recipes });
      expect(code, name).toMatch(/^\/\/ Copyright \(c\) \d{4} Felipe Linares$/m);
      expect(code, name).toContain("// Licensed under the MIT License: keep this notice in copies. https://github.com/flinbu/seed");
      expect(code, `${b.label} ${name}`).not.toMatch(/Recipes \(Character\)|export type \w+Recipe\b/);
    }
  });
  it("RECIPES is the tokens package's list", () => {
    expect(RECIPES).toBe(TOKEN_RECIPES);
  });
});
