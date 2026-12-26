import { useEffect, useRef, useState } from "preact/hooks";
import Arrow from "../components/esmera/Arrow.tsx";

export interface ShelfTab {
  /** id do painel renderizado no servidor. */
  panelId: string;
  label: string;
  href: string;
  linkLabel: string;
}

export interface Props {
  tabs: ShelfTab[];
  /** Nome do grupo de abas para leitores de tela. */
  label?: string;
}

/**
 * Abas da vitrine da home: Seleção e Recém-chegadas dividem um único
 * bloco. Os painéis vêm prontos do servidor; a ilha só alterna o atributo
 * `hidden` e o link "ver tudo" do lado direito.
 */
export default function HomeShelfTabs({ tabs, label = "Vitrine" }: Props) {
  const [active, setActive] = useState(0);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    tabs.forEach((tab, index) => {
      const panel = document.getElementById(tab.panelId);
      if (panel) panel.hidden = index !== active;
    });
  }, [active, tabs]);

  // As fotos das outras abas só começam a baixar quando alguém se aproxima
  // das abas (ver .esh-shelf-stage no CSS da home).
  const wake = () =>
    tabs.forEach((tab) =>
      document.getElementById(tab.panelId)?.parentElement
        ?.setAttribute("data-awake", "")
    );

  if (tabs.length === 0) return null;
  const current = tabs[Math.min(active, tabs.length - 1)];

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = (active + step + tabs.length) % tabs.length;
    setActive(next);
    buttons.current[next]?.focus();
  };

  return (
    <div class="esh-shelf-bar">
      <div
        class="esh-shelf-tabs"
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        onPointerEnter={wake}
        onPointerDown={wake}
        onFocusCapture={wake}
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.panelId}
            ref={(element) => (buttons.current[index] = element)}
            type="button"
            role="tab"
            id={`${tab.panelId}-tab`}
            aria-selected={index === active}
            aria-controls={tab.panelId}
            tabIndex={index === active ? 0 : -1}
            onClick={() => setActive(index)}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <a class="esv-text-link" href={current.href}>
        {current.linkLabel} <Arrow size={13} direction="right" />
      </a>
    </div>
  );
}
