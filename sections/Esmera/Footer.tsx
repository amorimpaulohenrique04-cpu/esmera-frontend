import Icon from "../../components/ui/Icon.tsx";
import FooterLeadForm from "../../islands/FooterLeadForm.tsx";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";
import type { NavigationNode } from "../../lib/payload/navigation.ts";
import type { NavigationLink } from "../../lib/payload/types.ts";

export interface Props {
  siteName?: string;
  statement?: string;
  contactLabel?: string;
  contactHref?: string;
  privacyLabel?: string;
  privacyHref?: string;
  termsLabel?: string;
  termsHref?: string;
  location?: string;
  whatsappLabel?: string;
  whatsappHref?: string;
  instagramHref?: string;
  collectionLinks?: NavigationLink[];
  categoryTree?: NavigationNode[];
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

function normalizedLabel(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

function resolvePieceLinks(
  tree: NavigationNode[],
  fallbackLinks: NavigationLink[],
): NavigationLink[] {
  const piecesRoot = tree.find((node) =>
    node.href === "/colecao/pecas" || normalizedLabel(node.label) === "pecas"
  );

  const fromTree = (piecesRoot?.children ?? [])
    .filter((node) => Boolean(node.href))
    .map((node) => ({
      label: node.label,
      href: node.href,
      external: node.external,
    }));

  if (fromTree.length > 0) return fromTree.slice(0, 6);

  const fromBackend = fallbackLinks
    .filter((link) => link.href.startsWith("/colecao/"))
    .filter((link, index, links) =>
      links.findIndex((candidate) => candidate.href === link.href) === index
    )
    .slice(0, 6);

  return fromBackend.length > 0
    ? fromBackend
    : [{ label: "Todas as peças", href: "/colecao", external: false }];
}

function ExternalAttrs({ external }: { external: boolean }) {
  if (!external) return null;
  return <span class="esv-sr-only">Abre em uma nova janela</span>;
}

export default function Footer(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  const source = props.resolvedHome?.footer ?? props;
  if (!source.siteName && !source.contactHref && !source.statement) return null;

  const year = new Date().getFullYear();
  const pieces = resolvePieceLinks(
    props.categoryTree ?? [],
    props.collectionLinks ?? [],
  );
  const contactHref = source.contactHref || "#contact";
  const instagramHref = props.instagramHref || "";
  const siteName = source.siteName || "ESMÉRA";

  const institutionalLinks = [
    { label: "A Esméra", href: "/pagina/a-esmera" },
    { label: "Todas as peças", href: "/colecao" },
    { label: "Favoritos", href: "/favoritos" },
    { label: "Contato", href: contactHref },
  ];

  return (
    <footer id="footer" class="esv-footer esv-footer-premium">
      <div class="esv-footer-shell">
        <div class="esv-footer-grid">
          <nav
            class="esv-footer-column"
            aria-labelledby="esv-footer-collections"
          >
            <h2 id="esv-footer-collections" class="esv-footer-heading">
              Peças
            </h2>
            <ul class="esv-footer-links">
              {pieces.map((link) => (
                <li key={`${link.label}-${link.href}`}>
                  <a
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                  >
                    <span>{link.label}</span>
                    <ExternalAttrs external={link.external} />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav
            class="esv-footer-column"
            aria-labelledby="esv-footer-institutional"
          >
            <h2 id="esv-footer-institutional" class="esv-footer-heading">
              Esméra
            </h2>
            <ul class="esv-footer-links">
              {institutionalLinks.map((link) => (
                <li key={link.label}>
                  <a href={link.href}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <section
            class="esv-footer-column"
            aria-labelledby="esv-footer-channels"
          >
            <h2 id="esv-footer-channels" class="esv-footer-heading">
              Atendimento
            </h2>
            <ul class="esv-footer-links esv-footer-socials">
              {source.whatsappHref && (
                <li>
                  <a
                    class="esv-footer-social"
                    href={source.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>{source.whatsappLabel || "WhatsApp"}</span>
                    <ExternalAttrs external />
                  </a>
                </li>
              )}
              {instagramHref && (
                <li>
                  <a
                    class="esv-footer-social"
                    href={instagramHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span>Instagram</span>
                    <ExternalAttrs external />
                  </a>
                </li>
              )}
              {source.location && (
                <li>
                  <span>{source.location}</span>
                </li>
              )}
            </ul>
          </section>

          <section
            id="contact"
            class="esv-footer-column esv-footer-relationship"
            aria-labelledby="esv-footer-relationship"
          >
            <h2
              id="esv-footer-relationship"
              class="esv-footer-newsletter-title"
            >
              Novos lançamentos, histórias e peças especiais.
            </h2>
            <p class="esv-footer-newsletter-copy">
              Receba novidades, lançamentos e seleções da Esméra em primeira
              mão.
            </p>

            <FooterLeadForm />
          </section>
        </div>

        <div class="esv-footer-bottom-bar">
          <div class="esv-footer-meta">
            <span class="esv-footer-curation-badge">
              Joias para o lar · Peças autorais em pedra natural
            </span>
            <span class="esv-footer-copyright">© {year} {siteName}</span>
            <nav class="esv-footer-legal" aria-label="Informações legais">
              {source.privacyHref && (
                <a href={source.privacyHref}>{source.privacyLabel}</a>
              )}
              {source.termsHref && (
                <a href={source.termsHref}>{source.termsLabel}</a>
              )}
            </nav>
          </div>

          <a
            class="esv-footer-wordmark"
            href="/"
            aria-label={`${siteName} — início`}
          >
            <span aria-hidden="true">Esméra</span>
          </a>
        </div>
      </div>

      {source.whatsappHref && (
        <a
          class="esv-whatsapp-sticky"
          href={source.whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com a Esméra no WhatsApp"
        >
          <Icon id="WhatsApp" size={18} aria-hidden="true" />
          <span class="esv-whatsapp-label">
            {source.whatsappLabel || "WhatsApp"}
          </span>
        </a>
      )}
    </footer>
  );
}
