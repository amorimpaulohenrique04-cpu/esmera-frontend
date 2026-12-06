// Fase 0: troca hexadecimais soltos por tokens sem mudança visual perceptível.
// Exatos (ΔE 0) e quase-duplicados (ΔE ≤ 3), conforme redesign/mapa-cores.md.
// Ignora esmera-frame-personalization.css (ouro/prata são cores de moldura).
// Uso: node redesign/scripts/hex-to-tokens.mjs [--dry]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const MAP = {
  // exatos
  "f3f0e8": "var(--color-bg)",
  "e9e5dc": "var(--color-bg-alt)",
  "262724": "var(--color-ink)",
  "565954": "var(--color-ink-2)",
  "1f4438": "var(--color-action)",
  "173a33": "var(--color-action-hover)",
  "62645f": "var(--muted)",
  "111210": "var(--black)",
  "2d6a63": "var(--accent)",
  // quase-duplicados
  "f4f1e9": "var(--color-bg)",
  "f4f0e9": "var(--color-bg)",
  "f4f1ea": "var(--color-bg)",
  "f7f1e7": "var(--color-inverse)",
  "62635e": "var(--muted)",
  "62635d": "var(--muted)",
  "5f615a": "var(--muted)",
  "686963": "var(--muted)",
  "ebe4d9": "var(--color-bg-alt)",
  "efe7da": "var(--color-bg-alt)",
  "e1ddd4": "var(--color-bg-alt)",
  "24231f": "var(--color-ink)",
  "1f211e": "var(--color-ink)",
};
const SKIP = new Set(["esmera-frame-personalization.css"]);
const dry = process.argv.includes("--dry");
const re = new RegExp(`#(${Object.keys(MAP).join("|")})(?![0-9a-f])`, "gi");

let total = 0;
for (const f of readdirSync("static").filter((x) => /^esmera-.*\.css$/.test(x))) {
  if (SKIP.has(f)) continue;
  const src = readFileSync(`static/${f}`, "utf8");
  let n = 0;
  const out = src.replace(re, (_m, hex) => (n++, MAP[hex.toLowerCase()]));
  if (n) {
    total += n;
    console.log(String(n).padStart(3), f);
    if (!dry) writeFileSync(`static/${f}`, out);
  }
}
console.log("total", total, dry ? "(simulação)" : "");
