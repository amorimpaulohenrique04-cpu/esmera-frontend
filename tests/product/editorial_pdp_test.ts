import {
  changeQuickBuyMode,
  changeQuickBuyText,
  createQuickBuyDraft,
  productDimensions,
  requestCartAdd,
} from "../../lib/esmera/quickBuy.ts";
import {
  framePhraseOptions,
  maxFrameTextLength,
  validateFramePersonalization,
} from "../../lib/esmera/framePersonalization.ts";
import { editorialPdpView } from "../../lib/esmera/editorialPdpView.ts";
import { assertEquals, assertFalse, assertStringIncludes } from "@std/assert";
import { renderEditorialPdp } from "../../lib/esmera/editorialPdp.ts";
import { resolveShell } from "../../lib/esmera/shellData.ts";
import type { EsmeraObject } from "../../lib/payload/types.ts";

function product(patch: Partial<EsmeraObject> = {}): EsmeraObject {
  return {
    id: "test-1",
    slug: "peca-de-teste",
    title: "Peça & matéria",
    code: "REAL-001",
    image: "https://example.com/original.jpg",
    alt: "Foto real",
    availability: "available",
    material: "Rocha de esmeralda",
    category: "Peças",
    description: "Descrição real do CMS.",
    attributes: [],
    gallery: [{
      url: "https://example.com/original.jpg",
      alt: "Foto real",
      key: "cover",
      role: "cover",
    }],
    priceMode: "fixed",
    priceCents: 123400,
    formattedPrice: "R$ 1.234,00",
    isInquiry: false,
    variants: [],
    seo: { title: "", description: "", noindex: false },
    ...patch,
  };
}

const render = (item: EsmeraObject) =>
  renderEditorialPdp({
    product: item,
    related: [],
    shell: resolveShell(null, null, []),
    canonical: `https://esmeradecor.com.br/produto/${item.slug}`,
    jsonLd: [],
  });

Deno.test("PDP preserves model 2 with the requested contain fit and actual CMS data", async () => {
  const html = await render(product());
  const reference = await Deno.readTextFile(
    "static/pdp/editorial-template.html",
  );
  for (
    const selector of [
      "pdp-grid",
      "gallery-layout",
      "pdp-title",
      "purchase-panel",
      "story-grid",
      "products-grid",
    ]
  ) {
    const rule = new RegExp(`\\.${selector} \\{[\\s\\S]*?\\}`);
    assertEquals(html.match(rule)?.[0], reference.match(rule)?.[0]);
  }
  const stageRule = html.match(/\.stage-frame \{[\s\S]*?\}/)?.[0] || "";
  assertStringIncludes(stageRule, "background-color: transparent");
  assertStringIncludes(html, "object-fit: contain");
  assertStringIncludes(html, "border: 0;");
  assertStringIncludes(html, '<h1 class="pdp-title">Peça &amp; matéria</h1>');
  assertStringIncludes(html, "REAL-001");
  assertStringIncludes(html, '<span class="stage-counter-total">/ 01</span>');
  assertFalse(html.includes("20 &times; 20 cm"));
  assertFalse(html.includes("cartão de autenticidade mineral"));
  const script =
    html.match(/<script data-esmera-pdp>([\s\S]*?)<\/script>/)?.[1] || "";
  assertStringIncludes(script, "const CATALOG =");
  assertStringIncludes(script, "esmera-cart-v2");
  assertStringIncludes(script, "esmera:wishlist");
  new Function(script); // Validate the emitted vanilla script before browser execution.
});

Deno.test("PDP keeps enquiry pricing and does not invent dimensions or installments", async () => {
  const html = await render(
    product({
      priceCents: null,
      priceMode: "inquiry",
      formattedPrice: "Sob consulta",
      isInquiry: true,
    }),
  );
  assertStringIncludes(html, '<span class="pdp-price">Sob consulta</span>');
  assertStringIncludes(html, '<span class="pdp-installments"></span>');
  assertFalse(html.includes('<span class="spec-label">Dimensões</span>'));
});

Deno.test("PDP retains frame personalization without changing shared home components", async () => {
  const html = await render(product({ title: "Quadro 20 x 20 cm" }));
  assertStringIncludes(html, 'id="frameFinish"');
  assertStringIncludes(html, 'id="framePhrase"');
  assertStringIncludes(html, 'id="frameText"');
  const header = await Deno.readTextFile("sections/Esmera/Header.tsx");
  assertStringIncludes(header, "<ProductPageNavigation />");
  assertFalse(header.includes("<ProductModal />"));
});

Deno.test("quickbuy preserves independent preset and custom drafts while changing mode", () => {
  let draft = createQuickBuyDraft(product({ title: "Quadro 10 x 10 cm" }));
  const phrase = framePhraseOptions(draft.personalization.size)[0];
  draft = changeQuickBuyText(draft, phrase);
  draft = changeQuickBuyMode(draft, "custom");
  draft = changeQuickBuyText(draft, "Fé e leveza");
  draft = changeQuickBuyMode(draft, "preset");
  assertEquals(draft.personalization.text, phrase);
  draft = changeQuickBuyMode(draft, "custom");
  assertEquals(draft.personalization.text, "Fé e leveza");
  assertEquals(maxFrameTextLength(draft.personalization.size), 25);
  assertEquals(
    validateFramePersonalization(draft.personalization),
    "Escolha o acabamento da frase: prata ou dourada.",
  );
  draft.personalization.finish = "gold";
  assertEquals(validateFramePersonalization(draft.personalization), null);
  assertEquals(
    validateFramePersonalization({
      ...draft.personalization,
      text: "a".repeat(26),
    }),
    "A frase pode ter no máximo 25 caracteres.",
  );
});

Deno.test("quickbuy keeps fixed sizes and uses the correct phrase rules for each product", () => {
  const small = createQuickBuyDraft(product({ title: "Quadro 10 x 10 cm" }));
  const large = createQuickBuyDraft(product({ title: "Quadro 20 x 20 cm" }));
  assertEquals(small.personalization.size, "10x10");
  assertEquals(large.personalization.size, "20x20");
  assertEquals(large.variant, undefined);
  assertEquals(maxFrameTextLength(large.personalization.size), 120);
  assertEquals(
    validateFramePersonalization({
      ...small.personalization,
      finish: "silver",
      text: framePhraseOptions(large.personalization.size)[0],
    }) !== null,
    true,
  );
  assertEquals(productDimensions(product()), "");
  assertEquals(
    productDimensions(
      product({ physicalSpecs: { widthMm: 200, heightMm: 200 } }),
    ),
    "20 × 20 cm",
  );
});

Deno.test("PDP view excludes the duplicate shell and cart and confines template CSS", async () => {
  const view = await editorialPdpView({
    product: product({ title: "<script>alert(1)</script>" }),
    related: [],
    shell: resolveShell(null, null, []),
    canonical: "https://example.com/produto/test",
    jsonLd: [],
  });
  assertStringIncludes(view.css, "@scope (.esm-editorial)");
  assertStringIncludes(view.markup, "&lt;script&gt;alert(1)&lt;/script&gt;");
  assertStringIncludes(view.markup, 'id="pdpFeedback"');
  for (
    const unwanted of [
      "<script",
      "<main",
      'id="cartDrawer"',
      'id="siteHeader"',
      "<footer",
    ]
  ) assertFalse(view.markup.includes(unwanted));
});

Deno.test("quickbuy only confirms when the existing cart acknowledges the single add", () => {
  const item = product();
  const draft = createQuickBuyDraft(item);
  draft.quantity = 3;
  assertEquals(requestCartAdd(item, draft), false);
  let count = 0;
  const listener = (event: Event) => {
    const detail = (event as CustomEvent).detail;
    count++;
    assertEquals(detail.quantity, 3);
    assertEquals(detail.deferOpen, true);
    assertEquals(detail.product.id, item.id);
    detail.onAdded();
  };
  globalThis.addEventListener("esmera:add-to-enquiry", listener);
  try {
    assertEquals(requestCartAdd(item, draft), true);
    assertEquals(count, 1);
  } finally {
    globalThis.removeEventListener("esmera:add-to-enquiry", listener);
  }
});

Deno.test("dimensions include depth with a decimal comma", () => {
  assertEquals(
    productDimensions(
      product({ physicalSpecs: { widthMm: 125, heightMm: 300, depthMm: 80 } }),
    ),
    "12,5 × 30 × 8 cm",
  );
  assertEquals(
    productDimensions(
      product({ physicalSpecs: { widthMm: 125, heightMm: 300 } }),
    ),
    "12,5 × 30 cm",
  );
});

Deno.test("PDP shows the measured dimensions in the spec list", async () => {
  const html = await render(
    product({ physicalSpecs: { widthMm: 125, heightMm: 300, depthMm: 80 } }),
  );
  assertStringIncludes(html, '<span class="spec-label">Dimensões</span>');
  assertStringIncludes(html, "12,5 × 30 × 8 cm");
});

Deno.test("desktop PDP gives the photo the larger column", async () => {
  const template = await Deno.readTextFile("static/pdp/editorial-template.html");
  const desktop = template.match(/\.pdp-grid \{([^}]*)\}/)?.[1] ?? "";
  assertStringIncludes(
    desktop,
    "grid-template-columns: minmax(0, 64fr) minmax(360px, 36fr)",
  );
});
