// Funde folhas de CSS que já carregam em sequência (nada entre elas) e
// remove declarações mortas dentro do resultado.
//
// Uso: PW_DIR=<pasta com node_modules/postcss> node redesign/scripts/fuse-css.mjs \
//        <saida.css> <entrada1.css> <entrada2.css> ...
//
// Por que é seguro:
// - Concatenar folhas contíguas, na mesma ordem, preserva a cascata.
// - Uma declaração só é removida quando, mais abaixo no MESMO arquivo, há outra
//   com a mesma propriedade, no mesmo seletor (texto idêntico, portanto mesma
//   especificidade) e no mesmo contexto de @media/@supports. A de baixo sempre
//   vence, a não ser que a de cima tenha !important e a de baixo não — nesse
//   caso as duas ficam.
// - Não mexe em @keyframes, @font-face nem em propriedades repetidas dentro
//   da mesma regra (podem ser fallback, ex.: height: 100vh; height: 100dvh).
// - Fallback entre regras: se a de baixo usa unidade/função que o navegador
//   pode não ter (dvh, svh, lvh, :has, color-mix…), a de cima fica.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join } from "node:path";

const postcss = createRequire(join(process.env.PW_DIR ?? ".", "x.js"))("postcss");
const [out, ...inputs] = process.argv.slice(2);
if (!out || inputs.length < 1) throw new Error("uso: fuse-css <saida> <entradas…>");

const FALLBACK_RISK = /\b(dvh|svh|lvh|dvw|svw|lvw|cqi|cqw|cqh)\b|color-mix\(|light-dark\(|round\(/;

const root = postcss.root();
for (const f of inputs) {
  const part = postcss.parse(readFileSync(f, "utf8"), { from: f });
  part.prepend(postcss.comment({ text: ` ── origem: ${basename(f)} ── ` }));
  root.append(part.nodes);
}

const context = (node) => {
  const chain = [];
  for (let p = node.parent; p && p.type !== "root"; p = p.parent) {
    if (p.type === "atrule") chain.unshift(`@${p.name} ${p.params}`.replace(/\s+/g, " "));
  }
  return chain.join(" > ");
};
const inKeyframes = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === "atrule" && /keyframes$/i.test(p.name)) return true;
  }
  return false;
};

// Percorre de baixo para cima guardando o que já foi declarado depois.
const rules = [];
root.walkRules((r) => { if (!inKeyframes(r)) rules.push(r); });
const later = new Map(); // chave contexto|seletor|prop -> {important, value}
let removed = 0;
for (let i = rules.length - 1; i >= 0; i--) {
  const r = rules[i];
  const key = context(r) + "|" + r.selector.replace(/\s+/g, " ").trim();
  const decls = r.nodes.filter((n) => n.type === "decl");
  const propsHere = new Map();
  for (const d of decls) propsHere.set(d.prop, (propsHere.get(d.prop) ?? 0) + 1);
  for (const d of decls) {
    const k = key + "|" + d.prop;
    const after = later.get(k);
    const repeatedInRule = propsHere.get(d.prop) > 1;
    if (after && !repeatedInRule && !(d.important && !after.important) &&
        !FALLBACK_RISK.test(after.value)) {
      d.remove();
      removed++;
    }
  }
  for (const d of decls) {
    const k = key + "|" + d.prop;
    if (!later.has(k)) later.set(k, { important: d.important, value: d.value });
  }
}
// Remove regras e at-rules que ficaram vazias.
let emptied = 0;
root.walk((n) => {
  if ((n.type === "rule" || n.type === "atrule") && n.nodes && !n.nodes.some((c) => c.type !== "comment")) {
    if (n.type === "atrule" && !/^(media|supports|layer|container)$/i.test(n.name)) return;
    n.remove();
    emptied++;
  }
});

const header = `/* Gerado pela fusão de: ${inputs.map((f) => basename(f)).join(", ")}.\n` +
  ` * Ordem preservada; ${removed} declarações sobrescritas no próprio arquivo foram removidas.\n */\n`;
writeFileSync(out, header + root.toString().trim() + "\n");
console.log(JSON.stringify({ out, removed, emptied }));
