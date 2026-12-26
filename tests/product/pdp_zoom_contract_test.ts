import { assert, assertMatch, assertStringIncludes } from "@std/assert";

const pdp = await Deno.readTextFile("static/css/pages/pdp.css");
const island = await Deno.readTextFile("islands/EditorialProduct.tsx");
const home = await Deno.readTextFile("static/css/pages/home.css");

Deno.test("a foto em tela cheia fica acima da película escura", async () => {
  const layer = await Deno.readTextFile(
    "static/css/pages/pdp-recommendations.css",
  );
  const overlay = Number(
    layer.match(/\.overlay \{[^}]*z-index: (\d+)/)?.[1],
  );
  const lightbox = Number(
    pdp.match(/\.esm-lightbox \{[^}]*z-index:\s*(\d+)/)?.[1],
  );
  assert(lightbox > overlay, `${lightbox} precisa passar de ${overlay}`);
});

Deno.test("ampliar pelo botão parte do centro e o arraste segue o dedo", () => {
  assertMatch(
    island,
    /on\("zoomInBtn", \(\) => \{\s*if \(zoom <= 1\) setOrigin\(50, 50\);/,
  );
  assertStringIncludes(island, 'classList.add("is-dragging")');
  assertMatch(pdp, /\.is-dragging \.stage-canvas \{ transition:none/);
});

Deno.test("no celular, miniaturas sem barra e vitrine em carrossel", () => {
  assertMatch(pdp, /\.thumb-rail \{[^}]*scrollbar-width:none/);
  assertStringIncludes(home, "scroll-snap-type: x mandatory;");
  assert(!home.includes(".esh-grid.is-cols-3 > :nth-child(3)"));
});
