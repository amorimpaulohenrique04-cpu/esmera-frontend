import { ImageWidget } from "apps/admin/widgets.ts";
import HomeDirectory, {
  type DirectoryItem,
} from "../../islands/HomeDirectory.tsx";
import { categoryDisplayName } from "../../lib/esmera/displayName.ts";
import { mergeDefined } from "../../lib/esmera/editorialProps.ts";
import {
  loadResolvedHome,
  type ResolvedHome,
} from "../../lib/esmera/homeData.ts";
import type { NavigationLink } from "../../lib/payload/types.ts";

export interface TerritoryPanel {
  image: ImageWidget;
  alt: string;
  eyebrow: string;
  title: string;
  text?: string;
  category?: NavigationLink | null;
  cta?: NavigationLink | null;
}

export interface Props {
  panels?: TerritoryPanel[];
}

const baselineCategoryLinks: Record<string, NavigationLink> = {
  esculturas: {
    label: "Explorar esculturas",
    href: "/colecao/esculturas",
    external: false,
  },
  vasos: {
    label: "Explorar vasos",
    href: "/colecao/vasos",
    external: false,
  },
  bandejas: {
    label: "Explorar bandejas",
    href: "/colecao/bandejas",
    external: false,
  },
};

function normalizeCategoryKey(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/** The card title is the category's own name, so it matches the menu. */
function panelTitle(panel: TerritoryPanel): string {
  return panel.category?.label
    ? categoryDisplayName(panel.category.label)
    : panel.title;
}

function getPanelDestination(
  panel: TerritoryPanel,
): NavigationLink | null {
  return panel.category ?? panel.cta ??
    baselineCategoryLinks[normalizeCategoryKey(panel.eyebrow)] ?? null;
}

export const loader = async (props: Props) => ({
  ...props,
  resolvedHome: await loadResolvedHome(),
});

/**
 * Índice da coleção (protótipo, Fase 4): os painéis do CMS viram a lista
 * numerada com foto ao lado; `extraItems` completa com as demais categorias
 * do menu que têm foto própria no CMS.
 */
export default function Matter(
  props: Props & {
    resolvedHome?: ResolvedHome;
    extraItems?: DirectoryItem[];
  },
) {
  if (props.resolvedHome?.matter === null) return null;
  const { resolvedHome, extraItems = [], ...editorialProps } = props;
  const source = mergeDefined<Props>(resolvedHome?.matter, editorialProps);
  const panels = source.panels ?? [];
  if (panels.length === 0) return null;

  const items: DirectoryItem[] = [];
  for (const panel of panels.slice(0, 3)) {
    const destination = getPanelDestination(panel);
    if (!destination || !panel.image) continue;
    items.push({
      label: panelTitle(panel),
      href: destination.href,
      text: panel.text,
      image: panel.image,
      alt: panel.alt,
    });
  }
  for (const extra of extraItems) {
    if (items.length >= 6) break;
    if (items.some((item) => item.href === extra.href)) continue;
    items.push(extra);
  }
  if (items.length === 0) return null;

  return (
    <section
      id="territory"
      class="esh-directory-section"
      aria-labelledby="esh-directory-title"
    >
      <div class="esv-shell">
        <HomeDirectory
          eyebrow="Índice da coleção"
          title="Explore a coleção por categoria."
          items={items}
        />
      </div>
    </section>
  );
}
