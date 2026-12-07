import Arrow from "../../components/esmera/Arrow.tsx";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";

export interface Props {
  eyebrow?: string;
  title?: string;
  /** @format textarea */
  text?: string;
  ctaLabel?: string;
  ctaHref?: string;
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

/** Convite ao atendimento: caixa em pedra, texto centrado (protótipo). */
export default function PrivateInvitation(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  if (props.resolvedHome?.privateInvitation === null) return null;
  const source = props.resolvedHome?.privateInvitation ?? props;
  const {
    eyebrow = "Atendimento Exclusivo",
    title = "Uma peça pode começar com uma ideia.",
    text =
      "Para projetos especiais, desenvolvemos peças sob encomenda a partir do espaço, das medidas, do uso e da pedra escolhida.",
    ctaLabel = "Conversar sobre seu projeto",
    ctaHref = "",
  } = source;
  if (!ctaHref) return null;
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  return (
    <section
      id="private"
      class="esh-private-section"
      aria-labelledby="esv-private-title"
    >
      <div class="esv-shell">
        <div class="esh-private" data-motion="reveal">
          <p class="esv-kicker">{eyebrow}</p>
          <h2 id="esv-private-title">{title}</h2>
          {paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {ctaLabel && (
            <a class="esv-text-link" href={ctaHref}>
              {ctaLabel} <Arrow size={13} />
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
