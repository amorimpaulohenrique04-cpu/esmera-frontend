import { EsmeraImage, EsmeraPicture } from "./ResponsiveMedia.tsx";
import type { Props as InterludeProps } from "../../sections/Esmera/MatterInterlude.tsx";
import type { Props as ProvenanceProps } from "../../sections/Esmera/Provenance.tsx";

export interface Props {
  interlude?: InterludeProps | null;
  provenance?: ProvenanceProps | null;
}

/**
 * Foto menor: as etapas "Transformação" (2ª) e "Origem" (1ª) do CMS
 * mostram mãos trabalhando a pedra; a 3ª (registro) não entra.
 */
const DETAIL_STAGE_ORDER = [1, 0];

/**
 * Manifesto da home (Fase 5, galeria editorial): grade assimétrica de 12
 * colunas, sem numeração. Foto alta da matéria nas colunas 1–5; nas
 * colunas 7–11, a frase do manifesto em serifada, o texto do processo e
 * uma segunda foto menor, mais abaixo.
 */
export default function HomeOrigin({ interlude, provenance }: Props) {
  const title = interlude?.title?.trim() || provenance?.title?.trim() || "";
  if (!title) return null;
  const kicker = provenance?.eyebrow?.trim() || "Nosso processo";
  const text = provenance?.text?.trim() || "";
  const image = interlude?.image;
  const stages = provenance?.stages ?? [];
  const detail = DETAIL_STAGE_ORDER
    .map((index) => stages[index])
    .find((stage) => stage?.image);

  return (
    <section
      id="provenance"
      class="esh-manifest"
      aria-labelledby="esh-origin-title"
    >
      <div id="about" class="esv-shell esh-manifest-grid">
        {image && (
          <figure class="esh-manifest-media" data-motion="media-reveal">
            <EsmeraPicture
              class="esh-manifest-picture"
              desktopSrc={image}
              mobileSrc={interlude?.mobileImage || image}
              alt={interlude?.imageAlt ?? ""}
              desktopWidth={1200}
              desktopHeight={1600}
              mobileWidth={900}
              mobileHeight={1200}
              loading="lazy"
              decoding="async"
            />
          </figure>
        )}
        <div class="esh-manifest-copy" data-motion="reveal">
          <p class="esv-kicker">{kicker}</p>
          <h2 id="esh-origin-title" class="esh-manifest-title">{title}</h2>
          {text && <p class="esh-manifest-text">{text}</p>}
          {detail && (
            <figure class="esh-manifest-detail" data-motion="media-reveal">
              <EsmeraImage
                src={detail.image}
                alt="Mãos trabalhando a pedra no ateliê"
                width={400}
                height={500}
                sizes="(max-width: 899px) 60vw, 22vw"
                loading="lazy"
                decoding="async"
              />
            </figure>
          )}
        </div>
      </div>
    </section>
  );
}
