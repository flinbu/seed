// Single-file sources of the 12 starter components (FEN-375): each component with Seed's internal helpers inlined
// (cn and its tailwind-merge config, useField, Spinner, renderIcon, the choice layout…), importing only react,
// react-dom, radix-ui, class-variance-authority, clsx, tailwind-merge and lucide-react. Also a spec per component,
// read from the TypeScript props, the code and the docs registry. Writes src/sources/generated.ts, which
// src/sources/index.ts bakes recipes into (getSource). postbuild.mjs writes dist/sources/<Name>.tsx and specs.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "src");
const require = createRequire(import.meta.url);

/** The starters, by the name a system gives them, with the file that holds them. */
export const STARTERS = {
  Button: "button", Input: "input", Textarea: "textarea", Select: "select", Checkbox: "checkbox", Radio: "radio-group",
  Switch: "switch", Badge: "badge", Avatar: "avatar", Card: "card", Tabs: "tabs", Dialog: "dialog",
};
/** What a source may import (Fenly's ALLOWED_IMPORTS). */
export const ALLOWED = ["react", "react-dom", "radix-ui", "class-variance-authority", "clsx", "tailwind-merge", "lucide-react"];
/** Components that stay server components (no "use client"), as in postbuild.mjs. */
const SERVER_SAFE = new Set(["badge", "card"]);

/* ---------- modules ---------- */
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const text = fs.readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const mod = { file, sf, text, imports: new Map(), externals: [], statements: [] };
  modules.set(file, mod);
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st)) {
      const spec = st.moduleSpecifier.text;
      const clause = st.importClause;
      if (spec.startsWith(".")) {
        const target = resolveLocal(file, spec);
        load(target);
        for (const el of clause?.namedBindings && ts.isNamedImports(clause.namedBindings) ? clause.namedBindings.elements : [])
          mod.imports.set(el.name.text, { file: target, name: (el.propertyName ?? el.name).text });
      } else {
        mod.externals.push({ spec, clause, typeOnly: !!clause?.isTypeOnly });
      }
      continue;
    }
    if (ts.isExpressionStatement(st) && ts.isStringLiteral(st.expression)) continue; // "use client"
    mod.statements.push({ node: st, names: declared(st), exported: !!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) });
  }
  return mod;
}
function resolveLocal(from, spec) {
  const base = path.resolve(path.dirname(from), spec.replace(/\.js$/, ""));
  for (const ext of [".ts", ".tsx"]) if (fs.existsSync(base + ext)) return base + ext;
  throw new Error(`Can't resolve ${spec} from ${from}`);
}
function declared(st) {
  if (ts.isVariableStatement(st)) return st.declarationList.declarations.flatMap((d) => (ts.isIdentifier(d.name) ? [d.name.text] : []));
  if ((ts.isFunctionDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st)) && st.name) return [st.name.text];
  return [];
}
/** Identifiers a statement reads (property names after a dot and object keys left out). */
function references(node) {
  const out = new Set();
  const walk = (n) => {
    if (ts.isIdentifier(n)) {
      const p = n.parent;
      const isKey = (ts.isPropertyAccessExpression(p) && p.name === n) || (ts.isPropertyAssignment(p) && p.name === n) || (ts.isPropertySignature(p) && p.name === n) || (ts.isQualifiedName(p) && p.right === n) || (ts.isJsxAttribute(p) && p.name === n);
      if (!isKey) out.add(n.text);
    }
    ts.forEachChild(n, walk);
  };
  walk(node);
  return out;
}

/* ---------- one starter as one file ---------- */
function inline(entryFile) {
  const entry = load(entryFile);
  const keep = new Map(); // file -> Set<statement>
  const ext = new Map(); // spec -> { ns?: string, named: Map<local, {imported, type}> }
  const queue = [];
  const add = (mod, st) => {
    if (!keep.has(mod.file)) keep.set(mod.file, new Set());
    if (keep.get(mod.file).has(st)) return;
    keep.get(mod.file).add(st);
    queue.push([mod, st]);
  };
  for (const st of entry.statements) if (st.exported) add(entry, st);
  while (queue.length) {
    const [mod, st] = queue.shift();
    for (const name of references(st.node)) {
      const own = mod.statements.find((s) => s.names.includes(name));
      if (own) { add(mod, own); continue; }
      const imp = mod.imports.get(name);
      if (imp) {
        const target = modules.get(imp.file);
        const st2 = target.statements.find((s) => s.names.includes(imp.name));
        if (!st2) throw new Error(`${imp.name} isn't declared in ${imp.file}`);
        if (imp.name !== name) throw new Error(`Renamed import ${imp.name} as ${name} in ${mod.file}: not supported`);
        add(target, st2);
        continue;
      }
      for (const e of mod.externals) {
        const c = e.clause; if (!c) continue;
        if (c.namedBindings && ts.isNamespaceImport(c.namedBindings) && c.namedBindings.name.text === name) {
          const x = ext.get(e.spec) ?? { named: new Map() }; x.ns = name; ext.set(e.spec, x);
        }
        if (c.namedBindings && ts.isNamedImports(c.namedBindings)) for (const el of c.namedBindings.elements) {
          if (el.name.text !== name) continue;
          const x = ext.get(e.spec) ?? { named: new Map() };
          const type = e.typeOnly || el.isTypeOnly;
          const prev = x.named.get(name);
          x.named.set(name, { imported: (el.propertyName ?? el.name).text, type: prev ? prev.type && type : type });
          ext.set(e.spec, x);
        }
      }
    }
  }
  // Order: modules before the modules that import them, the entry last; statements in their own order.
  const order = [];
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return; seen.add(file);
    for (const imp of new Set([...modules.get(file).imports.values()].map((i) => i.file))) visit(imp);
    if (keep.has(file)) order.push(file);
  };
  visit(entryFile);
  const names = new Map();
  const parts = [];
  for (const file of order) {
    const mod = modules.get(file);
    const chunk = [];
    for (const st of mod.statements) {
      if (!keep.get(file).has(st)) continue;
      for (const n of st.names) {
        if (names.has(n) && names.get(n) !== file) throw new Error(`${n} is declared in both ${names.get(n)} and ${file}`);
        names.set(n, file);
      }
      let text = st.node.getFullText(mod.sf);
      if (file !== entryFile && st.exported) {
        const kw = st.node.modifiers.find((m) => m.kind === ts.SyntaxKind.ExportKeyword);
        const start = kw.getStart(mod.sf) - st.node.getFullStart();
        text = text.slice(0, start) + text.slice(start + "export ".length);
      }
      chunk.push(text.replace(/^\n+/, "\n"));
    }
    parts.push(`\n/* ---- ${path.relative(src, file).replace(/\\/g, "/")} ---- */` + chunk.join(""));
  }
  for (const spec of ext.keys()) if (!ALLOWED.includes(spec)) throw new Error(`${path.basename(entryFile)} imports ${spec}, which a source can't`);
  const importLines = [...ext.entries()].sort(([a], [b]) => (a === "react" ? -1 : b === "react" ? 1 : a.localeCompare(b))).flatMap(([spec, x]) => {
    const lines = [];
    if (x.ns) lines.push(`import * as ${x.ns} from "${spec}";`);
    const named = [...x.named.entries()].map(([local, v]) => `${v.type ? "type " : ""}${v.imported === local ? local : `${v.imported} as ${local}`}`);
    if (named.length) lines.push(`import { ${named.join(", ")} } from "${spec}";`);
    return lines;
  });
  return { imports: importLines, body: parts.join("\n").trim() + "\n", files: order.map((f) => path.relative(src, f).replace(/\\/g, "/")) };
}

/* ---------- specs ---------- */
async function registry() {
  const file = path.resolve(root, "../../apps/docs/lib/registry.ts");
  // The specs' summaries and accessibility notes come from the docs: without them every spec would be half empty.
  if (!fs.existsSync(file)) throw new Error(`seed sources: the docs registry isn't at ${file}, and the specs need it.`);
  const js = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const tmp = path.join(root, "node_modules", ".cache", "seed-registry.mjs");
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  fs.writeFileSync(tmp, js);
  const mod = await import(pathToFileURL(tmp).href + `?t=${Date.now()}`);
  if (!Array.isArray(mod.COMPONENTS) || !mod.COMPONENTS.length) throw new Error("seed sources: the docs registry has no COMPONENTS.");
  return mod.COMPONENTS;
}
const REGISTRY_SLUG = { Radio: "radio" };
const MAIN_EXPORT = { Radio: "RadioGroup" };

function program() {
  const files = Object.values(STARTERS).map((f) => path.join(src, "components", f + ".tsx"));
  return ts.createProgram(files, { jsx: ts.JsxEmit.ReactJSX, strict: true, skipLibCheck: true, module: ts.ModuleKind.NodeNext, moduleResolution: ts.ModuleResolutionKind.NodeNext, target: ts.ScriptTarget.ES2022, noEmit: true });
}
/* Props a starter takes from React or Radix that belong in its spec: the ones people set on it. */
const NOTABLE = ["disabled", "required", "placeholder", "rows", "checked", "defaultChecked", "onCheckedChange", "value", "defaultValue", "onValueChange", "open", "defaultOpen", "onOpenChange", "modal", "orientation", "name", "src", "alt"];
const NOTABLE_TEXT = {
  disabled: "Can't be used or changed.", required: "Must be filled before the form is sent.", placeholder: "Example text shown while the field is empty. Never the label.",
  rows: "Starting height in lines.", checked: "Controlled state.", defaultChecked: "Initial state when uncontrolled.", onCheckedChange: "Called when the state changes.",
  value: "Controlled value.", defaultValue: "Initial value when uncontrolled.", onValueChange: "Called when the value changes.", open: "Controlled open state.",
  defaultOpen: "Initial open state when uncontrolled.", onOpenChange: "Called when it opens or closes.", modal: "Blocks the page behind it while open.",
  orientation: "Layout and arrow-key direction.", name: "Field name for forms.", src: "Image address.", alt: "Text alternative for the image.",
};
const DOM_NOTABLE = ["disabled", "required", "placeholder", "rows"];
/** Names a component's destructuring takes out of its props: ({ disabled, id, ...rest }). */
function destructured(sf, compName) {
  const out = new Set();
  const visit = (n) => {
    if ((ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n)) && n.name?.text?.replace(/Render$/, "") === compName) {
      const p = n.parameters[0];
      if (p && ts.isObjectBindingPattern(p.name)) for (const el of p.name.elements) if (!el.dotDotDotToken) out.add((el.propertyName ?? el.name).getText(sf));
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
/** A component's props: declared in Seed's source, its cva variants, and the notable ones it takes from React or Radix. */
function propsOf(checker, sf, comp) {
  const decl = comp.node;
  const nameNode = ts.isVariableStatement(decl) ? decl.declarationList.declarations.find((d) => d.name.getText(sf) === comp.name)?.name : decl.name;
  if (!nameNode) return [];
  const type = checker.getTypeAtLocation(nameNode);
  const sig = type.getCallSignatures()[0];
  const param = sig?.getParameters()[0];
  if (!param) return [];
  const ptype = checker.getTypeOfSymbolAtLocation(param, nameNode);
  const defaults = defaultsOf(sf, comp.name);
  const out = [];
  for (const sym of checker.getPropertiesOfType(ptype)) {
    const files = (sym.declarations ?? []).map((d) => d.getSourceFile().fileName);
    const own = files.some((f) => f.startsWith(src));
    const cva = files.length > 0 && files.every((f) => f.includes("class-variance-authority"));
    // From Radix: the ones people set. From React's DOM props: only what a field or a button takes in a form.
    const radix = files.some((f) => f.includes("@radix-ui"));
    const notable = NOTABLE.includes(sym.name) && (radix || defaults.has(sym.name) || destructured(sf, comp.name).has(sym.name) || DOM_NOTABLE.includes(sym.name));
    if (!own && !cva && !notable) continue;
    if (["className", "children", "asChild"].includes(sym.name) && !own) continue;
    const t = checker.getTypeOfSymbolAtLocation(sym, nameNode);
    const typeText = checker.typeToString(checker.getNonNullableType(t), undefined, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseSingleQuotesForStringLiteralType).replace(/'/g, '"');
    const description = own || cva ? ts.displayPartsToString(sym.getDocumentationComment(checker)).replace(/\s+/g, " ").trim() : "";
    out.push({ name: sym.name, type: typeText, required: !(sym.flags & ts.SymbolFlags.Optional), default: defaults.get(sym.name), description, fallback: NOTABLE_TEXT[sym.name], literals: literalsOf(checker, t), rank: own ? 0 : cva ? 1 : 2 });
  }
  return out.sort((x, y) => x.rank - y.rank);
}
function literalsOf(checker, t) {
  const n = checker.getNonNullableType(t);
  const parts = n.isUnion() ? n.types : [n];
  if (!parts.every((p) => p.isStringLiteral() || (p.flags & ts.TypeFlags.BooleanLiteral))) return null;
  return parts.filter((p) => p.isStringLiteral()).map((p) => p.value);
}
/** Default values written in the component's destructuring: { size = "md" }. */
function defaultsOf(sf, compName) {
  const out = new Map();
  const visit = (n) => {
    if ((ts.isFunctionExpression(n) || ts.isFunctionDeclaration(n)) && n.name?.text?.replace(/Render$/, "") === compName) {
      const p = n.parameters[0];
      if (p && ts.isObjectBindingPattern(p.name)) for (const el of p.name.elements) {
        if (el.initializer && ts.isIdentifier(el.name)) out.set((el.propertyName ?? el.name).getText(sf), el.initializer.getText(sf));
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
function exportedComponents(sf) {
  const out = [];
  for (const st of sf.statements) {
    if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    const names = declared(st).filter((n) => /^[A-Z]/.test(n) && !/Props$/.test(n) && !/Recipe$/.test(n));
    for (const n of names) {
      if (ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) continue;
      const jsdoc = ts.getJSDocCommentsAndTags(st).map((j) => (typeof j.comment === "string" ? j.comment : "")).join(" ").trim();
      out.push({ name: n, node: st, description: jsdoc });
    }
  }
  return out;
}

const STATE_PREFIX = [
  [/(^|:)hover:/, "hover"], [/(^|:)(focus|focus-visible|focus-within|has-focus-visible):/, "focus"], [/(^|:)active:/, "active"],
  [/(^|:)(disabled|aria-disabled|has-disabled|peer-disabled):/, "disabled"], [/(aria-invalid|\[aria-invalid)/, "invalid"],
  [/data-\[state=checked\]|data-\[state=indeterminate\]|state=checked/, "checked"], [/data-\[state=open\]/, "open"], [/data-\[state=active\]/, "selected"],
  [/data-\[placeholder\]/, "empty"],
];
const { RECIPES } = await import("@flinbu/seed-tokens");
const RECIPE_CLASS = new RegExp(`^(${Object.keys(RECIPES).join("|")})-[a-z]+:`);
const STATE_PROPS = { disabled: "disabled", loading: "loading", invalid: "invalid", checked: "checked", indeterminate: "indeterminate" };

/** Class names written in the code's strings. */
export function classTokens(code) {
  const out = new Set();
  for (const m of code.matchAll(/"([^"\n]*)"|`([^`]*)`/g)) {
    const s = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ");
    for (const t of s.split(/\s+/)) if (/^[!a-z-][\w:\-\[\]()=.,&*>~%/+#!'"]*$/i.test(t) && /[a-z]/.test(t)) out.add(t);
  }
  return [...out];
}
let TOKEN_NAMES = null;
async function tokenNames() {
  if (TOKEN_NAMES) return TOKEN_NAMES;
  const t = await import("@flinbu/seed-tokens");
  const T = t.tokens;
  const names = new Set();
  for (const s of T.semantic) { names.add(s.name); names.add(s.name.replace(/^(bg|text|border)-/, "")); }
  for (const k of ["space", "size", "radius", "control", "shadows", "duration", "easing", "character"]) for (const n of Object.keys(T[k])) { names.add(n); names.add(n.replace(/^(space|radius|easing)-/, "")); }
  for (const f of Object.keys(T.fonts)) names.add(f);
  TOKEN_NAMES = { names, types: new Set(T.typeStyles.map((s) => s.name)) };
  return TOKEN_NAMES;
}
/** The class names that read one of Seed's tokens: bg-accent-solid, rounded-control, p-base, label-label-2-medium… */
export async function tokenUtilities(code) {
  const { names, types } = await tokenNames();
  const out = new Set();
  for (const t of classTokens(code)) {
    const base = t.split(/:(?![^\[(]*[\])])/).pop().replace(/!$/, "").replace(/^-/, "");
    if (/\(--[\w-]+\)|var\(--[\w-]+\)/.test(base)) { out.add(base); continue; }
    if (types.has(base)) { out.add(base); continue; }
    const m = /^(?:bg|text|border(?:-[xytrbl])?|outline|ring|shadow|rounded(?:-[a-z]+)?|h|w|size|min-h|min-w|max-h|max-w|p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|font|ease|duration|inset(?:-[xy])?|top|bottom|left|right|fill|stroke|divide|space-[xy])-(.+)$/.exec(base);
    if (m && names.has(m[1])) out.add(base);
  }
  return [...out].sort();
}

const words = (n) => n.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase()).replace(/ ([A-Z])/g, (_, c) => " " + c.toLowerCase());
const title = (v) => v.replace(/^./, (c) => c.toUpperCase());

const SIZE_WORDS = { xs: "Extra small", sm: "Small", md: "Medium", lg: "Large", xl: "Extra large" };
/** Top-level statements of a file that a node reads, and what those read in turn. */
function localDeps(sf, node, skip) {
  const seen = new Set();
  const queue = [node];
  while (queue.length) {
    const n = queue.shift();
    for (const r of references(n)) {
      const st = sf.statements.find((s) => s !== skip && declared(s).includes(r));
      if (st && !seen.has(st)) { seen.add(st); queue.push(st); }
    }
  }
  return [...seen];
}

async function specOf(name, file, source, checker, prog, docs) {
  const sf = prog.getSourceFile(path.join(src, "components", file + ".tsx"));
  const doc = docs.find((d) => d.slug === (REGISTRY_SLUG[name] ?? file)) ?? null;
  const comps = exportedComponents(sf);
  const main = comps.find((c) => c.name === (MAIN_EXPORT[name] ?? name)) ?? comps[0];
  const raw = propsOf(checker, sf, main).filter((p) => p.name !== "recipe");
  const docProp = (n) => doc?.props?.find((p) => p.name === n || p.name.split(/\s*[/,]\s*/).includes(n));
  const props = raw.map((p) => ({
    name: p.name, type: p.type, required: p.required, ...(p.default ? { default: p.default } : {}),
    description: p.description || docProp(p.name)?.description || p.fallback || `${words(p.name)}.`,
  }));
  // Variants: each value of a prop with a few named values (variant, appearance, size, orientation…).
  const variants = [];
  for (const p of raw) {
    if (!p.literals || p.literals.length < 2 || p.literals.length > 8) continue;
    // In the order the code writes them.
    const at = (v) => { const i = sf.text.search(new RegExp(`["\\s{]${v}["]?:|"${v}"`)); return i < 0 ? Infinity : i; };
    for (const v of [...p.literals].sort((x, y) => at(x) - at(y))) {
      const label = p.name === "size" ? SIZE_WORDS[v] ?? title(v) : p.name === "variant" || p.name === "appearance" ? title(v) : `${title(v)} ${words(p.name).toLowerCase()}`;
      variants.push({ name: label, props: { [p.name]: v } });
    }
  }
  const tokens = await tokenUtilities(source);
  const states = new Set();
  // States Seed's own look styles: recipe classes aside.
  for (const t of classTokens(source)) if (!RECIPE_CLASS.test(t)) for (const [re, s] of STATE_PREFIX) if (re.test(t)) states.add(s);
  for (const c of comps) for (const p of c === main ? raw : []) if (STATE_PROPS[p.name]) states.add(STATE_PROPS[p.name]);
  // Anatomy: each exported part with the tokens its own code uses, then the slots the main part's props fill.
  const anatomy = [];
  for (const c of comps) {
    const code = [c.node, ...localDeps(sf, c.node, c.node)].map((n) => n.getText(sf)).join("\n");
    const partTokens = await tokenUtilities(code);
    anatomy.push({ name: c.name, ...(c.description ? { description: c.description } : {}), tokens: partTokens });
  }
  for (const p of raw) {
    if (!/(icon|Icon|label|description|count|placeholder)$/.test(p.name) || !/ReactNode|IconProp|ReactElement|ComponentType/.test(p.type)) continue;
    anatomy.push({ name: words(p.name), ...(p.description || docProp(p.name)?.description ? { description: p.description || docProp(p.name).description } : {}), tokens: [] });
  }
  return {
    name, file: `${name}.tsx`, exports: comps.map((c) => c.name),
    summary: doc?.description ?? main.description ?? "", anatomy, props, variants, states: [...states].sort(), tokens,
    accessibility: doc?.a11y ?? [],
  };
}

/* ---------- write ---------- */
/** Seed's copyright line, read from the repository's LICENSE. */
const LICENSE_LINE = (() => {
  const file = path.resolve(root, "../../LICENSE");
  const line = fs.existsSync(file) ? /^Copyright .+$/m.exec(fs.readFileSync(file, "utf8"))?.[0] : null;
  return line ?? "Copyright (c) Felipe Linares";
})();
export async function generate() {
  const version = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8")).version;
  const prog = program();
  const checker = prog.getTypeChecker();
  const docs = await registry();
  const sources = {}, specs = {};
  for (const [name, file] of Object.entries(STARTERS)) {
    const { imports, body, files } = inline(path.join(src, "components", file + ".tsx"));
    const head = [
      `// ${name}: Seed's ${name} as one file, generated from @flinbu/seed ${version} (${files.join(", ")}).`,
      `// Self-contained: it imports only ${[...new Set(imports.map((l) => /from "([^"]+)"/.exec(l)[1]))].join(", ")}. Styles are Seed's token utilities.`,
      `// ${LICENSE_LINE}`,
      `// Licensed under the MIT License: keep this notice in copies. https://github.com/flinbu/seed`,
    ];
    const code = `${SERVER_SAFE.has(file) ? "" : '"use client";\n'}${head.join("\n")}\n${imports.join("\n")}\n\n${body}`;
    sources[name] = code;
    specs[name] = await specOf(name, file, code, checker, prog, docs);
  }
  const out = `// Generated by scripts/sources.mjs from the components' code. Do not edit.
/* eslint-disable */
export type RawSourceName = ${Object.keys(sources).map((n) => JSON.stringify(n)).join(" | ")};
export const RAW_SOURCES: Record<RawSourceName, string> = ${JSON.stringify(sources, null, 2)};
export const RAW_SPECS: Record<string, unknown> = ${JSON.stringify(specs, null, 2)};
export const SOURCES_VERSION = ${JSON.stringify(version)};
`;
  fs.mkdirSync(path.join(src, "sources"), { recursive: true });
  const target = path.join(src, "sources", "generated.ts");
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== out) fs.writeFileSync(target, out);
  console.log(`seed: ${Object.keys(sources).length} single-file sources`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await generate();
