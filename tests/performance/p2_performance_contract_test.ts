import { assert, assertFalse, assertStringIncludes } from "@std/assert";

async function exists(path: string): Promise<boolean> {
  try {
    await Deno.stat(path);
    return true;
  } catch {
    return false;
  }
}

Deno.test("P2 keeps dead/override layers removed", async () => {
  assertFalse(await exists("static/esmera-collection-filter-label-fix.css"));
  assertFalse(await exists("static/esmera-header-proportions.css"));
  assertFalse(await exists("islands/BuyFlow.tsx"));
  assertFalse(await exists("islands/MenuNavigationCoordinator.tsx"));
  assertFalse(await exists("islands/ProductModalLinkSync.tsx"));

  const app = await Deno.readTextFile("routes/_app.tsx");
  assertFalse(app.includes("esmera-collection-filter-label-fix.css"));
  assertFalse(app.includes("esmera-header-proportions.css"));
});

Deno.test("P2 serves responsive Payload media instead of fixed oversized images", async () => {
  const media = await Deno.readTextFile(
    "components/esmera/ResponsiveMedia.tsx",
  );
  const cards = await Deno.readTextFile("components/esmera/ObjectCard.tsx");
  const carousel = await Deno.readTextFile("islands/HeroCarousel.tsx");

  assertStringIncludes(media, "payloadMediaSrcSet");
  assertStringIncludes(media, "srcSet={srcSet}");
  assert(
    cards.includes('fetchPriority={priority ? "high" : "auto"}') ||
      cards.includes('fetchPriority: priority ? "high" : "auto"'),
    "Product cards must prioritize visible media in both supported JSX forms",
  );
  assertStringIncludes(carousel, "firstDesktopSrc");
  assertStringIncludes(carousel, 'priority={active === 0 ? "high" : "low"}');
});

Deno.test("P2 folds global coordination into existing islands", async () => {
  const layout = await Deno.readTextFile(
    "components/esmera/StorefrontLayout.tsx",
  );
  const header = await Deno.readTextFile("islands/EsmeraHeader.tsx");
  const modal = await Deno.readTextFile("islands/ProductModal.tsx");

  assertFalse(layout.includes("<MenuNavigationCoordinator"));
  assertFalse(layout.includes("<ProductModalLinkSync"));
  assertStringIncludes(header, "useMenuNavigationCoordinator();");
  assertStringIncludes(modal, "useProductModalLinkSync();");
});

Deno.test("P2 CSS source budgets stay bounded", async () => {
  // Fused sheets (redesign, Fase 0) keep the sum of their sources' budgets;
  // sources that had no budget count at their size at fusion time.
  const budgets: Record<string, number> = {
    // master 40k + commerce-refine 17k + finish (15.5k, unbudgeted)
    "static/css/base.css": 72_000,
    // header 22k + shell-cro-v1 (3.6k, unbudgeted)
    "static/css/shell.css": 26_000,
    "static/css/components/product-card.css": 22_000,
    // 22k + redesign Fase 3 (miniaturas, seções, quantidade e nota: ~6k)
    "static/css/components/product-modal.css": 28_000,
    // catalog-v2 17k + collection-filter-v3 15k + pagination (4k, unbudgeted)
    "static/css/pages/colecao.css": 36_000,
    // art-direction-v2 19k + length-refinement-v3 16k + matter (2.8k)
    "static/css/pages/home.css": 38_000,
  };

  for (const [path, maxBytes] of Object.entries(budgets)) {
    const bytes = (await Deno.readFile(path)).byteLength;
    assert(
      bytes <= maxBytes,
      `${path} is ${bytes} bytes; P2 budget is ${maxBytes}`,
    );
  }
});
