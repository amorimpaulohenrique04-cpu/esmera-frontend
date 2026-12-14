import { assertFalse, assertStringIncludes } from "@std/assert";

Deno.test("product modal has one revisioned stylesheet with no override layers", async () => {
  const app = await Deno.readTextFile("routes/_app.tsx");
  const css = await Deno.readTextFile(
    "static/css/components/product-modal.css",
  );

  assertStringIncludes(app, 'const styleRevision = "');
  assertStringIncludes(
    app,
    'css("components/product-modal.css")',
  );
  assertFalse(app.includes("esmera-product-modal-v2.css"));
  assertFalse(app.includes("esmera-product-modal-frame-fix.css"));
  assertFalse(app.includes("esmera-product-media-v16.css"));
  assertFalse(app.includes("esmera-hotfix-product-modal.css"));
  assertFalse(css.includes("!important"));
  assertFalse(css.includes("--esv-modal-gallery-ratio"));
  // Fase 5: a vitrine do modal tem o zoom embutido; não há visualizador à parte.
  assertFalse(css.includes(".esv-product-viewer-stage"));
  assertStringIncludes(css, ".esv-stage-viewport");
  assertStringIncludes(css, "touch-action: none;");
});
