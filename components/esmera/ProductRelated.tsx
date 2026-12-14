import { useEffect, useRef, useState } from "preact/hooks";
import { optimizePayloadMediaURL } from "../../lib/esmera/mediaVariant.ts";
import type { EsmeraObject } from "../../lib/payload/types.ts";

interface ProductRelatedProps {
  loading: boolean;
  items: EsmeraObject[];
  onSelect: (item: EsmeraObject) => void;
}

/** Um cartão (160px) mais o espaço entre eles (8px). */
const STEP = 168;

function Chevron({ direction }: { direction: "previous" | "next" }) {
  return (
    <svg
      aria-hidden="true"
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.3"
    >
      <path d={direction === "previous" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  );
}

/**
 * "Você também vai gostar": uma linha de peças com rolagem suave e setas
 * discretas no cabeçalho. Escolher uma peça troca o conteúdo do modal.
 */
export default function ProductRelated(
  { loading, items, onSelect }: ProductRelatedProps,
) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const updateEdges = () => {
    const track = trackRef.current;
    if (!track) return;
    setEdges({
      start: track.scrollLeft <= 2,
      end: track.scrollLeft + track.clientWidth >= track.scrollWidth - 2,
    });
  };

  // Novas peças voltam ao começo da linha.
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: "auto" });
    updateEdges();
  }, [items, loading]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateEdges);
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  const scroll = (direction: 1 | -1) => {
    const still = typeof globalThis.matchMedia === "function" &&
      globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
    trackRef.current?.scrollBy({
      left: direction * STEP,
      behavior: still ? "auto" : "smooth",
    });
  };

  return (
    <section
      class="esv-related"
      aria-labelledby="esv-related-title"
      aria-busy={loading}
    >
      <div class="esv-related-header">
        <h3 id="esv-related-title" class="esv-related-title">
          Você também vai gostar
        </h3>
        <div class="esv-related-nav">
          <button
            class="esv-related-arrow"
            type="button"
            aria-label="Peças anteriores"
            disabled={edges.start}
            onClick={() => scroll(-1)}
          >
            <Chevron direction="previous" />
          </button>
          <button
            class="esv-related-arrow"
            type="button"
            aria-label="Próximas peças"
            disabled={edges.end}
            onClick={() => scroll(1)}
          >
            <Chevron direction="next" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        class="esv-related-track"
        onScroll={updateEdges}
      >
        {loading
          ? Array.from(
            { length: 3 },
            (_, index) => (
              <div class="esv-related-skeleton" aria-hidden="true" key={index}>
                <span />
                <i />
                <i />
              </div>
            ),
          )
          : items.map((item) => (
            <button
              class="esv-related-card"
              type="button"
              key={item.id}
              onClick={() => onSelect(item)}
            >
              <span class="esv-related-media">
                <img
                  src={optimizePayloadMediaURL(item.image, 480)}
                  alt={item.alt}
                  width="320"
                  height="400"
                  loading="lazy"
                  decoding="async"
                />
              </span>
              <span class="esv-related-info">
                <span class="esv-related-name">{item.title}</span>
                <span class="esv-related-price">{item.formattedPrice}</span>
              </span>
            </button>
          ))}
      </div>
    </section>
  );
}
