/* @flinbu/seed/sources: the 12 starter components as single files you can copy, with recipes baked in.
   Each file inlines what it needs from Seed (cn and its tailwind-merge config, useField, Spinner, renderIcon…) and
   imports only react, react-dom, radix-ui, class-variance-authority, clsx, tailwind-merge and lucide-react.
   Styles are Seed's token utilities, so the file needs Tailwind CSS v4 with @flinbu/seed-tokens/tailwind.css. */
import { RECIPES as TOKEN_RECIPES, SEED_RECIPES } from "@flinbu/seed-tokens";
import { RAW_SOURCES, RAW_SPECS, SOURCES_VERSION, type RawSourceName } from "./generated.js";

export type SourceName = RawSourceName;
/** The components with recipes, and their recipes (the first is Seed's own), from @flinbu/seed-tokens: one list for the
    tokens' variants, createTheme and these sources. */
export const RECIPES = TOKEN_RECIPES;
export type RecipeComponent = keyof typeof RECIPES;
export type Recipes = { [K in RecipeComponent]: (typeof RECIPES)[K][number] };
/** Seed's own recipes. */
export const DEFAULT_RECIPES = SEED_RECIPES as Recipes;

export interface SourcePropSpec { name: string; type: string; required: boolean; default?: string; description: string }
export interface SourceSpec {
  name: string;
  /** The file name, like Button.tsx. */
  file: string;
  /** What the file exports that renders: Card, CardHeader… */
  exports: string[];
  summary: string;
  anatomy: { name: string; description?: string; tokens: string[] }[];
  props: SourcePropSpec[];
  variants: { name: string; props: Record<string, string | number | boolean> }[];
  states: string[];
  tokens: string[];
  accessibility: string[];
  /** The recipes this file was baked with, for the components it holds that have recipes. */
  recipes?: Partial<Recipes>;
}
export interface SourceOptions {
  /** Recipes to bake in. Anything not given is Seed's own. */
  recipes?: Partial<Recipes>;
}

export const SOURCE_NAMES = Object.keys(RAW_SOURCES) as SourceName[];
export const SOURCE_VERSION: string = SOURCES_VERSION;

/** Which recipe components a source carries classes for (Dialog carries Button's, for its close button). */
function recipeComponentsIn(code: string): RecipeComponent[] {
  return (Object.keys(RECIPES) as RecipeComponent[]).filter((c) => RECIPES[c].slice(1).some((r) => code.includes(`${c}-${r}:`)));
}

/**
 * Bakes recipes into code that carries them behind variants (button-tactile:shadow-lip-primary): the chosen recipe's
 * classes lose their prefix, every other recipe's classes go, and the recipe prop and data-recipe go too, since the
 * file now has one look. The result needs no custom variants.
 */
export function bakeRecipes(code: string, recipes: Partial<Recipes> = {}): string {
  const want = { ...DEFAULT_RECIPES, ...recipes };
  for (const [c, r] of Object.entries(recipes)) {
    const list = (RECIPES as Record<string, readonly string[]>)[c];
    if (!list) throw new Error(`There are no recipes for "${c}". Components with recipes: ${Object.keys(RECIPES).join(", ")}.`);
    if (r != null && !list.includes(r)) throw new Error(`"${r}" isn't a ${c} recipe. Pick one of ${list.join(", ")}.`);
  }
  const variants = (Object.keys(RECIPES) as RecipeComponent[]).flatMap((c) => RECIPES[c].slice(1).map((r) => `${c}-${r}`));
  const re = new RegExp(`(^|[\\s"'\`])(${variants.join("|")}):([^\\s"'\`]+)( ?)`, "g");
  let out = code;
  // Until nothing changes: a class right after a removed one shares its space, so it's seen on the next pass.
  for (let prev = ""; prev !== out; ) {
    prev = out;
    out = out.replace(re, (_m, lead: string, variant: string, rest: string, trail: string) => {
      const [c, r] = variant.split("-") as [RecipeComponent, string];
      if (want[c] === r) return `${lead}${rest}${trail}`;
      return lead === " " ? trail : lead; // drop the class and one of the spaces around it
    });
  }
  out = out
    // The recipe prop and data-recipe: the file has one look now.
    .replace(/ \{\.\.\.recipeAttr\([^)]*\)\}/g, "")
    .replace(/\n *\/\*\*[^*]*(?:\*(?!\/)[^*]*)*\*\/\n *recipe\?: [^;]+;/g, "")
    .replace(/([{,] *)recipe, (?=[\w.]+[,}= ])/g, "$1")
    .replace(/\n\/\* ---- lib\/recipe\.ts ---- \*\/[\s\S]*?(?=\n+\/\* ---- )/, "")
    // What the recipes were: their notes and their type names.
    .replace(/\n\/\*\*? Recipes \(Character\)[\s\S]*?\*\/(?=\n)/g, "")
    .replace(/\nexport type \w+Recipe = [^;]+;(?=\n)/g, "");
  return out;
}

/** One starter as a single .tsx file, with recipes baked in (Seed's own by default). */
export function getSource(name: SourceName, options: SourceOptions = {}): string {
  const code = RAW_SOURCES[name];
  if (code == null) throw new Error(`There's no source for "${name}". Sources: ${SOURCE_NAMES.join(", ")}.`);
  const baked = bakeRecipes(code, options.recipes).replace(/ lib\/recipe\.ts,/, "");
  const used = recipeComponentsIn(code);
  if (!used.length) return baked;
  const note = `// Recipes: ${used.map((c) => `${c} ${({ ...DEFAULT_RECIPES, ...options.recipes })[c]}`).join(", ")}.\n`;
  const at = baked.indexOf("\nimport ");
  return baked.slice(0, at + 1) + note + baked.slice(at + 1);
}

/** The spec of one starter: summary, props, variants, states, anatomy, tokens and accessibility notes. */
export function getSpec(name: SourceName, options: SourceOptions = {}): SourceSpec {
  const spec = RAW_SPECS[name] as SourceSpec | undefined;
  if (!spec) throw new Error(`There's no spec for "${name}". Sources: ${SOURCE_NAMES.join(", ")}.`);
  const used = recipeComponentsIn(RAW_SOURCES[name]);
  if (!used.length) return structuredClone(spec);
  const want = { ...DEFAULT_RECIPES, ...options.recipes };
  const baked = bakeRecipes(RAW_SOURCES[name], options.recipes);
  const keep = (t: string) => baked.includes(t);
  return {
    ...structuredClone(spec),
    tokens: spec.tokens.filter(keep),
    anatomy: spec.anatomy.map((p) => ({ ...p, tokens: p.tokens.filter(keep) })),
    recipes: Object.fromEntries(used.map((c) => [c, want[c]])),
  };
}

/** Every starter's source and spec with the same recipes. */
export function getSources(options: SourceOptions = {}): { name: SourceName; file: string; code: string; spec: SourceSpec }[] {
  return SOURCE_NAMES.map((name) => ({ name, file: `${name}.tsx`, code: getSource(name, options), spec: getSpec(name, options) }));
}
