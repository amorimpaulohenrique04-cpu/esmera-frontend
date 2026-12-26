import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

/**
 * O botão flutuante do WhatsApp fica no canto inferior direito. Sobre uma
 * grade de produtos ele cobre o "+" e o preço dos cards da coluna da direita,
 * então some enquanto uma grade passa pela faixa inferior da tela e volta
 * quando ela sai. O WhatsApp continua no carrinho e no rodapé.
 */
const MUTED_CLASS = "esv-whatsapp-muted";
const covering = new Set<Element>();

function sync() {
  document.documentElement.classList.toggle(MUTED_CLASS, covering.size > 0);
}

export function useWhatsAppClearance(
  ref: RefObject<Element>,
  deps: unknown[] = [],
) {
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) covering.add(el);
      else covering.delete(el);
      sync();
    }, { rootMargin: "-86% 0px 0px 0px" });
    observer.observe(el);
    return () => {
      observer.disconnect();
      covering.delete(el);
      sync();
    };
  }, deps);
}
