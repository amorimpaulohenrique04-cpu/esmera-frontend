import { useEffect } from "preact/hooks";
import type { EsmeraObject } from "../lib/payload/types.ts";

/** Preserve every existing card; only its product destination changes. */
export default function ProductPageNavigation() {
  useEffect(() => {
    const navigate = (slug?: string) => {
      if (!slug?.trim()) return;
      const link = document.createElement("a");
      link.href = `/produto/${encodeURIComponent(slug.trim())}`;
      document.body.append(link);
      // A normal link also works in the self-contained exported prototype.
      link.click();
      link.remove();
    };
    const open = (event: Event) => {
      const detail = (event as CustomEvent<{ product?: EsmeraObject }>).detail;
      navigate(detail?.product?.slug);
    };
    globalThis.addEventListener("esmera:open-product", open);
    const legacySlug = new URL(globalThis.location.href).searchParams.get(
      "produto",
    );
    if (legacySlug) navigate(legacySlug);
    return () => globalThis.removeEventListener("esmera:open-product", open);
  }, []);
  return null;
}
