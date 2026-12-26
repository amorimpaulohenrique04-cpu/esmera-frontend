/* Seletor da Esméra: o <select> nativo continua na página, escondido, como
 * fonte do valor e dos eventos; o que se vê é um botão e uma lista próprios.
 * Assim nenhuma regra de preço, variação ou personalização muda. */

export interface SelectOption {
  label: string;
  disabled: boolean;
}

interface Box {
  left: number;
  top: number;
  bottom: number;
  width: number;
}

const GAP = 6;
const EDGE = 12;
const MAX_HEIGHT = 320;

export function stepOption(
  options: readonly SelectOption[],
  from: number,
  direction: 1 | -1,
): number {
  let index = from + direction;
  while (options[index]?.disabled) index += direction;
  return options[index] ? index : from;
}

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").trim().toLowerCase();

export function matchByText(
  options: readonly SelectOption[],
  typed: string,
  from: number,
): number {
  const query = plain(typed);
  // Uma letra repetida avança; uma palavra em digitação pode ficar onde está.
  const start = from + (query.length === 1 ? 1 : 0);
  for (let offset = 0; offset < options.length; offset++) {
    const index = (start + offset) % options.length;
    const option = options[index];
    if (!option.disabled && plain(option.label).startsWith(query)) return index;
  }
  return -1;
}

export function listPlacement(
  trigger: Box,
  list: { width: number; height: number },
  view: { width: number; height: number },
) {
  const below = view.height - trigger.bottom - GAP - EDGE;
  const above = trigger.top - GAP - EDGE;
  const wanted = Math.min(list.height, MAX_HEIGHT);
  const up = below < wanted && above > below;
  const maxHeight = Math.min(MAX_HEIGHT, Math.max(up ? above : below, 120));
  return {
    left: Math.max(
      EDGE,
      Math.min(trigger.left, view.width - EDGE - list.width),
    ),
    top: up
      ? trigger.top - GAP - Math.min(wanted, maxHeight)
      : trigger.bottom + GAP,
    maxHeight,
  };
}

const CHEVRON =
  '<svg aria-hidden="true" viewBox="0 0 12 8" width="10" height="7"><path d="m1 1.25 5 5 5-5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const triggers = new WeakMap<HTMLSelectElement, HTMLButtonElement>();
let serial = 0;
let closeOpenList: (() => void) | null = null;

const optionsOf = (select: HTMLSelectElement): SelectOption[] =>
  Array.from(select.options, (option) => ({
    label: option.text,
    disabled: option.disabled,
  }));

function nameOf(select: HTMLSelectElement): string {
  const own = select.getAttribute("aria-label");
  if (own) return own;
  const copy = select.labels?.[0]?.cloneNode(true) as HTMLElement | undefined;
  copy?.querySelectorAll("select, button").forEach((node) => node.remove());
  return copy?.textContent?.trim().replace(/:$/, "") ?? "";
}

function sync(select: HTMLSelectElement) {
  const trigger = triggers.get(select);
  if (!trigger) return;
  const label = select.selectedOptions[0]?.text ?? "";
  const value = trigger.firstElementChild!;
  if (value.textContent !== label) value.textContent = label;
  trigger.setAttribute(
    "aria-label",
    [nameOf(select), label].filter(Boolean).join(": "),
  );
  trigger.classList.toggle("is-placeholder", select.value === "");
  trigger.disabled = select.disabled;
}

function openList(select: HTMLSelectElement, trigger: HTMLButtonElement) {
  closeOpenList?.();
  const options = optionsOf(select);
  if (options.length === 0) return;
  let active = Math.max(0, select.selectedIndex);
  let typed = "";
  let typedTimer: ReturnType<typeof setTimeout> | undefined;

  const list = document.createElement("div");
  list.id = `esm-select-list-${++serial}`;
  list.className = "esm-select-list";
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", nameOf(select));
  list.setAttribute("popover", "manual");
  const rows = options.map((option, index) => {
    const row = document.createElement("div");
    row.id = `${list.id}-${index}`;
    row.className = "esm-select-option";
    row.setAttribute("role", "option");
    row.setAttribute("aria-selected", String(index === select.selectedIndex));
    if (option.disabled) row.setAttribute("aria-disabled", "true");
    row.textContent = option.label;
    list.append(row);
    return row;
  });
  // Dentro de um <dialog> modal, só os filhos dele recebem toque.
  (select.closest("dialog") ?? document.body).append(list);
  list.showPopover?.();

  const place = () => {
    const box = trigger.getBoundingClientRect();
    // Campo largo: a lista tem a largura dele e quebra as frases longas.
    // Gatilho curto ("Ordenar"): a lista alinha pelo lado mais próximo.
    const wide = box.width >= 200;
    list.style.minWidth = `${box.width}px`;
    list.style.maxWidth = wide ? `${box.width}px` : "";
    list.style.maxHeight = "none";
    const onRight = box.left + box.width / 2 >
      document.documentElement.clientWidth / 2;
    const spot = listPlacement(
      {
        left: !wide && onRight ? box.right - list.offsetWidth : box.left,
        top: box.top,
        bottom: box.bottom,
        width: box.width,
      },
      { width: list.offsetWidth, height: list.offsetHeight },
      { width: document.documentElement.clientWidth, height: innerHeight },
    );
    list.style.left = `${spot.left}px`;
    list.style.top = `${spot.top}px`;
    list.style.maxHeight = `${spot.maxHeight}px`;
  };
  const activate = (index: number, scroll = true) => {
    rows[active].classList.remove("is-active");
    active = index;
    rows[active].classList.add("is-active");
    trigger.setAttribute("aria-activedescendant", rows[active].id);
    if (scroll) {
      const row = rows[active];
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      const end = row.offsetTop + row.offsetHeight;
      if (end > list.scrollTop + list.clientHeight) {
        list.scrollTop = end - list.clientHeight;
      }
    }
  };
  const abort = new AbortController();
  const close = () => {
    abort.abort();
    clearTimeout(typedTimer);
    list.remove();
    trigger.setAttribute("aria-expanded", "false");
    trigger.removeAttribute("aria-controls");
    trigger.removeAttribute("aria-activedescendant");
    closeOpenList = null;
  };
  const choose = (index: number) => {
    const option = options[index];
    if (!option || option.disabled) return;
    const changed = select.selectedIndex !== index;
    close();
    if (!changed) return;
    select.selectedIndex = index;
    sync(select);
    select.dispatchEvent(new Event("input", { bubbles: true }));
    select.dispatchEvent(new Event("change", { bubbles: true }));
  };

  const { signal } = abort;
  // Na captura: Esc fecha a lista, e não o painel onde ela está.
  globalThis.addEventListener("keydown", (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === "Tab") return close();
    const typing = event.key.length === 1 && (event.key !== " " || typed);
    const moves: Record<string, () => void> = {
      Escape: close,
      Enter: () => choose(active),
      " ": () => choose(active),
      ArrowDown: () => activate(stepOption(options, active, 1)),
      ArrowUp: () => activate(stepOption(options, active, -1)),
      Home: () => activate(stepOption(options, -1, 1)),
      End: () => activate(stepOption(options, options.length, -1)),
    };
    if (!typing && !moves[event.key]) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (!typing) return moves[event.key]();
    typed += event.key;
    clearTimeout(typedTimer);
    typedTimer = setTimeout(() => typed = "", 600);
    const found = matchByText(options, typed, active);
    if (found >= 0) activate(found);
  }, { capture: true, signal });
  globalThis.addEventListener("pointerdown", (event) => {
    const target = event.target as Node;
    if (!list.contains(target) && !trigger.contains(target)) close();
  }, { capture: true, signal });
  globalThis.addEventListener("scroll", (event) => {
    if (event.target !== list) close();
  }, { capture: true, signal });
  globalThis.addEventListener("resize", close, { signal });
  // Mantém o foco no botão, inclusive nos painéis que prendem o foco.
  list.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") event.preventDefault();
  });
  list.addEventListener("mousedown", (event) => event.preventDefault());
  const indexAt = (event: Event) =>
    rows.indexOf((event.target as Element).closest(".esm-select-option")!);
  list.addEventListener("pointermove", (event) => {
    const index = indexAt(event);
    if (index >= 0 && index !== active && !options[index].disabled) {
      activate(index, false);
    }
  });
  list.addEventListener("click", (event) => {
    event.stopPropagation();
    choose(indexAt(event));
  });

  place();
  trigger.setAttribute("aria-expanded", "true");
  trigger.setAttribute("aria-controls", list.id);
  activate(active);
  closeOpenList = close;
}

function createTrigger(select: HTMLSelectElement): HTMLButtonElement {
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "esm-select";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.innerHTML = `<span class="esm-select-value"></span>${CHEVRON}`;
  trigger.addEventListener("click", (event) => {
    event.preventDefault();
    if (trigger.getAttribute("aria-expanded") === "true") closeOpenList?.();
    else openList(select, trigger);
  });
  trigger.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    openList(select, trigger);
  });
  return trigger;
}

function enhance(select: HTMLSelectElement) {
  if (select.multiple || select.size > 1) return;
  let trigger = triggers.get(select);
  if (!trigger) {
    trigger = createTrigger(select);
    triggers.set(select, trigger);
    // O código da página troca o valor direto no <select>; o botão acompanha.
    const native = Object.getOwnPropertyDescriptor(
      HTMLSelectElement.prototype,
      "value",
    )!;
    Object.defineProperty(select, "value", {
      configurable: true,
      get: () => native.get!.call(select),
      set: (value: string) => {
        native.set!.call(select, value);
        sync(select);
      },
    });
    select.addEventListener("change", () => sync(select));
    select.addEventListener("focus", () => triggers.get(select)?.focus());
    new MutationObserver(() => sync(select)).observe(select, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["disabled"],
    });
  }
  select.classList.add("esm-select-native");
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  // A hidratação do Preact pode remover o botão: ele volta para o lugar.
  if (select.nextSibling !== trigger) select.after(trigger);
  sync(select);
}

export function startCustomSelects(): () => void {
  const scan = () => document.querySelectorAll("select").forEach(enhance);
  scan();
  const observer = new MutationObserver((records) => {
    const relevant = records.some((record) =>
      [...record.addedNodes, ...record.removedNodes].some((node) =>
        node instanceof HTMLElement &&
        !node.classList.contains("esm-select-list")
      )
    );
    if (!relevant) return;
    for (const select of document.querySelectorAll("select")) {
      if (select.nextSibling !== triggers.get(select)) enhance(select);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    closeOpenList?.();
  };
}
