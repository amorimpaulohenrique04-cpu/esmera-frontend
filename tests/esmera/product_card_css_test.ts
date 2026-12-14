import { readCssSegment } from "../_css_segments.ts";
import {
  assert,
  assertEquals,
  assertFalse,
  assertStringIncludes,
} from "@std/assert";

Deno.test("product card stylesheet is the only owner of card presentation", async () => {
  const [
    catalog,
    finish,
    master,
    homeArt,
    card,
    app,
    component,
    buyButton,
    header,
  ] = await Promise.all([
    readCssSegment("static/css/pages/colecao.css", "esmera-catalog-v2.css"),
    readCssSegment("static/css/base.css", "esmera-finish.css"),
    readCssSegment("static/css/base.css", "esmera-master.css"),
    // Fase 4: home.css foi reescrito inteiro (classes esh-*), sem segmentos.
    Deno.readTextFile("static/css/pages/home.css"),
    Deno.readTextFile("static/css/components/product-card.css"),
    Deno.readTextFile("routes/_app.tsx"),
    Deno.readTextFile("components/esmera/ObjectCard.tsx"),
    Deno.readTextFile("islands/BuyButton.tsx"),
    Deno.readTextFile("islands/EsmeraHeader.tsx"),
  ]);

  for (const legacy of [catalog, finish, master]) {
    assertFalse(legacy.includes(".esv-product-card"));
    assertFalse(legacy.includes(".esv-product-card-copy"));
  }
  assertFalse(finish.includes(".esv-product-actions button"));
  assertFalse(/(^|,)\s*\.esv-product-actions button/m.test(master));

  assertStringIncludes(
    card,
    ".esv-collection-v2-grid > .esv-product-card",
  );
  assertStringIncludes(card, ".esv-product-shelf > .esv-product-card");
  // O botão de compra saiu do card; .esv-card-cta segue para a linha de presentes.
  assertStringIncludes(card, ".esv-card-cta {");
  assertStringIncludes(card, 'font-family: "Inter", sans-serif');
  // Fase 2: foto horizontal 3:2 (formato das capas); foco ou foto inteira por peça.
  assertStringIncludes(card, "aspect-ratio: 3 / 2;");
  assertFalse(card.includes("aspect-ratio: 3 / 4;"));
  assertFalse(card.includes("aspect-ratio: 3 / 2 !important"));
  assertStringIncludes(card, ".esv-product-card .esv-product-media > img");
  assertStringIncludes(card, "object-fit: cover");
  assertStringIncludes(card, "object-position: var(--card-focus, 50% 50%)");
  assertStringIncludes(card, ".esv-product-card.is-fit-contain");
  assertFalse(card.includes("scale(1.025)"));
  assertStringIncludes(
    card,
    "grid-template-columns: repeat(3, minmax(0, 1fr))",
  );
  assertStringIncludes(
    card,
    "grid-template-columns: repeat(2, minmax(0, 1fr))",
  );
  // Card: matéria, nome e preço; sem parcelas nem botão de compra.
  assertStringIncludes(card, ".esv-card-material");
  assertStringIncludes(card, ".esv-card-title");
  assertStringIncludes(card, ".esv-card-price");
  assertFalse(card.includes(".esv-card-installment"));
  assertFalse(card.includes(".esv-card-action-slot"));
  assertStringIncludes(card, ".esv-product-card-copy");
  assertStringIncludes(card, "z-index: 3;");
  // Favorito: só no hover em telas com mouse; ícone sem círculo no toque.
  assertStringIncludes(card, ".esv-product-card:hover .esv-card-wishlist");
  assertStringIncludes(card, "@media (hover: hover) and (pointer: fine)");
  assertStringIncludes(card, "@media (max-width: 639px)");
  assertStringIncludes(card, "background: transparent");
  assertFalse(card.includes("border-top: 1px solid var(--product-card-line)"));

  assertStringIncludes(card, ".esv-product-card .esv-product-image-detail");
  assertStringIncludes(card, "opacity: 0;");
  assertStringIncludes(
    card,
    ".esv-product-card.has-detail.is-hover-ready:hover .esv-product-image-primary",
  );
  assertStringIncludes(
    card,
    ".esv-product-card.has-detail.is-hover-ready:hover .esv-product-image-detail",
  );
  assertFalse(master.includes(".esv-product-media img"));
  assertFalse(homeArt.includes("aspect-ratio: 3 / 2 !important"));
  assertFalse(homeArt.includes("object-fit: contain !important"));
  assertFalse(
    homeArt.includes(".esv-selected .esv-product-card .esv-product-media img"),
  );
  assertStringIncludes(card, "@media (prefers-reduced-motion: reduce)");

  assertFalse(component.includes("esv-card-installment"));
  assertFalse(component.includes("esv-card-action-slot"));
  assertFalse(component.includes("BuyButton"));
  assertFalse(component.includes("style={{ aspectRatio"));
  assertFalse(component.includes("compactCardStatus"));
  assertStringIncludes(component, 'vm.status.includes("SOB ENCOMENDA")');
  assertStringIncludes(component, "cardFocus(vm.slug)");
  assertStringIncludes(component, '" is-fit-contain"');
  assertStringIncludes(component, "width={1200}");
  assertStringIncludes(component, "height={800}");
  assertStringIncludes(component, 'class="esv-card-material"');
  assertStringIncludes(component, 'class="esv-card-title"');
  assertStringIncludes(component, 'class="esv-card-price"');
  assertStringIncludes(component, "data-product-slug={vm.slug}");
  assertStringIncludes(component, 'presentation="media"');
  assertStringIncludes(component, 'vm.hoverImage ? " has-detail" : ""');
  assertStringIncludes(component, '"esv-product-image-primary"');
  assertStringIncludes(component, 'class="esv-product-image-detail"');
  assertStringIncludes(component, "vm.hoverImage &&");
  assertStringIncludes(component, 'alt=""');
  assertFalse(component.includes("EsmeraImage"));
  assertStringIncludes(component, "payloadMediaSrcSet(vm.image, 1200)");
  assertEquals(component.split("<img").length - 1, 2);
  assertFalse(component.includes('class="esv-card-footer"'));

  assertStringIncludes(buyButton, 'new CustomEvent("esmera:add-to-enquiry"');
  assertStringIncludes(header, 'openOverlay("enquiry")');

  const cardIndex = app.indexOf(
    'css("components/product-card.css")',
  );
  const headerIndex = app.indexOf('css("shell.css")');
  assert(cardIndex > headerIndex);
  assertStringIncludes(app, 'const styleRevision = "');
  assertStringIncludes(app, "/esmera-card-image-health.js");
  const supervisor = await Deno.readTextFile(
    "static/esmera-card-image-health.js",
  );
  assertStringIncludes(supervisor, 'document.addEventListener("load"');
  assertStringIncludes(supervisor, 'document.addEventListener("error"');
  assertStringIncludes(supervisor, '"is-hover-ready"');
  assertStringIncludes(supervisor, "MAX_ALTERNATES = 8");
  assertStringIncludes(supervisor, "MutationObserver");
  assertStringIncludes(supervisor, '"/api/esmera-product-detail?slug="');
  assertStringIncludes(card, ".esv-product-card-media-placeholder");
});

Deno.test("home card reads like the collection card: name and price, then material", async () => {
  const card = await Deno.readTextFile("components/esmera/ObjectCard.tsx");
  const home = await Deno.readTextFile("static/css/pages/home.css");
  const title = card.indexOf('<h3 class="esv-card-title">');
  const material = card.indexOf('<p class="esv-card-material">');
  if (!(title > 0 && title < material)) {
    throw new Error("o nome vem antes da matéria no card da home");
  }
  const copy = home.match(
    /\.esh-grid > \.esv-product-card \.esv-product-card-copy \{([^}]*)\}/,
  )?.[1] ?? "";
  if (/"price"/.test(copy) || /"material"\s*"price"/.test(copy)) {
    throw new Error("a home não empilha nome, matéria e preço");
  }
});

Deno.test("on phones the home card stacks name, price and material like the collection", async () => {
  const home = await Deno.readTextFile("static/css/pages/home.css");
  const copy = home.match(
    /@media \(max-width: 767px\) \{\s*\.esh-grid > \.esv-product-card \.esv-product-card-copy \{([^}]*)\}/,
  )?.[1] ?? "";
  if (!/"title"\s*"price"\s*"material"/.test(copy)) {
    throw new Error("no celular: nome, preço e matéria empilhados");
  }
});
