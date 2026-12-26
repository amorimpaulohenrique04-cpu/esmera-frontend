import { assert, assertEquals, assertStringIncludes } from "@std/assert";

Deno.test("motion lifecycle keeps menu, drawer and overlays mounted through exit", async () => {
  const menu = await Deno.readTextFile("islands/DynamicMenu.tsx");
  const header = await Deno.readTextFile("islands/EsmeraHeader.tsx");
  const modal = await Deno.readTextFile("islands/ProductModal.tsx");
  const motion = await Deno.readTextFile("static/css/motion.css");

  assertStringIncludes(
    menu,
    'type MenuPhase = "closed" | "opening" | "open" | "closing";',
  );
  assertStringIncludes(menu, 'megaPhase === "closing" ? " is-closing" : ""');
  assertStringIncludes(menu, 'drawerPhase === "closing" ? " is-closing" : ""');
  assertStringIncludes(menu, 'class="esv-mega-v2-inner esv-mega-v2-content"');
  assertEquals(
    menu.includes('key={activeDesktop.id}\n          class="esv-mega-v2"'),
    false,
  );

  assertStringIncludes(
    header,
    'type OverlayPhase = "closed" | "opening" | "open" | "closing";',
  );
  assertStringIncludes(
    header,
    'overlayPhase === "closing" ? " is-closing" : ""',
  );
  assertStringIncludes(header, "data-header-surface={headerSurface}");
  assertStringIncludes(header, "OVERLAY_EXIT_FALLBACK_MS");

  assertStringIncludes(
    modal,
    'type ModalPhase = "unmounted" | "opening" | "open" | "closing";',
  );
  assertStringIncludes(modal, "data-phase={phase}");
  assertStringIncludes(
    motion,
    '.esv-product-modal-backdrop[data-phase="closing"]',
  );
});

Deno.test("hero carousel uses decoded dual-layer crossfade instead of hard swap", async () => {
  const carousel = await Deno.readTextFile("islands/HeroCarousel.tsx");
  const motion = await Deno.readTextFile("static/css/motion.css");

  assertStringIncludes(carousel, "async function decodeSlide");
  assertStringIncludes(carousel, "await image.decode()");
  assertStringIncludes(carousel, "const [incoming, setIncoming]");
  assertStringIncludes(carousel, 'className="is-incoming"');
  assertStringIncludes(carousel, "HERO_TRANSITION_FALLBACK_MS");
  assertStringIncludes(
    motion,
    ".esv-hero-carousel.is-transitioning .esv-hero-carousel-media.is-incoming",
  );
  assertStringIncludes(motion, "--motion-hero: 360ms;");
});

Deno.test("homepage reveal contract is explicit and product cards reveal as one unit", async () => {
  const card = await Deno.readTextFile("components/esmera/ObjectCard.tsx");
  const reveal = await Deno.readTextFile("islands/EsmeraMotion.tsx");
  const manifesto = await Deno.readTextFile("sections/Esmera/Manifesto.tsx");
  const matter = await Deno.readTextFile("sections/Esmera/Matter.tsx");
  const directory = await Deno.readTextFile("islands/HomeDirectory.tsx");

  assertStringIncludes(card, 'data-motion="reveal"');
  assertEquals(card.includes('data-motion="media-reveal"'), false);
  assertEquals(reveal.includes("fallbackRevealSelectors"), false);
  assertEquals(reveal.includes("legacyStaggerSelectors"), false);
  assertEquals(reveal.includes("setTimeout"), false);
  assertStringIncludes(
    reveal,
    "document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)",
  );

  assertStringIncludes(manifesto, 'data-motion="media-reveal"');
  assertEquals(matter.includes('data-motion="media-reveal"'), false);
  // Fase 4: o índice de categorias vive na ilha HomeDirectory; o reveal fica
  // no <li> estático para o Preact não apagar as classes do motion.
  assertStringIncludes(directory, 'data-motion="reveal"');
  assertStringIncludes(directory, "data-motion-order={String(index)}");
  assertEquals(directory.includes('data-motion="media-reveal"'), false);
});

Deno.test("cross-document navigation uses one sequential root handoff", async () => {
  const app = await Deno.readTextFile("routes/_app.tsx");
  const motion = await Deno.readTextFile("static/css/motion.css");

  assertStringIncludes(motion, "@view-transition");
  assertStringIncludes(motion, "navigation: auto;");
  assertEquals(motion.includes("view-transition-name"), false);
  assertEquals(motion.includes("esmera-main"), false);
  assertStringIncludes(motion, "--motion-page-exit: 80ms;");
  assertStringIncludes(motion, "--motion-page-enter: 160ms;");
  assertStringIncludes(motion, "::view-transition-old(root)");
  assertStringIncludes(motion, "::view-transition-new(root)");
  assertStringIncludes(
    motion,
    "::view-transition-old(root) {\n  opacity: 1;",
  );
  assertStringIncludes(
    motion,
    "::view-transition-new(root) {\n  opacity: 0;",
  );
  assertStringIncludes(
    motion,
    "animation: esv-page-out var(--motion-page-exit) var(--ease-standard) both;",
  );
  assertStringIncludes(
    motion,
    "var(--motion-page-exit) both;",
  );
  assertStringIncludes(motion, "@keyframes esv-page-out");
  assertStringIncludes(motion, "@keyframes esv-page-in");
  assertStringIncludes(motion, "::view-transition-group(root)");
  assertStringIncludes(motion, "animation: none !important;");

  const headerCss = app.indexOf('css("shell.css")');
  const productCardCss = app.indexOf('css("components/product-card.css")');
  const motionCss = app.indexOf('css("motion.css")');
  assert(
    headerCss >= 0 && productCardCss > headerCss && motionCss > productCardCss,
  );

  // Component-local motion remains owned by the canonical motion layer.
  assertStringIncludes(
    motion,
    ".esv-product-card:hover .esv-product-media-wrap",
  );
  assertStringIncludes(
    motion,
    '.esv-product-modal-backdrop[data-phase="closing"]',
  );
  assertStringIncludes(
    motion,
    ".esv-hero-carousel.is-transitioning .esv-hero-carousel-media.is-incoming",
  );
  assertStringIncludes(motion, "box-shadow: none !important;");
  assertEquals(
    motion.includes(".esv-product-card .esv-product-media img {"),
    false,
  );
});

async function readStylesheets() {
  const sheets: { path: string; css: string }[] = [];
  for (
    const dir of ["static/css", "static/css/components", "static/css/pages"]
  ) {
    for await (const entry of Deno.readDir(dir)) {
      if (!entry.isFile || !entry.name.endsWith(".css")) continue;
      const path = `${dir}/${entry.name}`;
      sheets.push({ path, css: await Deno.readTextFile(path) });
    }
  }
  return sheets;
}

Deno.test("a curva da marca é definida só nos tokens", async () => {
  const brandCurve = /cubic-bezier\(\s*0?\.22,\s*1,\s*0?\.36,\s*1\)/;
  const offenders = (await readStylesheets())
    .filter(({ path, css }) =>
      path !== "static/css/tokens.css" &&
      (brandCurve.test(css) || /--ease-esmera\s*:/.test(css))
    )
    .map(({ path }) => path);
  assertEquals(offenders, []);
});

Deno.test("o zoom das fotos usa um único tempo", async () => {
  const slow =
    /transform\s+(?:[1-9]\d*(?:\.\d+)?s|0?\.[5-9]\d*s|[5-9]\d\dms|\d{4,}ms)/;
  const offenders = (await readStylesheets())
    .flatMap(({ path, css }) =>
      [...css.matchAll(
        /([^{}]*(?:img|svg|-primary|-hover)[^{}]*)\{([^{}]*)\}/g,
      )]
        .filter((rule) => slow.test(rule[2]))
        .map((rule) => `${path}: ${rule[1].trim().slice(-60)}`)
    );
  assertEquals(offenders, []);
});
