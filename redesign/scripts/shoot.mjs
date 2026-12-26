// Screenshots de página inteira para o redesign (antes/depois de cada fase).
// Uso: node redesign/scripts/shoot.mjs <pasta-de-saida> [baseURL]
// Requer o pacote "playwright" instalado fora do projeto, apontado por PW_DIR
// (pasta que contém node_modules/playwright).
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const { chromium } = createRequire(join(process.env.PW_DIR ?? ".", "x.js"))(
  "playwright",
);

const outDir = process.argv[2];
const base = process.argv[3] ?? "http://localhost:8000";
if (!outDir) throw new Error("informe a pasta de saída");
mkdirSync(outDir, { recursive: true });

const WIDTHS = [375, 768, 1440];
const PAGES = [
  ["home", "/"],
  ["escultura", "/colecao/escultura"],
  ["pecas", "/colecao/pecas"],
  ["kits", "/colecao/kits"],
  ["presenteaveis", "/colecao/presenteaveis"],
  ["colecoes", "/colecao/colecoes"],
  ["a-esmera", "/pagina/a-esmera"],
  ["modal", "/colecao?produto=escultura-em-mica-com-borboleta"],
];

const settle = async (page) => {
  // Rola devagar para disparar lazy-load e as revelações por scroll.
  await page.evaluate(async () => {
    const step = Math.max(300, innerHeight * 0.6);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle").catch(() => {});
  // Espera as imagens; as que falharam (ex.: fotos servidas pelo Google
  // Drive) são recarregadas até 3 vezes para a captura ser comparável.
  await page.evaluate(async () => {
    const done = (img) => img.complete;
    const broken = () =>
      [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.src);
    for (let attempt = 0; attempt < 4; attempt++) {
      const t0 = Date.now();
      while ([...document.images].some((i) => !done(i)) && Date.now() - t0 < 15000) {
        await new Promise((r) => setTimeout(r, 200));
      }
      const bad = broken();
      if (!bad.length || attempt === 3) break;
      for (const i of bad) {
        const u = new URL(i.src);
        u.searchParams.set("_retry", String(attempt + 1));
        i.removeAttribute("srcset");
        i.src = u.toString();
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  });
  await page.waitForTimeout(900);
};

// Guarda contra o servidor de dev do Fresh servir CSS vazio depois de uma
// edição (ele guarda o tamanho dos estáticos na partida): aborta a captura.
{
  const html = await (await fetch(base + "/")).text();
  const hrefs = [...html.matchAll(/href="([^"]+\.css[^"]*)"/g)]
    .map((m) => m[1].replaceAll("&amp;", "&"));
  for (const h of hrefs) {
    const body = await (await fetch(new URL(h, base))).text();
    if (!body.length) {
      throw new Error(`CSS vazio servido em ${h}: reinicie o servidor de dev`);
    }
  }
}

const log = [];
const browser = await chromium.launch();
for (const width of WIDTHS) {
  const height = width === 375 ? 812 : width === 768 ? 1024 : 900;
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: process.env.REDUCED ? "reduce" : "no-preference",
  });
  // Pop-up de Presenteáveis suprimido nas capturas comuns.
  await context.addInitScript(() => {
    try { sessionStorage.setItem("esmera:gift-popup-seen", "1"); } catch { /* armazenamento bloqueado: segue sem ele */ }
  });
  const page = await context.newPage();
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(String(e)));

  for (const [name, path] of PAGES) {
    errors.length = 0;
    await page.goto(base + path, { waitUntil: "load", timeout: 90_000 });
    await settle(page);
    // O modal fixo não aparece numa captura "fullPage"; capturamos a janela.
    const fullPage = name !== "modal";
    await page.screenshot({ path: join(outDir, `${name}-${width}.png`), fullPage });
    log.push({ width, name, path, title: await page.title(), errors: [...errors] });
  }

  // Carrinho vazio.
  await page.goto(base + "/", { waitUntil: "load" });
  await page.evaluate(() => localStorage.removeItem("esmera-cart-v2"));
  await page.reload({ waitUntil: "load" });
  await page.waitForTimeout(800);
  await page.locator('button[aria-label*="itens"]').first().click();
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(outDir, `carrinho-vazio-${width}.png`) });

  // Carrinho com um item: adiciona pelo modal.
  await page.goto(base + PAGES.at(-1)[1], { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const add = page.getByRole("button", { name: /adicionar/i }).first();
  if (await add.count()) {
    await add.click();
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(outDir, `carrinho-item-apos-adicionar-${width}.png`) });
    await page.keyboard.press("Escape");
    await page.goto(base + "/", { waitUntil: "load" });
    await page.waitForTimeout(800);
    await page.locator('button[aria-label*="itens"]').first().click();
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(outDir, `carrinho-item-${width}.png`) });
  } else {
    log.push({ width, name: "carrinho-item", errors: ["botão Adicionar não encontrado"] });
  }
  await context.close();

  // Pop-up de entrada, como o visitante vê.
  const fresh = await browser.newContext({ viewport: { width, height } });
  const p2 = await fresh.newPage();
  await p2.goto(base + "/", { waitUntil: "load" });
  await p2.waitForTimeout(3500);
  await p2.screenshot({ path: join(outDir, `popup-${width}.png`) });
  await fresh.close();
}
await browser.close();
console.log(JSON.stringify(log, null, 1));
