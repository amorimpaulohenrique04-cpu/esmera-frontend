import { assertEquals, assertStringIncludes } from "@std/assert";
import { renderToString } from "preact-render-to-string";
import CollectionProductCard from "../../components/esmera/CollectionProductCard.tsx";
import { repeatedTitleDetails } from "../../components/esmera/ObjectCard.tsx";
import {
  type StoredCartItem,
  storedToProduct,
} from "../../lib/esmera/cartStorage.ts";
import { storefrontProduct } from "./_product_fixture.ts";

Deno.test("collection card shows the detail when given", () => {
  const html = renderToString(
    <CollectionProductCard
      product={storefrontProduct()}
      detail="Com tampa"
      onQuick={() => {}}
    />,
  );
  assertStringIncludes(html, "collection-card-title-detail");
  assertStringIncludes(html, "Com tampa");
});

const named = (id: string, name: string, subtitle: string) =>
  storefrontProduct({
    id,
    title: name,
    subtitle,
    identity: { name, pieceType: "Organizador", material: "Bege Bahia" },
  });

Deno.test("repeated names get their own detail", () => {
  const details = repeatedTitleDetails([
    named("1", "Organizador", "Com tampa"),
    named("2", "Organizador", "Sem tampa"),
  ]);
  assertEquals(details.get("1"), "Com tampa");
  assertEquals(details.get("2"), "Sem tampa");
});

Deno.test("unique names get no detail even with a subtitle", () => {
  const details = repeatedTitleDetails([
    named("1", "Vaso", "Pequeno"),
    named("2", "Bandeja", "Grande"),
  ]);
  assertEquals(details.size, 0);
});

const stored: StoredCartItem = {
  id: "650",
  slug: "organizador",
  title: "Organizador de Lavabo em Bege Bahia",
  image: "/o.jpg",
  alt: "Organizador",
  availability: "available",
  priceMode: "fixed",
  priceCents: 39000,
  formattedPrice: "R$ 390,00",
  quantity: 1,
};

Deno.test("stored cart item without subtitle still loads", () => {
  assertEquals(storedToProduct(stored).subtitle, undefined);
  assertEquals(
    storedToProduct({ ...stored, subtitle: "Com tampa" }).subtitle,
    "Com tampa",
  );
});

Deno.test("grids and cart pass the same-name detail", async () => {
  const collection = await Deno.readTextFile("islands/CollectionEditorial.tsx");
  const pdp = await Deno.readTextFile("islands/EditorialProduct.tsx");
  const header = await Deno.readTextFile("islands/EsmeraHeader.tsx");
  for (const source of [collection, pdp, header]) {
    assertStringIncludes(source, "repeatedTitleDetails(");
  }
  assertStringIncludes(collection, "detail={details.get(product.id)}");
  assertStringIncludes(pdp, "detail={relatedDetails.get(p.id)}");
  assertStringIncludes(header, "cartDetails.get(item.product.id)");
  // A mensagem enviada ao WhatsApp não muda.
  assertEquals(header.includes("cartDetails.get(item.product.id)}\\n"), false);
});
