import { assert, assertEquals, assertStringIncludes } from "@std/assert";

Deno.test("editorial footer is one compact surface and receives shell channels", async () => {
  const footer = await Deno.readTextFile("sections/Esmera/Footer.tsx");
  const columns = await Deno.readTextFile("islands/FooterColumns.tsx");
  const form = await Deno.readTextFile("islands/FooterLeadForm.tsx");
  const layout = await Deno.readTextFile(
    "components/esmera/StorefrontLayout.tsx",
  );
  const app = await Deno.readTextFile("routes/_app.tsx");
  const css = await Deno.readTextFile("static/css/footer.css");

  // Modelo "rodapé editorial enxuto": assinatura + lista privada, três
  // colunas e uma linha base única.
  assertStringIncludes(footer, 'class="esv-footer esv-ft"');
  assertStringIncludes(footer, 'class="esv-ft-top"');
  assertStringIncludes(footer, 'class="esv-ft-wordmark"');
  assertStringIncludes(footer, 'class="esv-ft-bottom"');
  assertStringIncludes(footer, "<FooterColumns columns={columns} />");
  assertStringIncludes(footer, 'title: "Explorar"');
  assertStringIncludes(footer, 'title: "Ateliê"');
  assertStringIncludes(footer, 'title: "Atendimento"');
  assertStringIncludes(columns, "aria-expanded={isOpen}");
  // A lista privada continua usando o captador de WhatsApp do CMS.
  assertStringIncludes(form, '"/api/esmera-lead"');
  assertStringIncludes(form, "Lista privada");

  // O rodapé segue a taxonomia publicada no backend, sem lista hardcoded.
  assertStringIncludes(layout, "collectionLinks={shell.categories}");
  assertStringIncludes(layout, "categoryTree={shell.menu}");
  assertStringIncludes(footer, "categoryTree?: NavigationNode[]");
  assertStringIncludes(footer, ".slice(0, 6)");
  assertEquals(footer.includes("COLLECTION_ORDER"), false);
  assertStringIncludes(layout, "instagramHref={shell.instagramHref}");

  const aboutCss = app.indexOf('css("pages/a-esmera.css")');
  const footerCss = app.indexOf('css("footer.css")');
  assert(aboutCss >= 0 && footerCss > aboutCss);
  assertStringIncludes(app, 'const styleRevision = "');

  assertStringIncludes(css, ".esv-footer.esv-ft");
  assertStringIncludes(
    css,
    "grid-template-columns: repeat(3, minmax(120px, 1fr));",
  );
  assertStringIncludes(css, "@media (max-width: 767px)");
  assertStringIncludes(css, "grid-template-rows: 0fr;");
  assertStringIncludes(css, "@media (prefers-reduced-motion: reduce)");
});
