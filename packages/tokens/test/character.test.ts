import { describe, expect, it } from "vitest";
import { contrast, createTheme, SEED_RECIPES, SURFACE_RECIPES, tokens } from "../src";
import { read, rule, tailwind } from "./helpers";

describe("Character tokens", () => {
  const css = read("tokens.css");
  it("declares Seed's own Character values, which change nothing about Seed's look", () => {
    expect(css).toMatch(/--border-weight: 1px;/);
    expect(css).toMatch(/--border-weight-hairline: 1px;/);
    expect(css).toMatch(/--border-weight-regular: 1\.5px;/);
    expect(css).toMatch(/--border-weight-thick: 2\.5px;/);
    expect(css).toMatch(/--focus-width: 2px;/);
    expect(css).toMatch(/--focus-offset: 2px;/);
    expect(css).toMatch(/--focus-ring-width: 2px;/);
    expect(css).toMatch(/--lip-height: 4px;/);
    expect(css).toMatch(/--radius-container: 12px;/); // rounded-xl
    expect(css).toMatch(/--radius-overlay: 16px;/); // rounded-2xl
    expect(css).toMatch(/--sunken-shade: [^;]*;/);
  });
  it("lip colors have Light and Dark values, and the lip shadows read them", () => {
    for (const n of ["button-primary-lip", "button-secondary-lip", "button-destructive-lip", "button-success-lip", "lip-highlight"]) {
      const s = tokens.semantic.find((x) => x.name === n);
      expect(s, n).toBeTruthy();
      expect(s!.light, n).toBeTruthy();
      expect(s!.dark, n).toBeTruthy();
    }
    expect(css).toMatch(/--lip-primary: 0px var\(--lip-height\) 0px 0px var\(--button-primary-lip\), inset 0px 1px 0px 0px var\(--lip-highlight\);/);
  });
  it("focus rings read the ring width token", () => {
    expect(css).toMatch(/--button-focus-primary: [^;]*var\(--focus-ring-width\)/);
  });
});

describe("tailwind.css and Character", () => {
  it("a bare border reads --border-weight", async () => {
    expect(rule(await tailwind(["border"]), "border")).toMatch(/border-width: var\(--border-weight, 1px\)/);
  });
  it("has the token utilities the recipes use", async () => {
    const out = await tailwind(["shadow-lip-primary", "shadow-inset-sunken", "rounded-container", "rounded-overlay", "outline-(length:--focus-width)", "mb-(--lip-height)"]);
    expect(rule(out, "shadow-lip-primary")).toMatch(/var\(--lip-primary\)/);
    expect(rule(out, "shadow-inset-sunken")).toMatch(/var\(--inset-sunken\)/);
    expect(rule(out, "rounded-container")).toMatch(/var\(--seed-radius-container\)/);
    expect(rule(out, "rounded-overlay")).toMatch(/var\(--seed-radius-overlay\)/);
  });
  it("defines a variant per recipe that isn't Seed's own, matched on the theme root or the instance", async () => {
    const tw = read("tailwind.css");
    for (const [c, list] of Object.entries(tokens.recipes)) {
      expect(tw, c).not.toContain(`@custom-variant ${c}-${list[0]} `);
      for (const r of list.slice(1)) expect(tw).toContain(`@custom-variant ${c}-${r} (&:where([data-seed-recipes~="${c}:${r}"] :not([data-recipe]), [data-recipe="${r}"]));`);
    }
    const out = await tailwind(["button-tactile:shadow-lip-primary"]);
    expect(out).toMatch(/\[data-seed-recipes~="button:tactile"\] :not\(\[data-recipe\]\), \[data-recipe="tactile"\]/);
  });
});

describe("createTheme's Character options", () => {
  it("Seed's own Character writes nothing and needs no recipes", () => {
    const t = createTheme({ surface: "outlined", borders: "hairline", focus: "ring", motion: "subtle", lip: 4 });
    expect(t.css).not.toMatch(/--border-weight|--focus-|--duration-|--lip-height|--sunken-shade/);
    expect(t.recipes).toEqual(SEED_RECIPES);
    expect(t.recipeAttribute).toBe("");
    expect(t.css).not.toContain("data-seed-recipes");
  });
  it("borders, focus, motion, lip and shape become variables", () => {
    const t = createTheme({ borders: "thick", focus: "color", motion: "none", lip: 6, shape: { controls: "pill", containers: "sharp", overlays: "soft" } });
    expect(t.css).toContain("--border-weight: var(--border-weight-thick);");
    expect(t.css).toContain("--focus-width: 1px;");
    expect(t.css).toContain("--focus-ring-width: 4px;");
    expect(t.css).toContain("--duration-fast: 0ms;");
    expect(t.css).toContain("--lip-height: 6px;");
    expect(t.css).toContain("--radius-control: 9999px;");
    expect(t.css).toContain("--radius-container: 0px;");
    expect(t.css).toMatch(/--radius-overlay: \d+px;/);
  });
  it("springy motion uses the spring easing", () => {
    expect(createTheme({ motion: "springy" }).css).toContain("--easing-out: var(--easing-spring);");
  });
  it("each surface picks its recipes, and options.recipes win over them", () => {
    for (const [s, picks] of Object.entries(SURFACE_RECIPES)) expect(createTheme({ surface: s as never }).recipes).toEqual({ ...SEED_RECIPES, ...picks });
    const t = createTheme({ surface: "tactile", recipes: { tabs: "segmented", card: "outlined" } });
    expect(t.recipes).toMatchObject({ button: "tactile", input: "filled", tabs: "segmented", card: "outlined" });
    expect(t.recipeAttribute).toBe("button:tactile input:filled tabs:segmented");
    expect(t.css).toContain('Recipes: put data-seed-recipes="button:tactile input:filled tabs:segmented" on the same element. */');
  });
  it("the tactile surface sinks fields in Light and Dark", () => {
    const t = createTheme({ surface: "tactile" });
    expect(t.css).toMatch(/\[data-theme="light"\] \{[^}]*--sunken-shade: var\(--alpha-light-10\);/);
    expect(t.css).toMatch(/\[data-theme="dark"\] \{[^}]*--sunken-shade: var\(--alpha-light-45\);/);
  });
  it("the lip follows the brand: two steps darker than the primary button", () => {
    const t = createTheme({ brand: "#0d9488", name: "teal" });
    for (const m of ["light", "dark"] as const) expect(t.tokens[m]["button-primary-lip"]).not.toBe(t.tokens[m]["button-primary"]);
    expect(t.css).toMatch(/--button-primary-lip: var\(--brand-\d+\);/);
  });
  it("refuses values it doesn't know", () => {
    expect(() => createTheme({ surface: "glass" as never })).toThrow(/surface/i);
    expect(() => createTheme({ borders: "huge" as never })).toThrow(/border/i);
    expect(() => createTheme({ focus: "glow" as never })).toThrow(/focus/i);
    expect(() => createTheme({ motion: "fast" as never })).toThrow(/motion/i);
    expect(() => createTheme({ lip: 9 as never })).toThrow(/Lip height/);
    expect(() => createTheme({ recipes: { button: "glass" as never } })).toThrow(/recipe/i);
  });
});

describe("radius presets reach cards and dialogs", () => {
  // The last declaration in the first block wins, as in CSS.
  const val = (css: string, name: string) => [...css.split("\n}")[0].matchAll(new RegExp(`--${name}: ([^;]+);`, "g"))].pop()?.[1];
  it("Seed's own: container is rounded-xl, overlay rounded-2xl", () => {
    const css = read("tokens.css");
    expect(val(css, "radius-container")).toBe(val(css, "radius-xl"));
    expect(val(css, "radius-overlay")).toBe(val(css, "radius-2xl"));
  });
  it("sharp gives Card 6px and Dialog 8px, as rounded-xl and rounded-2xl did", () => {
    const css = createTheme({ radius: "sharp" }).css;
    expect(val(css, "radius-container")).toBe("6px");
    expect(val(css, "radius-overlay")).toBe("8px");
  });
  for (const r of ["sharp", "round", "pill"] as const) it(`${r}: container and overlay follow xl and 2xl`, () => {
    const css = createTheme({ radius: r }).css;
    expect(val(css, "radius-container")).toBe(val(css, "radius-xl"));
    expect(val(css, "radius-overlay")).toBe(val(css, "radius-2xl"));
  });
  it("shape still wins over radius", () => {
    expect(val(createTheme({ radius: "sharp", shape: { containers: "round" } }).css, "radius-container")).not.toBe("6px");
  });
});

describe("mode-dependent shadows resolve in nested modes and themes", () => {
  it("tokens.css declares the shadows that read mode tokens again on [data-brand] and [data-theme]", () => {
    const block = /:root,\n\[data-brand\],\n\[data-theme\] \{([^}]*)\}/.exec(read("tokens.css"))?.[1] ?? "";
    for (const n of ["button-focus-primary", "lip-primary", "lip-secondary", "inset-sunken", "field-focus", "field-focus-error"]) expect(block, n).toContain(`--${n}:`);
    expect(block).not.toContain("--elevation-md:"); // no var(), nothing to re-resolve
  });
  it("createTheme repeats mode-dependent values in its Dark block", () => {
    const offset = createTheme({ surface: "offset" }).css;
    expect(offset).toMatch(/\[data-theme="dark"\] \{[^}]*--elevation-raised: 2px 2px 0px 0px var\(--text-primary\);/);
    const named = createTheme({ name: "acme", brand: "#0d9488" }).css;
    expect(named).toMatch(/\[data-brand="acme"\]\[data-theme="dark"\][^{]*\{[^}]*--lip-primary:/);
    expect(named).toMatch(/\[data-brand="acme"\]\[data-theme="dark"\][^{]*\{[^}]*--button-focus-primary:/);
    const focus = createTheme({ focus: "outline" }).css;
    expect(focus).toMatch(/\[data-theme="dark"\] \{[^}]*--field-focus-color: var\(--border-accent-primary\);/);
  });
});

describe("fallbacks and field contrast", () => {
  it("Character lengths are registered with Seed's values, and border widths fall back to 1px", () => {
    const tw = read("tailwind.css");
    for (const [n, v] of [["border-weight", "1px"], ["focus-width", "2px"], ["focus-offset", "2px"], ["focus-ring-width", "2px"], ["lip-height", "4px"]])
      expect(tw).toContain(`@property --${n} {\n  syntax: "<length>";\n  inherits: true;\n  initial-value: ${v};\n}`);
    expect(tw).toContain("--default-border-width: var(--border-weight, 1px);");
  });
  it("border-field reaches 3:1 on the page and on a filled field in Light and Dark, for every neutral", () => {
    for (const neutral of ["neutral", "gray", "slate", "zinc", "stone"] as const) {
      const t = createTheme({ neutral }).tokens;
      for (const m of ["light", "dark"] as const) for (const bg of ["bg-primary", "bg-tertiary"]) {
        expect(contrast(t[m]["border-field"], t[m][bg]), `${neutral} ${m} ${bg}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
  it("the Dark secondary lip shows against the page", () => {
    const t = createTheme().tokens;
    expect(contrast(t.dark["button-secondary-lip"], t.dark["bg-primary"])).toBeGreaterThanOrEqual(3);
  });
  it("focus styles without Seed's ring give fields a solid accent ring", () => {
    for (const f of ["outline", "offset", "color"] as const) {
      const css = createTheme({ focus: f }).css;
      expect(css, f).toContain("--field-focus-width: var(--focus-width);");
      expect(css, f).toContain("--field-focus-color: var(--border-accent-primary);");
    }
    expect(createTheme({ focus: "ring" }).css).not.toContain("--field-focus");
  });
});
