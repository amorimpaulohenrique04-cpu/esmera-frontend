import { ImageWidget } from "apps/admin/widgets.ts";
import { EsmeraImage } from "../../components/esmera/ResponsiveMedia.tsx";
import { mergeDefined } from "../../lib/esmera/editorialProps.ts";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";
import type { NavigationLink } from "../../lib/payload/types.ts";

export interface ProvenanceStage {
  title: string;
  text: string;
  image: ImageWidget;
  alt: string;
  linkLabel?: string;
  linkHref?: string;
}

export interface Props {
  eyebrow?: string;
  title?: string;
  text?: string;
  image?: ImageWidget;
  imageAlt?: string;
  stages?: ProvenanceStage[];
  cta?: NavigationLink | null;
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

export default function Provenance(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  if (props.resolvedHome?.provenance === null) return null;
  const { resolvedHome, ...editorialProps } = props;
  const source = mergeDefined<Props>(resolvedHome?.provenance, editorialProps);
  const {
    eyebrow = "",
    title = "",
    text = "",
    image,
    imageAlt = "",
    stages = [],
    cta,
  } = source;
  const visibleStages = stages.slice(0, 6);
  if (!title && !text && !image && visibleStages.length === 0) return null;
  return (
    <section
      id="provenance"
      class="esh-process-section"
      aria-labelledby="esv-provenance-title"
    >
      <div class="esv-shell">
        <div class="esh-section-bar">
          <h2 id="esv-provenance-title">
            {[eyebrow, title].filter(Boolean).join(" · ")}
          </h2>
          {cta && <a class="esv-text-link" href={cta.href}>{cta.label}</a>}
        </div>
        {text && <p class="esh-process-intro">{text}</p>}
        {image && visibleStages.length === 0 && (
          <figure class="esh-process-wide" data-motion="media-reveal">
            <EsmeraImage
              src={image}
              alt={imageAlt}
              loading="lazy"
              decoding="async"
              width={1800}
              height={1100}
              sizes="100vw"
            />
          </figure>
        )}
        <ol class="esh-process">
          {visibleStages.map((stage, index) => (
            <li
              key={`${stage.title}-${index}`}
              class="esh-process-step"
              data-motion="reveal"
              data-motion-order={String(index)}
            >
              <figure class="esh-process-media">
                <EsmeraImage
                  src={stage.image}
                  alt={stage.alt}
                  loading="lazy"
                  decoding="async"
                  width={1200}
                  height={900}
                  sizes="(max-width: 899px) 100vw, 33vw"
                />
              </figure>
              <div class="esh-process-copy">
                <span class="esh-process-num">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3>{stage.title}</h3>
                <p>{stage.text}</p>
                {stage.linkLabel && stage.linkHref && (
                  <a class="esv-text-link" href={stage.linkHref}>
                    {stage.linkLabel}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
        <aside class="esh-process-note" data-motion="reveal">
          <p class="esv-kicker">Assinatura da pedra</p>
          <p class="esh-process-note-text">
            Cada peça é única. Os veios, a cor e o desenho mudam de pedra para
            pedra, então nenhuma peça repete a outra, mesmo numa edição.
          </p>
        </aside>
      </div>
    </section>
  );
}
