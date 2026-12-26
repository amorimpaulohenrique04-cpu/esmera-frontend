import { assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import {
  getProductFacts,
  getProductModalImages,
} from "../../islands/ProductModal.tsx";
import { twoDigits } from "../../components/esmera/ProductStage.tsx";
import type { EsmeraObject } from "../../lib/payload/types.ts";

function product(overrides: Partial<EsmeraObject> = {}): EsmeraObject {
  return {
    id: "object-1",
    slug: "object-1",
    code: "ESM-001",
    title: "Objeto I",
    image: "https://cdn.example.com/object-cover.jpg",
    alt: "Objeto I",
    availability: "available",
    material: "Esmeralda e pedra",
    gallery: [{
      url: "https://cdn.example.com/object-cover.jpg",
      alt: "Objeto I",
      key: "cover",
      role: "cover",
    }],
    attributes: [],
    priceMode: "fixed",
    priceCents: 120000,
    formattedPrice: "R$ 1.200,00",
    isInquiry: false,
    variants: [],
    seo: { title: "Objeto I", description: "", noindex: false },
    price: "R$ 1.200,00",
    ...overrides,
  };
}

Deno.test("one available photo occupies the modal gallery alone", () => {
  const images = getProductModalImages(product());
  assertEquals(images.length, 1);
  assertEquals(images[0].src, "https://cdn.example.com/object-cover.jpg");
});

Deno.test("two available photos produce a split-capable gallery without duplicates", () => {
  const detail = "https://cdn.example.com/object-detail.jpg";
  const images = getProductModalImages(product({
    detailImage: detail,
    gallery: [
      {
        url: "https://cdn.example.com/object-cover.jpg",
        alt: "Objeto I",
        key: "cover",
        role: "cover",
      },
      {
        url: detail,
        alt: "Detalhe do Objeto I",
        key: "detail",
        role: "detail",
      },
    ],
  }));

  assertEquals(images.map((image) => image.src), [
    "https://cdn.example.com/object-cover.jpg",
    detail,
  ]);
});

Deno.test("three available photos are all preserved in editorial order", () => {
  const detail = "https://cdn.example.com/object-detail.jpg";
  const context = "https://cdn.example.com/object-context.jpg";
  const images = getProductModalImages(product({
    detailImage: detail,
    gallery: [
      {
        url: "https://cdn.example.com/object-cover.jpg",
        alt: "Objeto I",
        key: "cover",
        role: "cover",
      },
      {
        url: detail,
        alt: "Detalhe do Objeto I",
        key: "detail",
        role: "detail",
      },
      {
        url: context,
        alt: "Objeto I em contexto",
        key: "context",
        role: "context",
      },
    ],
  }));

  assertEquals(images.map((image) => image.src), [
    "https://cdn.example.com/object-cover.jpg",
    detail,
    context,
  ]);
});

Deno.test("five unique valid photos remain available to modal and viewer", () => {
  const images = getProductModalImages(product({
    detailImage: "https://cdn.example.com/object-detail.jpg",
    gallery: [
      {
        url: "https://cdn.example.com/object-cover.jpg",
        alt: "Objeto I",
        key: "cover",
        role: "cover",
      },
      {
        url: "https://cdn.example.com/object-detail.jpg",
        alt: "Detalhe principal",
        key: "detail-1",
        role: "detail",
      },
      {
        url: "https://cdn.example.com/object-detail-2.jpg",
        alt: "Outro detalhe",
        key: "detail-2",
        role: "detail",
      },
      {
        url: "https://cdn.example.com/object-context.jpg",
        alt: "Objeto I em contexto",
        key: "context",
        role: "context",
      },
      {
        url: "https://cdn.example.com/object-scale.jpg",
        alt: "Objeto I em escala",
        key: "scale",
        role: "scale",
      },
    ],
  }));

  assertEquals(images.map((image) => image.src), [
    "https://cdn.example.com/object-cover.jpg",
    "https://cdn.example.com/object-detail.jpg",
    "https://cdn.example.com/object-detail-2.jpg",
    "https://cdn.example.com/object-context.jpg",
    "https://cdn.example.com/object-scale.jpg",
  ]);
});

Deno.test("gallery drops empty URLs, cover duplicates and repeated detail media", () => {
  const detail = "https://cdn.example.com/object-detail.jpg";
  const context = "https://cdn.example.com/object-context.jpg";
  const images = getProductModalImages(product({
    detailImage: detail,
    gallery: [
      {
        url: "https://cdn.example.com/object-cover.jpg",
        alt: "Cover duplicada",
        key: "cover",
        role: "cover",
      },
      {
        url: "   ",
        alt: "Inválida",
        key: "empty",
        role: "detail",
      },
      {
        url: detail,
        alt: "Detalhe duplicado",
        key: "detail-duplicate",
        role: "detail",
      },
      {
        url: context,
        alt: "Contexto",
        key: "context",
        role: "context",
      },
      {
        url: context,
        alt: "Contexto duplicado",
        key: "context-duplicate",
        role: "scale",
      },
    ],
  }));

  assertEquals(images.map((image) => image.src), [
    "https://cdn.example.com/object-cover.jpg",
    detail,
    context,
  ]);
});

Deno.test("buybox includes every populated fact and removes duplicate labels", () => {
  const facts = getProductFacts(product({
    category: "Esculturas",
    edition: "Peça única",
    attributes: [
      { label: "Dimensões", value: "32 × 18 cm" },
      { label: "Material", value: "Valor duplicado" },
    ],
  }));

  assertEquals(facts, [
    { label: "Código", value: "ESM-001" },
    { label: "Categoria", value: "Esculturas" },
    { label: "Material", value: "Esmeralda e pedra" },
    { label: "Edição", value: "Peça única" },
    { label: "Dimensões", value: "32 × 18 cm" },
  ]);
});

Deno.test("cards and Conhecer a peça share the adaptive modal and never navigate", async () => {
  const card = await Deno.readTextFile("components/esmera/ObjectCard.tsx");
  const actions = await Deno.readTextFile("islands/ProductActions.tsx");
  const modal = await Deno.readTextFile("islands/ProductModal.tsx");
  const stage = await Deno.readTextFile("components/esmera/ProductStage.tsx");
  const related = await Deno.readTextFile(
    "components/esmera/ProductRelated.tsx",
  );
  const css = await Deno.readTextFile(
    "static/css/components/product-modal.css",
  );
  const recommendationsRoute = await Deno.readTextFile(
    "routes/api/esmera-recommendations.ts",
  );

  // Auditoria 13/12: a capa é um link de verdade (Ctrl/Cmd/botão do meio
  // abrem a peça); o clique comum continua passando pelo evento do modal.
  assertStringIncludes(
    card,
    "href={`/produto/${encodeURIComponent(vm.slug)}`}",
  );
  assertStringIncludes(actions, "event.preventDefault();");
  assertStringIncludes(card, 'presentation="media"');
  assertFalse(card.includes('presentation="title"'));
  assertStringIncludes(actions, 'dispatch("esmera:open-product"');

  // Fase 5: modal de tela inteira — vitrine com zoom + dossiê de aquisição.
  assertStringIncludes(modal, "<ProductStage");
  assertStringIncludes(modal, 'class="esv-product-modal-buybox"');
  assertStringIncludes(modal, 'class="esv-product-modal-installment"');
  assertStringIncludes(modal, "buildInstallmentFromPriceCents");
  assertStringIncludes(modal, "orderGalleryMedia");
  assertStringIncludes(modal, "mediaIndexForKeys(images, next.mediaKeys)");
  assertStringIncludes(modal, 'event.key === "ArrowLeft"');
  assertStringIncludes(modal, 'event.key === "ArrowRight"');
  assertStringIncludes(modal, 'event.key === "Home"');
  assertStringIncludes(modal, 'event.key === "End"');
  // Esc desfaz um passo por vez e não rouba teclas de campos de texto.
  assertStringIncludes(modal, "stageRef.current?.isZoomed()");
  assertStringIncludes(modal, "else if (fullscreenRef.current)");
  assertStringIncludes(modal, "isEditableTarget(event.target)");
  assertStringIncludes(modal, 'root.style.overflow = "hidden"');
  assertStringIncludes(modal, "root.style.overflow = previous.rootOverflow");
  assertStringIncludes(
    modal,
    'if (!product || images.length === 0 || phase === "closing") return;',
  );
  assertStringIncludes(modal, "quantity,");
  assertStringIncludes(modal, "MAX_QUANTITY");
  assertStringIncludes(modal, "O pedido é finalizado pelo WhatsApp");
  assertStringIncludes(modal, 'type ModalPhase = "unmounted" | "opening"');
  assertStringIncludes(modal, 'updatePhase("closing")');
  assertStringIncludes(modal, "onTransitionEnd");
  assertStringIncludes(modal, "MODAL_TRANSITION_FALLBACK_MS");
  assertStringIncludes(modal, "controller.abort()");
  assertStringIncludes(modal, "<ProductRelated");
  // Recomendações: uma linha com setas que somem nas pontas.
  assertStringIncludes(related, "Você também vai gostar");
  assertStringIncludes(related, "const STEP = 168;");
  assertStringIncludes(related, "disabled={edges.end}");
  assertStringIncludes(modal, "item.id !== product.id");
  assertFalse(modal.includes(".slice(0, 2)"));
  assertFalse(modal.includes("ResizeObserver"));
  assertStringIncludes(recommendationsRoute, "MAX_RECOMMENDATIONS = 4");
  assertStringIncludes(recommendationsRoute, "new Set([productId])");
  assertStringIncludes(recommendationsRoute, 'sort: "newest"');

  // Vitrine: clique amplia no ponto, roda do mouse, arrastar e deslizar.
  assertStringIncludes(stage, "onPointerDown={onPointerDown}");
  assertStringIncludes(stage, "onPointerMove={onPointerMove}");
  assertStringIncludes(stage, '"wheel", onWheel, { passive: false }');
  assertStringIncludes(stage, "const MAX_SCALE = 3;");
  assertStringIncludes(stage, 'fetchPriority: "high"');
  assertStringIncludes(stage, "Sair da tela cheia");
  // Zoom em 100% fica discreto; acima disso o valor acende.
  assertStringIncludes(stage, 'zoom > 1.01 ? " is-active" : ""');
  assertStringIncludes(stage, "prefers-reduced-motion: reduce");

  assertStringIncludes(css, ".esv-stage-thumbs");
  assertStringIncludes(css, ".esv-stage-viewport.is-zoomed");
  assertStringIncludes(css, "touch-action: none;");
  assertStringIncludes(css, "width: 440px;");
  assertStringIncludes(
    css,
    ".esv-product-modal.is-fullscreen .esv-product-modal-buybox",
  );
  assertStringIncludes(css, "@media (max-width: 960px)");
  // Quadro padrão: toda foto preenche o mesmo 3:2, do maior tamanho que cabe.
  assertStringIncludes(css, ".esv-stage-frame");
  assertStringIncludes(css, "width: min(100cqw, 150cqh);");
  assertStringIncludes(css, "aspect-ratio: 3 / 2;");
  assertStringIncludes(css, "object-fit: cover;");
  // A coluna da peça mostra uma barra de rolagem própria.
  assertStringIncludes(
    await Deno.readTextFile("static/css/components/esm-controls.css"),
    "*::-webkit-scrollbar-thumb",
  );
  assertStringIncludes(css, "scrollbar-gutter: stable;");
  assertStringIncludes(css, "@media (prefers-reduced-motion: reduce)");
  assertStringIncludes(css, ".esv-related-track");
  assertStringIncludes(css, "scroll-snap-type: x mandatory;");
  assertStringIncludes(css, ".esv-stage-readout.is-active");
  assertFalse(css.includes("!important"));
  assertFalse(css.includes("--esv-modal-gallery-ratio"));
});

Deno.test("stage counter always shows two digits", () => {
  assertEquals(twoDigits(4), "04");
  assertEquals(twoDigits(12), "12");
});

Deno.test("Matter is a category directory where each row is one link", async () => {
  const matter = await Deno.readTextFile("sections/Esmera/Matter.tsx");
  const directory = await Deno.readTextFile("islands/HomeDirectory.tsx");
  const css = await Deno.readTextFile("static/css/pages/home.css");

  // Fase 4: o território virou o índice de categorias do protótipo.
  assertStringIncludes(matter, "<HomeDirectory");
  assertStringIncludes(matter, "getPanelDestination");
  assertStringIncludes(matter, "baselineCategoryLinks");
  assertStringIncludes(matter, 'href: "/colecao/esculturas"');
  assertStringIncludes(matter, 'href: "/colecao/vasos"');
  assertStringIncludes(matter, 'href: "/colecao/bandejas"');
  assertStringIncludes(directory, "esh-directory-item");
  assertStringIncludes(directory, "href={item.href}");
  assertStringIncludes(directory, "onFocus={() => setActive(index)}");
  assertStringIncludes(css, ".esh-directory-preview");
  assertStringIncludes(css, "position: absolute;");
  assertStringIncludes(css, "@media (prefers-reduced-motion: reduce)");
});
