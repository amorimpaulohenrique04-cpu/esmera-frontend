import Icon from "../../components/ui/Icon.tsx";
import FooterColumns, {
  type FooterColumn,
} from "../../islands/FooterColumns.tsx";
import FooterLeadForm from "../../islands/FooterLeadForm.tsx";
import { displayLabel } from "../../lib/esmera/collectionEditorial.ts";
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

const TAGLINE =
  "Objetos autorais em pedra natural, esculpidos para permanecer.";

function normalizedLabel(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLocaleLowerCase("pt-BR");
}

const STONES_HREF = "/colecao/colecoes";

/**
 * "Explorar" segue o menu principal publicado no CMS: as categorias de
 * primeiro nível da coleção, sem a página de pedras (que fica em Ateliê).
 */
function resolveExploreLinks(
  tree: NavigationNode[],
  fallbackLinks: NavigationLink[],
): NavigationLink[] {
  const fromTree = tree
    .filter((node) =>
      node.href.startsWith("/colecao/") && node.href !== STONES_HREF &&
      normalizedLabel(node.label) !== "colecoes"
    )
    .map((node) => ({
      label: displayLabel(node.label),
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

function emailFrom(href: string, label: string): string {
  const fromHref = href.startsWith("mailto:")
    ? href.slice("mailto:".length).split("?")[0]
    : "";
  const value = fromHref || (label.includes("@") ? label : "");
  return value.trim().toLocaleLowerCase("pt-BR");
}

export default function Footer(
  props: Props & { resolvedHome?: ResolvedHome },
) {
  const source = props.resolvedHome?.footer ?? props;
  if (!source.siteName && !source.contactHref && !source.statement) return null;

  const year = new Date().getFullYear();
  const siteName = source.siteName || "Esméra";
  const instagramHref = props.instagramHref || "";
  const contactHref = source.contactHref || "/contato";
  const email = emailFrom(contactHref, source.contactLabel || "");
  const hasStones = (props.categoryTree ?? []).some((node) =>
    node.href === STONES_HREF
  );

  const columns: FooterColumn[] = [
    {
      id: "explorar",
      title: "Explorar",
      links: resolveExploreLinks(
        props.categoryTree ?? [],
        props.collectionLinks ?? [],
      ),
    },
    {
      id: "atelie",
      title: "Ateliê",
      links: [
        { label: "Sobre", href: "/pagina/a-esmera", external: false },
        ...(hasStones
          ? [{
            label: "Coleções de pedras",
            href: STONES_HREF,
            external: false,
          }]
          : []),
        { label: "Todas as peças", href: "/colecao", external: false },
        { label: "Favoritos", href: "/favoritos", external: false },
      ],
    },
    {
      id: "atendimento",
      title: "Atendimento",
      links: [
        ...(source.whatsappHref
          ? [{
            label: source.whatsappLabel || "WhatsApp",
            href: source.whatsappHref,
            external: true,
          }]
          : []),
        { label: "Contato", href: "/contato", external: false },
        ...(email
          ? [{ label: email, href: `mailto:${email}`, external: false }]
          : []),
      ],
    },
  ];

  return (
    <footer id="footer" class="esv-footer esv-ft">
      <div class="esv-ft-container">
        <div class="esv-ft-top">
          <section
            id="contact"
            class="esv-ft-brand"
            aria-labelledby="esv-ft-news-label"
          >
            <a
              class="esv-ft-wordmark"
              href="/"
              aria-label={`${siteName} — início`}
            >
              <img
                src="/esmera-wordmark.png"
                alt=""
                width="1222"
                height="288"
                loading="lazy"
                decoding="async"
              />
            </a>
            <p class="esv-ft-tagline">{TAGLINE}</p>
            <FooterLeadForm />
          </section>

          <FooterColumns columns={columns} />
        </div>

        <div class="esv-ft-bottom">
          <span class="esv-ft-copy">© {year} {siteName}</span>
          {(source.privacyHref || source.termsHref) && (
            <nav class="esv-ft-legal" aria-label="Informações legais">
              {source.privacyHref && (
                <a href={source.privacyHref}>
                  {source.privacyLabel || "Privacidade"}
                </a>
              )}
              {source.termsHref && (
                <a href={source.termsHref}>{source.termsLabel || "Termos"}</a>
              )}
            </nav>
          )}

          <div class="esv-ft-meta">
            {instagramHref && (
              <a
                class="esv-ft-social"
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
              >
                Instagram
                <span class="esv-sr-only">Abre em uma nova janela</span>
              </a>
            )}
            <a class="esv-ft-top-link" href="#main-content">
              <span>Topo</span>
              <span aria-hidden="true">↑</span>
            </a>
          </div>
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
