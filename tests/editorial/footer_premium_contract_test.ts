import { assert, assertEquals, assertStringIncludes } from "@std/assert";

Deno.test("premium footer is one compact surface and receives shell channels", async () => {
  const footer = await Deno.readTextFile("sections/Esmera/Footer.tsx");
  const layout = await Deno.readTextFile(
    "components/esmera/StorefrontLayout.tsx",
  );
  const app = await Deno.readTextFile("routes/_app.tsx");
  const css = await Deno.readTextFile("static/css/footer.css");

  assertStringIncludes(footer, 'class="esv-footer esv-footer-premium"');
  assertStringIncludes(footer, 'class="esv-footer-shell"');
  assertStringIncludes(footer, 'class="esv-footer-grid"');
  assertStringIncludes(footer, 'class="esv-footer-newsletter-title"');
  assertStringIncludes(footer, 'class="esv-footer-curation-badge"');
  assertStringIncludes(footer, 'class="esv-footer-links esv-footer-socials"');
  // Fase 4: assinatura gigante em texto no fim do rodapé, como no protótipo.
  assertStringIncludes(footer, 'class="esv-footer-wordmark"');
  assertStringIncludes(footer, 'class="esv-footer-bottom-bar"');
  assertEquals(footer.includes('class="esv-footer-newsletter"'), false);
  assertEquals(footer.includes("FOOTER_ART"), false);

  // O rodapé deve seguir a taxonomia publicada no backend, sem uma segunda
  // lista editorial hardcoded que possa divergir do menu principal.
  assertStringIncludes(layout, "collectionLinks={shell.categories}");
  assertStringIncludes(layout, "categoryTree={shell.menu}");
  assertStringIncludes(footer, "categoryTree?: NavigationNode[]");
  assertStringIncludes(footer, 'normalizedLabel(node.label) === "pecas"');
  assertStringIncludes(footer, ".slice(0, 6)");
  assertEquals(footer.includes("COLLECTION_ORDER"), false);
  assertEquals(footer.includes("Matéria e Registro"), false);
  assertStringIncludes(layout, "instagramHref={shell.instagramHref}");

  const aboutCss = app.indexOf('css("pages/a-esmera.css")');
  const footerCss = app.indexOf('css("footer.css")');
  assert(aboutCss >= 0 && footerCss > aboutCss);
  assertStringIncludes(app, 'const styleRevision = "');

  assertStringIncludes(css, ".esv-footer.esv-footer-premium");
  assertStringIncludes(css, ".esv-footer-shell");
  assertStringIncludes(css, "padding-block: 64px 48px;");
  assertStringIncludes(css, ".esv-footer-wordmark");
  assertStringIncludes(css, "grid-template-columns:");
  assertStringIncludes(css, "@media (max-width: 767px)");
  assertStringIncludes(css, "@media (prefers-reduced-motion: reduce)");
});
