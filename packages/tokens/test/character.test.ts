import { describe, expect, it } from "vitest";
import { createTheme, SEED_RECIPES, SURFACE_RECIPES, tokens } from "../src";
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
    expect(rule(await tailwind(["border"]), "border")).toMatch(/border-width: var\(--border-weight\)/);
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
