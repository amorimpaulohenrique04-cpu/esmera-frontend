// Mapeia a cascata de CSS do site: ordem de carga, regras, !important,
// cores hexadecimais, variáveis definidas/usadas e seletores sobrescritos
// por folhas posteriores. Uso: node redesign/scripts/css-map.mjs > saida.json
import { readFileSync } from "node:fs";

// Ordem real de <link> em routes/_app.tsx (rota em que carrega).
const ORDER = [
  ["styles.css", "todas (gerado pelo Tailwind)"],
  ["esmera-master.css", "todas"],
  ["esmera-finish.css", "todas"],
  ["esmera-commerce-refine.css", "todas"],
  ["esmera-product-modal.css", "sob demanda (modal)"],
  ["esmera-matter-interaction.css", "home"],
  ["esmera-home-art-direction-v2.css", "home"],
  ["esmera-home-length-refinement-v3.css", "home"],
  ["esmera-catalog-v2.css", "coleção"],
  ["esmera-collection-filter-v3.css", "coleção"],
  ["esmera-collection-pagination.css", "coleção"],
  ["esmera-header.css", "todas"],
  ["esmera-shell-cro-v1.css", "todas"],
  ["esmera-product-card.css", "home, coleção, favoritos"],
  ["esmera-frame-personalization.css", "todas"],
  ["esmera-motion-v2.css", "todas"],
  ["esmera-accessibility-p1-v1.css", "todas"],
  ["esmera-about-page.css", "sobre / a-esmera"],
  ["esmera-footer.css", "todas"],
  ["esmera-mobile-recovery-v4.css", "todas"],
  ["esmera-gift-line.css", "presenteáveis"],
  ["esmera-gift-popup.css", "todas"],
];

const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// Parser simples: devolve [{selector, decls, media}] (suficiente para mapear).
function rules(css) {
  const out = [];
  const stack = [];
  let buf = "";
  for (const ch of strip(css)) {
    if (ch === "{") {
      stack.push(buf.trim());
      buf = "";
    } else if (ch === "}") {
      const sel = stack.pop();
      if (sel !== undefined && buf.trim() && !sel.startsWith("@")) {
        const media = stack.filter((s) => s.startsWith("@")).join(" ");
        out.push({ selector: sel.replace(/\s+/g, " "), decls: buf.trim(), media });
      }
      buf = "";
    } else buf += ch;
  }
  return out;
}

const report = [];
const seen = new Map(); // selector|media -> [file, props]
const allHex = new Map();
for (const [file, scope] of ORDER) {
  const path = file === "styles.css" ? "static/tailwind.css" : `static/${file}`;
  let css = "";
  try { css = readFileSync(path, "utf8"); } catch { report.push({ file, missing: true }); continue; }
  const rs = rules(css);
  const hex = [...strip(css).matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0].toLowerCase());
  for (const h of hex) allHex.set(h, (allHex.get(h) ?? 0) + 1);
  const defines = [...new Set([...strip(css).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]))];
  const uses = [...new Set([...strip(css).matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]))];
  const overrides = {}; // earlier file -> count of selectors this file redeclares
  for (const r of rs) {
    const key = r.media + "|" + r.selector;
    const props = new Set(r.decls.split(";").map((d) => d.split(":")[0].trim()).filter(Boolean));
    const prev = seen.get(key);
    if (prev && prev.file !== file) {
      const clash = [...props].some((p) => prev.props.has(p));
      if (clash) overrides[prev.file] = (overrides[prev.file] ?? 0) + 1;
    }
    seen.set(key, { file, props: new Set([...(prev?.props ?? []), ...props]) });
  }
  report.push({
    file, scope,
    lines: css.split("\n").length,
    rules: rs.length,
    important: (strip(css).match(/!important/g) ?? []).length,
    hexDistinct: new Set(hex).size,
    defines, uses: uses.length,
    overridesEarlier: overrides,
  });
}
console.log(JSON.stringify({
  report,
  hexDistinctAll: allHex.size,
  hexTop: [...allHex.entries()].sort((a, b) => b[1] - a[1]),
}, null, 1));
