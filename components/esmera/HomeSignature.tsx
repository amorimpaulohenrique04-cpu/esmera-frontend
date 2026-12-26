import { getAvailabilityMeta } from "./availability.ts";
import { EsmeraImage } from "./ResponsiveMedia.tsx";
import ProductActions from "../../islands/ProductActions.tsx";
import type { EsmeraObject } from "../../lib/payload/types.ts";

export interface Props {
  product?: EsmeraObject;
  eyebrow?: string;
  editorialText?: string;
  dimensions?: string;
  instanceKey?: string;
}

function toDomToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "object";
}

/**
 * Peça em destaque na home (protótipo, Fase 4): bloco dividido claro, foto
 * de um lado e, do outro, nome, texto, ficha em linhas finas e preço.
 * A página de produto continua usando SignatureObject.
 */
export default function HomeSignature({
  product,
  eyebrow = "Peça em destaque",
  editorialText =
    "Veja os detalhes de material, acabamento e dimensões desta peça.",
  dimensions = "",
  instanceKey,
}: Props) {
  if (!product) return null;
  const availability = getAvailabilityMeta(product.availability);
  const facts = [
    product.material ? { label: "Matéria", value: product.material } : null,
    dimensions ? { label: "Dimensões", value: dimensions } : null,
    product.edition ? { label: "Edição", value: product.edition } : null,
    // Só quando muda algo para quem compra (sob encomenda, indisponível).
    availability.label !== "Disponível"
      ? { label: "Disponibilidade", value: availability.label }
      : null,
  ].filter((item): item is { label: string; value: string } => Boolean(item));
  const cover = product.gallery.find((item) => item.role === "cover");
  const image = cover?.url || product.image;
  const alt = cover?.alt || product.alt;
  const sectionId = `signature-${toDomToken(instanceKey ?? product.id)}`;
  const titleId = `${sectionId}-title`;

  return (
    <section
      id={sectionId}
      class="esh-split-section esh-feature esv-signature"
      aria-labelledby={titleId}
    >
      <div class="esv-shell">
        <div class="esh-split is-light">
          <figure class="esh-split-media" data-motion="media-reveal">
            <EsmeraImage
              class="esv-signature-image-primary"
              src={image}
              alt={alt}
              loading="lazy"
              decoding="async"
              width={1400}
              height={1050}
              sizes="(max-width: 899px) 100vw, 50vw"
            />
          </figure>
          <div class="esh-split-copy esh-feature-copy" data-motion="reveal">
            <p class="esv-kicker">{eyebrow}</p>
            <h2 id={titleId}>{product.title}</h2>
            {product.subtitle && (
              <p class="esh-feature-subtitle">
                {product.subtitle.replace(/\bc\/\s*/gi, "com ")}
              </p>
            )}
            <p>{editorialText}</p>
            <dl class="esh-specs">
              {facts.slice(0, 4).map((fact) => (
                <div key={fact.label}>
                  <dt>{fact.label}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
            {product.price && <p class="esh-feature-price">{product.price}</p>}
            <ProductActions
              productId={product.id}
              productTitle={product.title}
              product={product}
              compact
              emphasized
              arrow="right"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
