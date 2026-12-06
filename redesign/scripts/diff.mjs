// Compara duas pastas de screenshots, arquivo a arquivo.
// Uso: PW_DIR=<pasta com node_modules> node redesign/scripts/diff.mjs <antes> <depois> [saida-diffs]
// Imprime a % de pixels diferentes e grava imagens de diferença na saída.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const req = createRequire(join(process.env.PW_DIR ?? ".", "x.js"));
const { PNG } = req("pngjs");
const pixelmatch = req("pixelmatch");

const [a, b, out] = process.argv.slice(2);
if (out) mkdirSync(out, { recursive: true });
const rows = [];
for (const f of readdirSync(a).filter((x) => x.endsWith(".png")).sort()) {
  if (!existsSync(join(b, f))) { rows.push([f, "ausente"]); continue; }
  const A = PNG.sync.read(readFileSync(join(a, f)));
  const B = PNG.sync.read(readFileSync(join(b, f)));
  if (A.width !== B.width || A.height !== B.height) {
    rows.push([f, `tamanho ${A.width}x${A.height} -> ${B.width}x${B.height}`]);
    continue;
  }
  const D = new PNG({ width: A.width, height: A.height });
  const n = pixelmatch(A.data, B.data, D.data, A.width, A.height, { threshold: 0.1 });
  const pct = (100 * n) / (A.width * A.height);
  rows.push([f, pct.toFixed(3) + "%"]);
  if (out && n > 0) writeFileSync(join(out, f), PNG.sync.write(D));
}
for (const [f, r] of rows) console.log(r.padStart(12), f);
