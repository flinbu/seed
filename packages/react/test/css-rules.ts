/** Every style rule in compiled CSS (nesting included), keyed by the class it starts from: the rest of its selector
 * chain with its at-rules, and its declarations. */
export type Rule = { cls: string; context: string; decls: string[] };
export function rulesOf(css: string): Rule[] {
  const out: Rule[] = [];
  const stack: string[] = [];
  let buf = "";
  for (const ch of css) {
    if (ch === "{") { stack.push(buf.trim()); buf = ""; continue; }
    if (ch === "}") {
      const chain = [...stack];
      stack.pop();
      const decls = buf.split(";").map((d) => d.trim()).filter((d) => d && !d.startsWith("@"));
      buf = "";
      if (!decls.length) continue;
      const at = chain.findIndex((h) => !h.startsWith("@") && /\.((?:\\.|[\w-])+)/.test(h));
      if (at < 0) continue;
      const m = /\.((?:\\.|[\w-])+)/.exec(chain[at])!;
      const cls = m[1].replace(/\\(.)/g, "$1");
      const rest = [chain[at].slice(0, m.index) + chain[at].slice(m.index + m[0].length), ...chain.slice(at + 1)];
      const ats = chain.slice(0, at).filter((h) => !h.startsWith("@layer"));
      out.push({ cls, context: [...ats, ...rest].map((x) => x.trim()).filter(Boolean).join(" | "), decls });
      continue;
    }
    if (ch === ";" && !stack.length) { buf = ""; continue; }
    buf += ch;
  }
  return out;
}
