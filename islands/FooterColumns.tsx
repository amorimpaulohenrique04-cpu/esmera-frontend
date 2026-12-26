import { useState } from "preact/hooks";

export type FooterColumn = {
  id: string;
  title: string;
  links: { label: string; href: string; external: boolean }[];
};

/**
 * Colunas de links do rodapé. No desktop ficam sempre abertas; no celular
 * viram sanfonas para o rodapé não pedir uma rolagem longa.
 */
export default function FooterColumns(
  { columns }: { columns: FooterColumn[] },
) {
  const [open, setOpen] = useState<string | null>(null);

  return (
    <nav class="esv-ft-columns" aria-label="Rodapé">
      {columns.map((column) => {
        const isOpen = open === column.id;
        const panelId = `esv-ft-col-${column.id}`;
        return (
          <div
            class={`esv-ft-col${isOpen ? " is-open" : ""}`}
            key={column.id}
          >
            <button
              type="button"
              class="esv-ft-col-head"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : column.id)}
            >
              <span class="esv-ft-col-title">{column.title}</span>
              <svg
                class="esv-ft-col-icon"
                viewBox="0 0 12 12"
                width="12"
                height="12"
                aria-hidden="true"
                focusable="false"
              >
                <path d="M2.5 4.5 6 8l3.5-3.5" />
              </svg>
            </button>
            <div class="esv-ft-links-wrap" id={panelId}>
              <div class="esv-ft-links-inner">
                <ul class="esv-ft-links">
                  {column.links.map((link) => (
                    <li key={`${link.label}-${link.href}`}>
                      <a
                        href={link.href}
                        target={link.external ? "_blank" : undefined}
                        rel={link.external ? "noopener noreferrer" : undefined}
                      >
                        {link.label}
                        {link.external && (
                          <span class="esv-sr-only">
                            Abre em uma nova janela
                          </span>
                        )}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );
      })}
    </nav>
  );
}
