import {
  type EditorialPdpOptions,
  renderEditorialPdp,
} from "./editorialPdp.ts";

/** Keep the supplied composition, with styles confined to the PDP content. */
export async function editorialPdpView(options: EditorialPdpOptions) {
  const document = await renderEditorialPdp(options);
  const css = document.match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? "";
  const start = document.indexOf('<div class="container breadcrumb-bar"');
  const end = document.indexOf('<section class="related-section"');
  const markup = document.slice(start, end)
    .replace(
      '<main class="container pdp-main">',
      '<div class="container pdp-main">',
    )
    .replace("</main>", "</div>").replace(
      '<p class="whatsapp-note">',
      '<p id="pdpFeedback" role="status" aria-live="polite"></p><p class="whatsapp-note">',
    );
  const mobileBar = document.match(
    /<div class="mobile-sticky-bar">[\s\S]*?id="mobileAddBtn"[\s\S]*?<\/div>/,
  )?.[0] ?? "";
  return {
    css: `@scope (.esm-editorial) { ${
      css.replace(/:root|\bhtml(?=\s*\{)|\bbody(?=\s*\{)/g, ":scope")
    } }`,
    markup: markup + mobileBar,
  };
}
