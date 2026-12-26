import { assertEquals } from "@std/assert";
import {
  heroFor,
  stateForSlug,
  stoneOptions,
} from "../../lib/esmera/collectionEditorial.ts";

const facets = [
  { value: "colecao-dolomita-amarela", label: "Dolomita amarela", count: 10 },
  { value: "colecao-dolomita-laranja", label: "Dolomita laranja", count: 3 },
  { value: "kits", label: "KITS", count: 18 },
  { value: "lavabo", label: "LAVABO", count: 44 },
  { value: "bandejas", label: "BANDEJAS", count: 15 },
];

Deno.test("cada /colecao/[slug] abre a vitrine já filtrada pela categoria", () => {
  const params = new URLSearchParams();
  const stone = stateForSlug("colecao-dolomita-laranja", params, facets);
  const tab = stateForSlug("kits", params, facets);
  const line = stateForSlug("lavabo", params, facets);
  const sub = stateForSlug("bandejas", params, facets);
  if (stone?.stone !== "colecao-dolomita-laranja") throw new Error("pedra");
  if (tab?.category !== "kits") throw new Error("categoria");
  if (line?.lines.join() !== "lavabo") throw new Error("linha");
  if (sub?.category !== "bandejas") throw new Error("subcategoria");
  if (stateForSlug("nao-existe", params, facets) !== null) {
    throw new Error("slug desconhecido usa a coleção padrão");
  }
  const mixed = stateForSlug(
    "kits",
    new URLSearchParams("pedra=colecao-dolomita-amarela"),
    facets,
  );
  if (
    mixed?.stone !== "colecao-dolomita-amarela" || mixed.category !== "kits"
  ) {
    throw new Error("os parâmetros completam a categoria da página");
  }
});

Deno.test("Dolomita laranja não usa o texto da Dolomita amarela", () => {
  const laranja = stoneOptions(facets).find((s) =>
    s.slug === "colecao-dolomita-laranja"
  );
  const hero = heroFor(laranja, "Texto do CMS");
  if (hero.title !== "Dolomita laranja." || hero.desc !== "Texto do CMS") {
    throw new Error(JSON.stringify(hero));
  }
});

Deno.test("/colecao is named Todas as peças", async () => {
  const { DEFAULT_HERO } = await import(
    "../../lib/esmera/collectionEditorial.ts"
  );
  assertEquals(DEFAULT_HERO.title, "Todas as peças.");
  assertEquals(DEFAULT_HERO.eyebrow, "Curadoria em pedra natural");
  const island = await Deno.readTextFile("islands/CollectionEditorial.tsx");
  const route = await Deno.readTextFile("routes/colecao/index.tsx");
  assertEquals(island.match(/>\s*Coleção\s*</g), null);
  assertEquals(island.match(/>\s*Todas as peças\s*</g)?.length, 2);
  assertEquals(route.includes('catalog.title || "Todas as peças"'), true);
});

Deno.test("phones skip the collection intro so the pieces come first", async () => {
  const css = await Deno.readTextFile("static/css/pages/colecao-editorial.css");
  const phone = css.split("@media (max-width: 767px) {").slice(1).join("\n");
  const rule = phone.match(/\.hero-desc\s*\{([^}]*)\}/)?.[1] ?? "";
  assertEquals(/display:\s*none/.test(rule), true);
});
