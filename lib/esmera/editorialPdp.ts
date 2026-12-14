import type { EsmeraObject, EsmeraVariant } from "../payload/types.ts";
import type { ResolvedShell } from "./shellData.ts";
import { getAvailabilityMeta } from "../../components/esmera/availability.ts";
import {
  createFramePersonalization,
  framePhraseOptions,
  frameSizeVariants,
  isFramePersonalizationProduct,
  maxFrameTextLength,
} from "./framePersonalization.ts";

const templateURL = new URL(
  "../../static/pdp/editorial-template.html",
  import.meta.url,
);
let templatePromise: Promise<string> | undefined;
const escapeHTML = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );
const serialize = (value: unknown) =>
  JSON.stringify(value).replaceAll("<", "\\u003c");
const currency = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    cents / 100,
  );

export interface EditorialPdpOptions {
  product: EsmeraObject;
  related: EsmeraObject[];
  shell: ResolvedShell;
  canonical: string;
  jsonLd: unknown[];
  processMedia?: Array<{ url: string; alt: string }>;
}

function photo(
  url: string,
  alt: string,
  width = 640,
  height = 688,
) {
  return `<img src="${escapeHTML(url)}" alt="${
    escapeHTML(alt)
  }" width="${width}" height="${height}" decoding="async" style="object-fit:contain;object-position:center" />`;
}

function cartProduct(product: EsmeraObject) {
  const variant = product.variants.find((item) => !item.disabled);
  const cents = variant?.priceCents ?? product.priceCents;
  return {
    id: product.id,
    name: escapeHTML(product.title),
    material: escapeHTML(product.material),
    price: cents === null ? null : cents / 100,
    slug: product.slug,
    soldOut: product.availability === "archive",
    svg: photo(
      product.gallery[0]?.fullUrl || product.gallery[0]?.url || product.image,
      product.alt || product.title,
    ),
    needsPersonalization: isFramePersonalizationProduct(product),
    stored: {
      id: product.id,
      slug: product.slug,
      title: product.title,
      image: product.image,
      alt: product.alt,
      availability: product.availability,
      priceMode: product.priceMode,
      priceCents: product.priceCents,
      formattedPrice: product.formattedPrice,
      ...(variant ? { variant } : {}),
    },
  };
}

function frameConfiguration(product: EsmeraObject, variant?: EsmeraVariant) {
  const initial = createFramePersonalization(product, variant);
  const sizes = frameSizeVariants(product);
  return {
    initial,
    sizes,
    rules: Object.fromEntries(
      [...new Set([initial.size, ...sizes.map((item) => item.size)])].map((
        size,
      ) => [
        size ?? "",
        {
          phrases: framePhraseOptions(size),
          maxLength: maxFrameTextLength(size),
        },
      ]),
    ),
  };
}

/** A full document isolates the supplied PDP styles from every existing page. */
export async function renderEditorialPdp(
  options: EditorialPdpOptions,
): Promise<string> {
  const { product, shell } = options;
  let html = await (templatePromise ??= Deno.readTextFile(templateURL));
  // Requested after model 2: fit the whole image inside each existing container.
  html = html.replaceAll("object-fit: cover;", "object-fit: contain;");
  html = html.replace(
    /(\.(?:thumb-btn|stage-frame|story-visual-main|story-visual-sub|product-card-media|lightbox-stage|cart-item-thumb)\s*\{)([\s\S]*?)(\})/g,
    (_, start, declarations, end) =>
      start + declarations
        .replace(/background-color:[^;]+;/g, "background-color: transparent;")
        .replace(/border:[^;]+;/g, "border: 0;") +
      end,
  );
  html = html.replace("transform: scale(1.03);", "transform: none;");
  const replace = (from: string, to: string) => {
    if (!html.includes(from)) {
      throw new Error(`PDP reference field missing: ${from.slice(0, 90)}`);
    }
    html = html.replace(from, () => to);
  };
  const content = (className: string, value: unknown) => {
    const pattern = new RegExp(
      `(<[^>]+class="${className}"[^>]*>)[\\s\\S]*?(</[^>]+>)`,
    );
    if (!pattern.test(html)) throw new Error(`PDP class missing: ${className}`);
    html = html.replace(
      pattern,
      (_, start, end) => start + escapeHTML(value) + end,
    );
  };
  const gallery: EsmeraObject["gallery"] = product.gallery.length
    ? product.gallery
    : [{ url: product.image, alt: product.alt, key: "cover", role: "cover" }];
  const views = gallery.filter((item) => item.url).map((item) => ({
    label: escapeHTML(item.alt || product.title),
    svg: photo(
      item.fullUrl || item.url,
      item.alt || product.title,
    ),
  }));
  const related = options.related.filter((item) => item.id !== product.id)
    .slice(0, 4);
  const variant = product.variants.find((item) => !item.disabled);
  const cents = variant?.priceCents ?? product.priceCents;
  const price = variant?.formattedPrice || product.formattedPrice;
  const installment = cents !== null
    ? `5x de ${currency(cents / 5)} sem juros`
    : "";
  replace(
    "<title>O Soltador de Esmeraldas — Esméra</title>",
    `<title>${escapeHTML(product.seo.title || product.title)} — Esméra</title>
    <meta name="description" content="${
      escapeHTML(product.seo.description || product.description)
    }" />
    <link rel="canonical" href="${escapeHTML(options.canonical)}" />
    <meta property="og:type" content="product" />
    <meta property="og:title" content="${escapeHTML(product.title)}" />
    <meta property="og:image" content="${escapeHTML(product.image)}" />
    <script type="application/ld+json">${serialize(options.jsonLd)}</script>`,
  );
  replace('href="#topo" class="brand-logo"', 'href="/" class="brand-logo"');
  replace(
    ">esméra</a>",
    '><img src="/esmera-wordmark.png" alt="Esméra" style="display:block;width:140px;max-width:calc(100vw - 250px);height:auto;max-height:34px" /></a>',
  );
  replace('<li><a href="#">Início</a></li>', '<li><a href="/">Início</a></li>');
  html = html.replaceAll('href="#relacionados"', 'href="/colecao"');
  replace(
    '<a href="#topo" class="clean-link">',
    '<a href="/colecao" class="clean-link">',
  );
  content("breadcrumb-current", product.title);
  content("pdp-title", product.title);
  content("eyebrow panel-eyebrow", product.material);
  content("pdp-price", price);
  content("pdp-installments", installment ? `ou ${installment}` : "");
  content("pdp-description", product.description || product.subtitle);
  content("mobile-bar-price tabular", price);
  content("mobile-bar-sub", installment);
  const size =
    product.attributes.find((item) => /dimens|medidas/i.test(item.label))
      ?.value ||
    product.description?.match(/Medidas:\s*([^\.]+)/i)?.[1] ||
    (product.physicalSpecs?.heightMm && product.physicalSpecs?.widthMm
      ? `${product.physicalSpecs.widthMm / 10} × ${
        product.physicalSpecs.heightMm / 10
      } cm`
      : "");
  const specs = [
    product.code,
    product.category,
    size,
    getAvailabilityMeta(product.availability).label,
  ];
  let index = 0;
  html = html.replace(/<div class="spec-row">[\s\S]*?<\/div>/g, (row) => {
    const value = specs[index++];
    return value
      ? row.replace(
        /(<span class="spec-value[^\"]*">)[\s\S]*?(<\/span>)/,
        (_, start, end) => start + escapeHTML(value) + end,
      )
      : "";
  });
  // Replace the reference's sample commercial claims with the actual CMS copy.
  // "A matéria e a peça" repetia a descrição que já aparece abaixo do preço.
  // Mostra os atributos da peça quando o CMS os tem; sem eles, o item sai.
  const traits = product.attributes.filter((item) =>
    item.label && item.value && !/dimens|medidas/i.test(item.label)
  );
  const materialItem =
    /<div class="accordion-item is-open">\s*<button class="accordion-trigger" aria-expanded="true">\s*<span>A matéria e a peça<\/span>[\s\S]*?<\/div>\s*<\/div>\s*<\/div>\s*/;
  if (!materialItem.test(html)) {
    throw new Error("PDP reference field missing: A matéria e a peça");
  }
  html = html.replace(materialItem, (item) =>
    traits.length
      ? item.replace(
        /<p>Cada exemplar[\s\S]*?<\/p>/,
        () =>
          traits.map((trait) =>
            `<p><strong>${escapeHTML(trait.label)}</strong> ${
              escapeHTML(trait.value)
            }</p>`
          ).join(""),
      )
      : "");
  if (!/acr[ií]lico/i.test(product.material || "")) {
    replace(
      "Limpe a superfície de acrílico cristal apenas com flanela de microfibra seca ou levemente umedecida em água. Evite álcool, produtos abrasivos e exposição solar direta prolongada.",
      "Consulte a equipe Esméra para orientações de conservação desta peça.",
    );
  }
  replace(
    "A peça segue em caixa rígida autoral da Esméra, acompanhada de cartão de autenticidade mineral e proteção reforçada para transporte seguro em todo o país.",
    "Frete e prazo são confirmados pela equipe no atendimento.",
  );
  for (
    const [mediaIndex, className, width, height] of [[
      0,
      "story-visual-main",
      600,
      800,
    ], [1, "story-visual-sub", 450, 600]] as const
  ) {
    const media = options.processMedia?.[mediaIndex];
    if (media) {
      html = html.replace(
        new RegExp(`(<div class="${className}">)\\s*<svg[\\s\\S]*?</svg>`),
        (_, start) => start + photo(media.url, media.alt, width, height),
      );
    }
  }
  replace(
    '<span class="stage-counter-total">/ 05</span>',
    `<span class="stage-counter-total">/ ${
      String(views.length).padStart(2, "0")
    }</span>`,
  );
  html = html.replace(
    /const GALLERY_VIEWS = \[[\s\S]*?\n {4}\/\* =+\n {7}3\. ESTADO/,
    () =>
      `const GALLERY_VIEWS = ${serialize(views)};
    const RELATED_PRODUCTS = ${serialize(related.map(cartProduct))};
    const CATALOG = ${serialize([product, ...related].map(cartProduct))};
    const WHATSAPP_HREF = ${serialize(shell.footer.whatsappHref)};
    const CART_KEY = 'esmera-cart-v2';
    const FRAME = ${
        serialize(
          isFramePersonalizationProduct(product)
            ? frameConfiguration(product, variant)
            : null,
        )
      };
    /* ========================================================================
       3. ESTADO`,
  );
  if (!html.includes("const CATALOG =")) {
    throw new Error("PDP reference data block missing");
  }
  replace(
    "const cart = [];",
    `const cart = (() => { try { const saved = JSON.parse(localStorage.getItem(CART_KEY) || '[]'); return Array.isArray(saved) ? saved.filter(p => p.id && p.quantity > 0).map((stored, i) => ({ id: 'saved-' + i, name: escapeText(stored.title), material: '', slug: stored.slug, price: (stored.variant?.priceCents ?? stored.priceCents) === null ? null : (stored.variant?.priceCents ?? stored.priceCents) / 100, svg: photoMarkup(stored.image, stored.alt), stored, qty: stored.quantity })) : []; } catch { return []; } })();`,
  );
  replace(
    "const formatBRL = (value) =>\n      value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });",
    `const formatBRL = (value) => value === null ? 'Sob consulta' : value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    function escapeText(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]); }
    function photoMarkup(url, alt) { return '<img src="' + escapeText(url) + '" alt="' + escapeText(alt) + '" style="width:100%;height:100%;object-fit:contain" />'; }`,
  );
  replace(
    "function renderCart() {",
    `function renderCart() {
      try { localStorage.setItem(CART_KEY, JSON.stringify(cart.map(item => ({ ...item.stored, quantity: item.qty })))); } catch {}`,
  );
  replace(
    "${formatBRL(item.price * item.qty)}",
    "${formatBRL(item.price === null ? null : item.price * item.qty)}",
  );
  html = html.replace(
    /const MAIN_PRODUCT = \{[\s\S]*?\n {4}\};/,
    () => `const MAIN_PRODUCT = ${serialize(cartProduct(product))};`,
  );
  replace(
    "function addToCart(product, quantity = 1) {",
    `function addToCart(product, quantity = 1) {
      if (product.soldOut) return;
      if (product.needsPersonalization && product !== MAIN_PRODUCT) { goToProduct(product.slug); return; }
      const personalization = product === MAIN_PRODUCT ? readPersonalization() : undefined;
      if (product.needsPersonalization && !personalization) return;
      const stored = { ...product.stored, ...(personalization ? {personalization} : {}) };
      product = { ...product, stored, id: [stored.id, stored.variant?.sku || 'base', JSON.stringify(stored.personalization || null)].join(':') };`,
  );
  replace(
    "cart.find((item) => item.id === product.id)",
    "cart.find((item) => item.stored.id === product.stored.id && (item.stored.variant?.sku || '') === (product.stored.variant?.sku || '') && JSON.stringify(item.stored.personalization || null) === JSON.stringify(product.stored.personalization || null))",
  );
  replace(
    "${String(currentSlide + 1).padStart(2, '0')} / 05",
    "${String(currentSlide + 1).padStart(2, '0')} / ${String(GALLERY_VIEWS.length).padStart(2, '0')}",
  );
  replace(
    '<div class="product-card-media">\n          ${prod.svg}',
    '<div class="product-card-media">\n          <a href="/produto/${encodeURIComponent(prod.slug)}" aria-label="Ver ${prod.name}">${prod.svg}</a>',
  );
  replace(
    '<h3 class="product-card-name">${prod.name}</h3>',
    '<h3 class="product-card-name"><a href="/produto/${encodeURIComponent(prod.slug)}">${prod.name}</a></h3>',
  );
  replace(
    "showToast('Redirecionando para o atendimento Esméra no WhatsApp');",
    `if (!cart.length || !WHATSAPP_HREF) return;
      const total = cart.reduce((sum, item) => sum + (item.price || 0) * item.qty, 0);
      const message = ['Olá, gostaria de finalizar este carrinho Esméra:', ...cart.map(item => {
        const p = item.stored;
        const lines = [item.qty + 'x ' + p.title + (p.variant ? ' — ' + p.variant.label : '') + ' — ' + (p.variant?.formattedPrice || p.formattedPrice)];
        if (p.personalization) { const f = p.personalization; lines.push('Personalização: ' + f.size.replace('x', ' × ') + ' cm · ' + (f.finish === 'silver' ? 'Prata' : 'Dourada') + ' · ' + (f.mode === 'custom' ? 'frase personalizada' : 'frase pronta'), 'Texto: “' + f.text + '”'); }
        return lines.join('\\n   ');
      }), total > 0 ? 'Subtotal estimado: ' + formatBRL(total) : '', cart.some(item => (item.stored.variant?.priceMode || item.stored.priceMode) === 'inquiry') ? 'Itens sob consulta serão confirmados pela curadoria.' : ''].filter(Boolean).join('\\n');
      const url = new URL(WHATSAPP_HREF); url.searchParams.set('text', message); window.open(url.href, '_blank', 'noopener,noreferrer');`,
  );
  replace(
    "showToast('Inscrição confirmada na lista Esméra');",
    "showToast('Prévia do protótipo — cadastro não enviado.');",
  );
  replace(
    "document.getElementById('searchBtn').addEventListener('click', () => showToast('Busca rápida da coleção'));",
    "document.getElementById('searchBtn').addEventListener('click', () => navigateTo('/colecao'));",
  );
  replace(
    "document.getElementById('headerFavBtn').addEventListener('click', () => showToast('Seus favoritos salvos'));",
    "document.getElementById('headerFavBtn').addEventListener('click', () => navigateTo('/favoritos'));",
  );
  replace(
    "let isFavorited = false;",
    `let favorites = []; try { const saved = JSON.parse(localStorage.getItem('esmera:wishlist') || '[]'); if (Array.isArray(saved)) favorites = saved.map(String); } catch {}
    let isFavorited = favorites.includes(${serialize(product.id)});`,
  );
  replace(
    "isFavorited = !isFavorited;",
    `isFavorited = !isFavorited;
      favorites = isFavorited ? [...new Set([...favorites, ${
      serialize(product.id)
    }])] : favorites.filter(id => id !== ${serialize(product.id)});
      try { localStorage.setItem('esmera:wishlist', JSON.stringify(favorites)); } catch {}`,
  );
  replace(
    "/* Inicialização */",
    `/* Inicialização */
    function navigateTo(href) { const a = document.createElement('a'); a.href = href; document.body.append(a); a.click(); a.remove(); }
    function goToProduct(slug) { navigateTo('/produto/' + encodeURIComponent(slug)); }
    function readPersonalization() {
      if (!FRAME) return undefined;
      const size = document.getElementById('frameSize').value;
      const finish = document.getElementById('frameFinish').value;
      const mode = document.getElementById('frameMode').value;
      const text = document.getElementById(mode === 'custom' ? 'frameText' : 'framePhrase').value.trim();
      const rule = FRAME.rules[size];
      if (!size || !finish || !text || text.length > (rule?.maxLength || 120)) { showToast('Preencha o tamanho, o acabamento e a frase do quadrinho.'); return null; }
      return {kind:'frame_text', size, finish, mode, text};
    }
    favBtn.classList.toggle('is-favorited', isFavorited);
    favBtn.setAttribute('aria-pressed', String(isFavorited));
    if (MAIN_PRODUCT.soldOut) { for (const id of ['addToCartBtn', 'mobileAddBtn']) { const button = document.getElementById(id); button.disabled = true; button.textContent = 'Indisponível'; } }
    initializeOptions();`,
  );
  replace("<script>\n    /*", "<script data-esmera-pdp>\n    /*");
  html = addOptions(html, product, variant);
  return html;
}

function addOptions(
  html: string,
  product: EsmeraObject,
  initialVariant?: EsmeraVariant,
): string {
  const variants = product.variants.filter((item) => !item.disabled);
  const frame = isFramePersonalizationProduct(product)
    ? frameConfiguration(product, initialVariant)
    : null;
  let fields = "";
  if (variants.length > 1) {
    fields += `<label>Opção <select id="pdpVariant">${
      variants.map((v) =>
        `<option value="${escapeHTML(v.sku)}">${escapeHTML(v.label)} — ${
          escapeHTML(v.formattedPrice)
        }</option>`
      ).join("")
    }</select></label>`;
  }
  if (frame) {
    const sizes = [
      ...new Set([frame.initial.size, ...frame.sizes.map((item) => item.size)]),
    ].filter(Boolean);
    fields += `<label>Tamanho <select id="frameSize">${
      sizes.map((size) =>
        `<option value="${size}">${size!.replace("x", " × ")} cm</option>`
      ).join("")
    }</select></label>
      <label>Cor da frase <select id="frameFinish"><option value="">Selecione</option><option value="silver">Prata</option><option value="gold">Dourada</option></select></label>
      <label>Texto do quadrinho <select id="frameMode"><option value="preset">Frases prontas</option><option value="custom">Escrever a minha</option></select></label>
      <label id="framePhraseLabel">Frase <select id="framePhrase"></select></label>
      <label id="frameTextLabel" hidden>Sua frase <textarea id="frameText" rows="3"></textarea></label>`;
  }
  if (fields) {
    html = html.replace(
      '<div class="buy-row">',
      `<div class="pdp-options" style="display:grid;gap:12px;margin-bottom:24px">${fields}</div><div class="buy-row">`,
    );
  }
  const script = `
    function initializeOptions() {
      const variants = ${serialize(variants)};
      const picker = document.getElementById('pdpVariant');
      function selectVariant(variant) {
        if (!variant) return;
        MAIN_PRODUCT.stored.variant = variant;
        MAIN_PRODUCT.price = variant.priceCents === null ? null : variant.priceCents / 100;
        for (const selector of ['.pdp-price', '.mobile-bar-price']) document.querySelector(selector).textContent = variant.formattedPrice;
        const installment = variant.priceCents === null ? '' : '5x de ' + formatBRL(variant.priceCents / 500) + ' sem juros';
        document.querySelector('.pdp-installments').textContent = installment ? 'ou ' + installment : '';
        document.querySelector('.mobile-bar-sub').textContent = installment;
        if (FRAME) { const size = FRAME.sizes.find(option => option.variant.sku === variant.sku)?.size; if(size) { document.getElementById('frameSize').value = size; refreshFrame(); } }
      }
      if (picker) picker.addEventListener('change', () => selectVariant(variants.find(v => v.sku === picker.value)));
      function refreshFrame() {
        const size = document.getElementById('frameSize').value;
        const rule = FRAME.rules[size];
        document.getElementById('framePhrase').innerHTML = '<option value="">Selecione uma frase</option>' + (rule?.phrases || []).map(phrase => '<option>' + escapeText(phrase) + '</option>').join('');
        document.getElementById('frameText').maxLength = rule?.maxLength || 120;
      }
      if (FRAME) {
        refreshFrame();
        document.getElementById('frameSize').addEventListener('change', () => { refreshFrame(); const variant = FRAME.sizes.find(option => option.size === document.getElementById('frameSize').value)?.variant; if(variant) { if(picker)picker.value=variant.sku; selectVariant(variant); } });
        document.getElementById('frameMode').addEventListener('change', (event) => { document.getElementById('framePhraseLabel').hidden = event.target.value === 'custom'; document.getElementById('frameTextLabel').hidden = event.target.value !== 'custom'; });
      }
    }
  `;
  return html.replace(
    "    /* Inicialização */",
    script + "\n    /* Inicialização */",
  );
}
