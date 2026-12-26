import { assertFalse, assertStringIncludes } from "@std/assert";
import { renderToString } from "preact-render-to-string";
import ObjectCard from "../../components/esmera/ObjectCard.tsx";
import { storefrontProduct } from "./_product_fixture.ts";

Deno.test("home card links to its product page", () => {
  const html = renderToString(<ObjectCard item={storefrontProduct()} />);
  assertStringIncludes(html, 'href="/produto/ponta-de-esmeralda"');
  assertFalse(html.includes('<button class="esv-product-modal-trigger'));
});
