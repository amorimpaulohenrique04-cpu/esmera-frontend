import type { StorefrontCategory } from "../payload/navigation.ts";
import { categoryDisplayName } from "./displayName.ts";

export interface SubcategoryLink {
  label: string;
  href: string;
  current: boolean;
}

export interface SubcategoryNav {
  /** Name of the group the links belong to ("Lavabo"). */
  label: string;
  links: SubcategoryLink[];
}

type Node = Pick<StorefrontCategory, "id" | "slug" | "title" | "parentId" | "order">;

function byOrder(a: Node, b: Node) {
  return (a.order ?? 0) - (b.order ?? 0) || a.title.localeCompare(b.title);
}

/**
 * Text links under a collection title, built only from the CMS tree:
 * - a collection with children lists "Todos" (itself) and its children;
 * - a leaf lists "Todos" (its parent) and its siblings.
 * Returns null when the tree has nothing to show.
 */
export function subcategoryNav(
  categories: Node[],
  slug: string,
): SubcategoryNav | null {
  const current = categories.find((item) => item.slug === slug);
  if (!current) return null;
  const childrenOf = (id: string) =>
    categories.filter((item) => String(item.parentId ?? "") === String(id))
      .sort(byOrder);

  const children = childrenOf(current.id);
  const group = children.length > 0
    ? current
    : categories.find((item) => String(item.id) === String(current.parentId));
  if (!group) return null;
  const members = children.length > 0 ? children : childrenOf(group.id);
  if (members.length < 2 && children.length === 0) return null;

  return {
    label: categoryDisplayName(group.title),
    links: [
      {
        label: "Todos",
        href: `/colecao/${group.slug}`,
        current: group.slug === slug,
      },
      ...members.map((item) => ({
        label: categoryDisplayName(item.title),
        href: `/colecao/${item.slug}`,
        current: item.slug === slug,
      })),
    ],
  };
}
