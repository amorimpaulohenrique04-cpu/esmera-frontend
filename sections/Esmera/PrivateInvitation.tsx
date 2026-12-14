import { Fragment } from "preact";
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

/** Linha única de escopo do cartão de ateliê na home (texto aprovado). */
const ATELIER_SCOPE = [
  "Arquitetura",
  "Interiores",
  "Presentes Corporativos",
];

/**
 * Convite ao atendimento sob medida.
 * Fase 5: na home (`inPair`) é o cartão de ateliê antes do rodapé: moldura
 * fina, título em serifada, uma linha de escopo e um CTA, sem foto. Fora
 * da home (bloco solto do Deco) mantém a seção própria.
 */
export default function PrivateInvitation(
  props: Props & { resolvedHome?: ResolvedHome; inPair?: boolean },
) {
  if (props.resolvedHome?.privateInvitation === null) return null;
  const source = props.resolvedHome?.privateInvitation ?? props;
  const inPair = props.inPair ?? false;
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

  if (inPair) {
    return (
      <section
        id="private"
        class="esh-atelier-section"
        aria-labelledby="esv-private-title"
      >
        <div class="esv-shell">
          <div class="esh-atelier" data-motion="reveal">
            <p class="esv-kicker">Sob medida</p>
            <h2 id="esv-private-title" class="esh-atelier-title">{title}</h2>
            <p class="esh-atelier-scope">
              {ATELIER_SCOPE.map((item, i) => (
                <Fragment key={item}>
                  {i > 0 && " "}
                  <span>
                    {i < ATELIER_SCOPE.length - 1 ? `${item} ·` : item}
                  </span>
                </Fragment>
              ))}
            </p>
            {ctaLabel && (
              <a class="esh-btn-solid" href={ctaHref}>
                {ctaLabel} <Arrow size={13} direction="right" />
              </a>
            )}
          </div>
        </div>
      </section>
    );
  }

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
