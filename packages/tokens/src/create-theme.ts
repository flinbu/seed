import { contrast, formatRatio, parseHex, toHex } from "./color";
import { generateScale, type Scale, type Step } from "./scale";
import { STEPS, brandDefault, primitives, semantic, shadows, radius as baseRadius, control as baseControl, fonts as baseFonts, character as baseCharacter, recipes as RECIPE_LIST } from "./generated/tokens";

export type Mode = "light" | "dark";
export type NeutralScale = "neutral" | "gray" | "slate" | "zinc" | "stone";
export type RadiusPreset = "sharp" | "default" | "round" | "pill";
export type Density = "compact" | "default" | "comfortable";
export type FontRole = keyof typeof baseFonts;
/* The Character: decisions that make a system feel like its own. Each becomes CSS variables (and, for surface, the
   recipes it implies). Leaving one out keeps Seed's own look for it. */
export type Surface = "flat" | "outlined" | "soft" | "tactile" | "offset";
export type Borders = "hairline" | "regular" | "thick";
export type FocusStyle = "ring" | "outline" | "offset" | "color";
export type Motion = "none" | "subtle" | "springy";
export type LipHeight = 2 | 4 | 6;
export type ShapePreset = "sharp" | "soft" | "round" | "pill";
export interface Shape {
  /** Buttons, fields, badges: radius-control. */
  controls?: ShapePreset;
  /** Cards and panels: radius-container. */
  containers?: Exclude<ShapePreset, "pill">;
  /** Dialogs, sheets, large popovers: radius-overlay. */
  overlays?: Exclude<ShapePreset, "pill">;
}
export type RecipeComponent = keyof typeof RECIPE_LIST;
export type Recipes = { [K in RecipeComponent]: (typeof RECIPE_LIST)[K][number] };

export interface ThemeOptions {
  /** Scopes the theme to [data-brand="name"]. Without a name the theme replaces Seed's defaults on :root. */
  name?: string;
  /** Brand (accent) color as hex. Seed builds an 11-step scale around it. Default: Seed blue. */
  brand?: string;
  /** Which gray family surfaces, borders and text use. Default: neutral (true gray). */
  neutral?: NeutralScale;
  radius?: RadiusPreset;
  density?: Density;
  /** CSS font-family stacks per role. Load the fonts yourself. */
  fonts?: Partial<Record<FontRole, string>>;
  /** Text on accent solids. auto picks white, or near-black when the brand is too light for white. */
  onAccent?: "auto" | "white" | "dark";
  /** Depth. outlined is Seed's own. Each surface also picks recipes (see Theme.recipes). */
  surface?: Surface;
  /** Width of every border. hairline (1px) is Seed's own. */
  borders?: Borders;
  /** How focus shows. ring (a 2px outline 2px away, plus a soft ring) is Seed's own. */
  focus?: FocusStyle;
  /** How things move. subtle is Seed's own; none stops every transition and animation that reads the duration tokens. */
  motion?: Motion;
  /** Tactile surface: how far a raised button stands up and travels when pressed, in px. Default 4. */
  lip?: LipHeight;
  /** Corner shape per family. Applied after radius. */
  shape?: Shape;
  /** Recipes per component, over the ones the surface picks. */
  recipes?: Partial<Recipes>;
}
export interface ThemeCheck { token: string; mode: Mode; against: string; ratio: number; min: number; pass: boolean; label: string }
export interface ThemeAdjustment { token: string; mode: Mode; from: string; to: string; reason: string }
export interface Theme {
  name: string | null;
  selector: string;
  css: string;
  scale: Scale;
  anchor: Step;
  onAccent: string;
  tokens: Record<Mode, Record<string, string>>;
  checks: ThemeCheck[];
  adjustments: ThemeAdjustment[];
  passed: boolean;
  /** The recipe each component uses: Seed's defaults, then the surface's, then options.recipes. */
  recipes: Recipes;
  /** The value for data-seed-recipes on the theme root: only the recipes that differ from Seed's ("button:tactile input:filled"). Empty for Seed's own. */
  recipeAttribute: string;
}

const DARK_TEXT = "#0a0a0a";
/* radius-container (cards) and radius-overlay (dialogs) are what rounded-xl and rounded-2xl gave each preset. */
const RADIUS: Record<RadiusPreset, Partial<Record<string, string>>> = {
  default: {},
  sharp: { "radius-sm": "0px", "radius-md": "2px", "radius-lg": "4px", "radius-xl": "6px", "radius-2xl": "8px", "radius-3xl": "12px", "radius-4xl": "16px", "radius-5xl": "24px", "radius-control": "2px", "radius-petal": "4px", "radius-petal-tip": "2px" , "radius-container": "6px", "radius-overlay": "8px" },
  round: { "radius-sm": "4px", "radius-md": "6px", "radius-lg": "12px", "radius-xl": "16px", "radius-2xl": "20px", "radius-3xl": "28px", "radius-4xl": "36px", "radius-5xl": "56px", "radius-control": "8px", "radius-petal": "16px", "radius-petal-tip": "6px" , "radius-container": "16px", "radius-overlay": "20px" },
  pill: { "radius-sm": "4px", "radius-md": "6px", "radius-lg": "12px", "radius-xl": "16px", "radius-2xl": "20px", "radius-3xl": "28px", "radius-4xl": "36px", "radius-5xl": "56px", "radius-control": "9999px", "radius-petal": "16px", "radius-petal-tip": "6px" , "radius-container": "16px", "radius-overlay": "20px" },
};
const DENSITY: Record<Density, Record<string, string>> = {
  compact: { "control-sm": "28px", "control-md": "36px", "control-lg": "44px" },
  default: {},
  comfortable: { "control-sm": "36px", "control-md": "44px", "control-lg": "52px" },
};

const BORDERS: Record<Borders, string> = { hairline: "", regular: "var(--border-weight-regular)", thick: "var(--border-weight-thick)" };
/* Fields (Input, Textarea, SelectTrigger) show focus with a ring, not an outline. Without Seed's ring they'd only change
   their border color, so these styles draw the field's ring solid in the accent (error on an invalid field), as wide as
   the focus outline. border-accent-primary and border-error-primary are checked at 3:1. */
const FIELD_SOLID = { "field-focus-width": "var(--focus-width)", "field-focus-color": "var(--border-accent-primary)", "field-focus-error-color": "var(--border-error-primary)" };
const FOCUS: Record<FocusStyle, Record<string, string>> = {
  ring: {},
  outline: { "focus-offset": "0px", "focus-ring-width": "0px", ...FIELD_SOLID },
  offset: { "focus-offset": "4px", "focus-ring-width": "0px", ...FIELD_SOLID },
  // A thin outline tight to the control and a wide tint around it: the control's color shifts. The tint is too faint to
  // be the indicator (WCAG 2.4.13 wants 3:1), so fields get a solid accent ring as wide as the outline.
  color: { "focus-width": "1px", "focus-offset": "0px", "focus-ring-width": "4px", ...FIELD_SOLID },
};
const MOTION: Record<Motion, Record<string, string>> = {
  none: { "duration-fast": "0ms", "duration-base": "0ms", "duration-slow": "0ms" },
  subtle: {},
  springy: { "duration-fast": "180ms", "duration-base": "260ms", "duration-slow": "400ms", "easing-out": "var(--easing-spring)" },
};
const SHAPE = {
  controls: { sharp: "2px", soft: "6px", round: "12px", pill: "9999px" },
  containers: { sharp: "0px", soft: "10px", round: "18px" },
  overlays: { sharp: "2px", soft: "12px", round: "20px" },
} as const;
const SHAPE_TOKEN = { controls: "radius-control", containers: "radius-container", overlays: "radius-overlay" } as const;
export const SEED_RECIPES = Object.fromEntries(Object.entries(RECIPE_LIST).map(([k, v]) => [k, v[0]])) as Recipes;
/** The recipes each surface implies. Anything not listed keeps Seed's default. */
export const SURFACE_RECIPES: Record<Surface, Partial<Recipes>> = {
  flat: { card: "bordered" },
  outlined: {},
  soft: { card: "raised", input: "filled" },
  tactile: { button: "tactile", input: "filled", tabs: "pill", card: "bordered" },
  offset: { card: "raised" },
};
/* Surface variables per mode. Shadows go through primitives so they follow Light and Dark. */
const SURFACE_VARS: Record<Surface, Record<Mode, Record<string, string>>> = {
  flat: { light: { "elevation-raised": "none" }, dark: {} },
  outlined: { light: {}, dark: {} },
  soft: {
    light: { "elevation-md": "0px 10px 30px -10px var(--alpha-light-10), 0px 2px 6px 0px var(--alpha-light-5)" },
    dark: { "elevation-md": "0px 10px 30px -10px var(--alpha-light-50), 0px 2px 6px 0px var(--alpha-light-30)" },
  },
  tactile: { light: {}, dark: {} },
  offset: {
    light: { "elevation-raised": "2px 2px 0px 0px var(--text-primary)", "elevation-md": "4px 4px 0px 0px var(--text-primary)" },
    dark: {},
  },
};

/* What each accent token has to reach. Text needs 4.5:1, icons and focus borders 3:1 (WCAG 2.2 AA). */
type Rule = { token: string; min: number; kind: "on-bg" | "on-tint" | "fill"; label: string };
const RULES: Rule[] = [
  { token: "text-accent-primary", min: 4.5, kind: "on-bg", label: "Accent text on bg-primary" },
  { token: "text-accent-primary-hover", min: 4.5, kind: "on-bg", label: "Accent text (hover) on bg-primary" },
  { token: "text-link", min: 4.5, kind: "on-bg", label: "Links on bg-primary" },
  { token: "text-link-hover", min: 4.5, kind: "on-bg", label: "Links (hover) on bg-primary" },
  { token: "icon-accent-primary", min: 3, kind: "on-bg", label: "Accent icons on bg-primary" },
  { token: "border-accent-primary", min: 3, kind: "on-bg", label: "Focus and selection border on bg-primary" },
  { token: "text-accent-primary", min: 4.5, kind: "on-tint", label: "Accent text on accent tint (badges, chips)" },
  { token: "bg-accent-solid", min: 4.5, kind: "fill", label: "Text on accent solid" },
  { token: "bg-accent-solid-hover", min: 4.5, kind: "fill", label: "Text on accent solid (hover)" },
  { token: "button-primary", min: 4.5, kind: "fill", label: "Primary button label" },
  { token: "button-primary-hover", min: 4.5, kind: "fill", label: "Primary button label (hover)" },
];

const stepOf = (ref: string | null) => (ref && /^brand-\d+$/.test(ref) ? (Number(ref.split("-")[1]) as Step) : null);
const idx = (s: Step) => STEPS.indexOf(s);

export function createTheme(options: ThemeOptions = {}): Theme {
  const name = options.name ? String(options.name).trim() : null;
  if (name && !/^[a-z0-9][a-z0-9-]*$/i.test(name)) throw new Error(`Theme name "${name}" can only use letters, numbers and dashes.`);
  const brandHex = options.brand ? toHex(parseHex(options.brand)) : null;
  const { scale, anchor } = brandHex ? generateScale(brandHex) : { scale: { ...brandDefault } as unknown as Scale, anchor: 600 as Step };
  const neutral = options.neutral || "neutral";

  // Resolve every semantic token per mode: which primitive (ref) and which hex.
  type Cell = { ref: string | null; hex: string };
  const sem = new Map<string, Record<Mode, Cell>>();
  const base = new Map<string, Record<Mode, string | null>>();
  const hexOf = (ref: string | null, raw: string) => {
    if (!ref) return raw;
    if (ref.startsWith("brand-")) return scale[Number(ref.split("-")[1]) as Step];
    return (primitives as Record<string, string>)[ref] ?? raw;
  };
  for (const s of semantic) {
    base.set(s.name, { light: s.lightRef, dark: s.darkRef });
    const cell = (m: Mode): Cell => {
      let ref = (m === "light" ? s.lightRef : s.darkRef) as string | null;
      if (ref && neutral !== "neutral" && ref.startsWith("neutral-")) ref = `${neutral}-${ref.split("-")[1]}`;
      return { ref, hex: hexOf(ref, m === "light" ? s.light : s.dark) };
    };
    sem.set(s.name, { light: cell("light"), dark: cell("dark") });
  }

  // Text on accent solids. A light brand (anchor at 400 or lighter, like yellow or lime) keeps its own color on
  // buttons with near-black text; anything else uses white text on a darker step.
  const lightBrand = !!brandHex && idx(anchor) <= idx(400 as Step) && contrast(DARK_TEXT, scale[anchor]) >= 4.5;
  const onAccent = options.onAccent === "dark" ? DARK_TEXT : options.onAccent === "white" ? "#ffffff" : lightBrand ? DARK_TEXT : "#ffffff";
  if (onAccent !== "#ffffff") {
    for (const t of ["text-on-accent", "button-primary-text", "button-primary-text-hover"]) {
      if (sem.get(t)) sem.set(t, { light: { ref: "neutral-950", hex: DARK_TEXT }, dark: { ref: "neutral-950", hex: DARK_TEXT } });
    }
    // Fills start at the brand itself; hover goes one step darker.
    const a = anchor, h = STEPS[Math.min(STEPS.length - 1, idx(anchor) + 1)] as Step;
    for (const [t, s] of [["bg-accent-solid", a], ["button-primary", a], ["bg-accent-solid-hover", h], ["button-primary-hover", h]] as [string, Step][]) {
      if (sem.get(t)) sem.set(t, { light: { ref: `brand-${s}`, hex: scale[s] }, dark: { ref: `brand-${s}`, hex: scale[s] } });
    }
  }

  // Walk each accent token along the scale until it passes, keeping hover one step away from its base.
  const adjustments: ThemeAdjustment[] = [];
  const checks: ThemeCheck[] = [];
  const pairOf = (t: string) => (t.endsWith("-hover") ? t.replace(/-hover$/, "") : null);
  for (const m of ["light", "dark"] as Mode[]) {
    const bg = sem.get("bg-primary")![m].hex;
    for (const r of RULES) {
      const cell = sem.get(r.token)?.[m]; if (!cell) continue;
      const step = stepOf(cell.ref);
      const against = r.kind === "fill" ? onAccent : r.kind === "on-tint" ? sem.get("bg-accent-primary")![m].hex : bg;
      const ratio = (hex: string) => contrast(hex, against);
      if (step != null) {
        // Fills and light-mode text get darker; dark-mode text gets lighter.
        const dir = r.kind === "fill" ? 1 : m === "light" ? 1 : -1;
        const dirFill = r.kind === "fill" && onAccent !== "#ffffff" ? -1 : dir;
        const parent = pairOf(r.token);
        const passes = (st: Step) => ratio(scale[st]) >= r.min;
        let i = idx(step);
        if (parent) {
          // Hover keeps the same distance from its base as in Seed; if that fails, it tries the other side.
          const pb = stepOf(base.get(parent)![m]), hb = stepOf(base.get(r.token)![m]), pnow = stepOf(sem.get(parent)![m].ref);
          if (pb != null && hb != null && pnow != null) {
            const d = idx(hb) - idx(pb) || 1, clamp = (n: number) => Math.min(STEPS.length - 1, Math.max(0, n));
            const tries = [clamp(idx(pnow) + d), clamp(idx(pnow) - d)].filter((n) => n !== idx(pnow));
            i = tries.find((n) => passes(STEPS[n] as Step)) ?? tries[0] ?? idx(pnow);
          }
        }
        while (!passes(STEPS[i] as Step) && i + dirFill >= 0 && i + dirFill < STEPS.length) i += dirFill;
        const final = STEPS[i] as Step;
        if (final !== step) {
          adjustments.push({ token: r.token, mode: m, from: `brand-${step}`, to: `brand-${final}`, reason: parent ? `hover for ${parent}` : `${formatRatio(ratio(scale[step]))} is below ${r.min}:1` });
          sem.set(r.token, { ...sem.get(r.token)!, [m]: { ref: `brand-${final}`, hex: scale[final] } });
        }
      }
      const hex = sem.get(r.token)![m].hex, rr = ratio(hex);
      checks.push({ token: r.token, mode: m, against: r.kind === "fill" ? (onAccent === "#ffffff" ? "text-on-accent (white)" : "text-on-accent (near-black)") : r.kind === "on-tint" ? "bg-accent-primary" : "bg-primary", ratio: rr, min: r.min, pass: rr >= r.min - 1e-9, label: r.label });
    }
  }

  // The tactile lip sits two steps darker than the primary fill, wherever the checks above left it.
  for (const m of ["light", "dark"] as Mode[]) {
    const st = stepOf(sem.get("button-primary")?.[m].ref ?? null), lip = sem.get("button-primary-lip");
    if (st != null && lip) {
      const to = STEPS[Math.min(STEPS.length - 1, idx(st) + 2)] as Step;
      sem.set("button-primary-lip", { ...lip, [m]: { ref: `brand-${to}`, hex: scale[to] } });
    }
  }
  // The tactile surface turns on the sunken shade: fields, tracks and wells sit a little below the page.
  if (options.surface === "tactile" && sem.get("sunken-shade")) {
    sem.set("sunken-shade", { light: { ref: "alpha-light-10", hex: (primitives as Record<string, string>)["alpha-light-10"] }, dark: { ref: "alpha-light-45", hex: (primitives as Record<string, string>)["alpha-light-45"] } });
  }

  // Which tokens differ from Seed's defaults (those go in the CSS).
  const changed = new Set<string>();
  for (const [t, v] of sem) for (const m of ["light", "dark"] as Mode[]) if (v[m].ref !== base.get(t)![m]) changed.add(t);
  // CSS resolves var() where a property is declared, so a scoped theme must redeclare every token that points at
  // the brand scale; otherwise children inherit the value already resolved on :root (Seed blue).
  if (name) for (const [t, v] of sem) if (/^brand-/.test(v.light.ref || "") || /^brand-/.test(v.dark.ref || "")) changed.add(t);
  const shadowLines = name ? Object.entries(shadows).filter(([, v]) => /var\(--/.test(v)).map(([k, v]) => `  --${k}: ${v};`) : [];
  const val = (c: Cell) => (c.ref ? `var(--${c.ref})` : c.hex);

  const radii = RADIUS[options.radius || "default"];
  const dens = DENSITY[options.density || "default"];
  const fontDecl = Object.entries(options.fonts || {}).filter(([, v]) => v).map(([k, v]) => `  --font-${k}: ${v};`);
  // The Character, as variables. Each line only when it differs from Seed's own.
  const pick = <T extends string>(v: T | undefined, list: readonly T[], what: string) => {
    if (v != null && !list.includes(v)) throw new Error(`${what} "${v}" isn't one of ${list.join(", ")}.`);
    return v;
  };
  const surface = pick(options.surface, Object.keys(SURFACE_RECIPES) as Surface[], "Surface");
  const borders = pick(options.borders, Object.keys(BORDERS) as Borders[], "Borders");
  const focus = pick(options.focus, Object.keys(FOCUS) as FocusStyle[], "Focus");
  const motion = pick(options.motion, Object.keys(MOTION) as Motion[], "Motion");
  if (options.lip != null && ![2, 4, 6].includes(options.lip)) throw new Error(`Lip height ${options.lip} isn't one of 2, 4, 6.`);
  const charVars: Record<string, string> = {};
  if (borders && BORDERS[borders]) charVars["border-weight"] = BORDERS[borders];
  Object.assign(charVars, focus ? FOCUS[focus] : {}, motion ? MOTION[motion] : {});
  if (options.lip != null && `${options.lip}px` !== baseCharacter["lip-height"]) charVars["lip-height"] = `${options.lip}px`;
  for (const fam of Object.keys(SHAPE) as (keyof typeof SHAPE)[]) {
    const v = options.shape?.[fam];
    if (v == null) continue;
    const px = (SHAPE[fam] as Record<string, string>)[v];
    if (!px) throw new Error(`Shape for ${fam} "${v}" isn't one of ${Object.keys(SHAPE[fam]).join(", ")}.`);
    charVars[SHAPE_TOKEN[fam]] = px;
  }
  const surfaceVars = surface ? SURFACE_VARS[surface] : { light: {}, dark: {} };
  const charLines = Object.entries({ ...charVars, ...surfaceVars.light }).map(([k, v]) => `  --${k}: ${v};`);
  // A surface shadow that reads a mode token (offset's hard shadow in --text-primary) is declared again for Dark, so a
  // Dark section inside a Light page resolves it with Dark's colors.
  const modeDependent = (v: string) => /var\(--(text|bg|border|button|icon)-/.test(v);
  const charDark = Object.entries({
    ...Object.fromEntries(Object.entries({ ...charVars, ...surfaceVars.light }).filter(([, v]) => modeDependent(v))),
    ...surfaceVars.dark,
  }).map(([k, v]) => `  --${k}: ${v};`);
  // Recipes: Seed's defaults, then what the surface implies, then the ones asked for.
  const recipes = { ...SEED_RECIPES, ...(surface ? SURFACE_RECIPES[surface] : {}) } as Recipes;
  for (const [k, v] of Object.entries(options.recipes || {})) {
    const list = (RECIPE_LIST as Record<string, readonly string[]>)[k];
    if (!list) throw new Error(`There are no recipes for "${k}". Components with recipes: ${Object.keys(RECIPE_LIST).join(", ")}.`);
    if (v != null && !list.includes(v)) throw new Error(`"${v}" isn't a ${k} recipe. Pick one of ${list.join(", ")}.`);
    if (v != null) (recipes as Record<string, string>)[k] = v;
  }
  const recipeAttribute = (Object.keys(RECIPE_LIST) as RecipeComponent[]).filter((k) => recipes[k] !== SEED_RECIPES[k]).map((k) => `${k}:${recipes[k]}`).join(" ");
  const sel = (parts: string[]) => parts.join(",\n");
  const S = name
    ? { light: sel([`[data-brand="${name}"]`, `[data-brand="${name}"][data-theme="light"]`, `[data-brand="${name}"] [data-theme="light"]`]),
        dark: sel([`[data-brand="${name}"][data-theme="dark"]`, `[data-brand="${name}"] [data-theme="dark"]`, `[data-theme="dark"] [data-brand="${name}"]`]),
        system: sel([`:root:not([data-theme])[data-brand="${name}"]`, `:root:not([data-theme]) [data-brand="${name}"]`, `[data-theme="system"][data-brand="${name}"]`, `[data-theme="system"] [data-brand="${name}"]`, `[data-brand="${name}"] [data-theme="system"]`]) }
    : { light: sel([":root", '[data-theme="light"]']), dark: '[data-theme="dark"]', system: sel([":root:not([data-theme])", '[data-theme="system"]']) };
  const tokLines = (m: Mode) => [...changed].map((t) => `  --${t}: ${val(sem.get(t)![m])};`);
  const head = [
    `/* Seed theme${name ? ` "${name}"` : ""}, made with createTheme(${JSON.stringify({ ...options, name: undefined })}).`,
    name ? `   Use it with data-brand="${name}" on <html> or any element. Load it after @flinbu/seed-tokens.` : `   Replaces Seed's defaults. Load it after @flinbu/seed-tokens.`,
    `   Contrast: ${checks.filter((c) => c.pass).length} of ${checks.length} checks pass (WCAG 2.2 AA).`,
    ...(recipeAttribute ? [`   Recipes: put data-seed-recipes="${recipeAttribute}" on the same element.`] : []),
  ].join("\n") + " */";
  const lightBody = [
    ...(brandHex ? STEPS.map((s) => `  --brand-${s}: ${scale[s as Step]};`) : []),
    ...Object.entries(radii).map(([k, v]) => `  --${k}: ${v};`),
    ...Object.entries(dens).map(([k, v]) => `  --${k}: ${v};`),
    ...fontDecl,
    ...charLines,
    ...tokLines("light"),
    ...shadowLines,
  ];
  // Shadows that read mode tokens (focus rings, the lip) go in the Dark block too, for the same reason.
  const darkBody = [...charDark, ...tokLines("dark"), ...(tokLines("dark").length || charDark.length ? shadowLines : [])];
  let css = `${head}\n${S.light} {\n${lightBody.join("\n")}\n}\n`;
  if (darkBody.length) css += `\n${S.dark} {\n${darkBody.join("\n")}\n}\n\n@media (prefers-color-scheme: dark) {\n  ${S.system.replace(/\n/g, "\n  ")} {\n${darkBody.map((l) => "  " + l).join("\n")}\n  }\n}\n`;

  const tokens = { light: {} as Record<string, string>, dark: {} as Record<string, string> };
  for (const [t, v] of sem) { tokens.light[t] = v.light.hex; tokens.dark[t] = v.dark.hex; }
  return { name, selector: name ? `[data-brand="${name}"]` : ":root", css, scale, anchor, onAccent, tokens, checks, adjustments, passed: checks.every((c) => c.pass), recipes, recipeAttribute };
}

export { baseRadius as radiusDefaults, baseControl as controlDefaults, baseCharacter as characterDefaults };
