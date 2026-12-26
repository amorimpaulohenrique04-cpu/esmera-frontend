/**
 * Favoritos da Esméra: lista local (ids), perfil do cliente (nome + WhatsApp)
 * e sincronização best-effort com o CMS via /api/esmera-lead.
 *
 * Eventos na janela:
 * - "esmera:wishlist-sync"  { id, favorited, notify?, title? } — a lista mudou.
 * - "esmera:favorites-gate" FavoriteRequest | null — pedir nome + WhatsApp.
 * - "esmera:favorites-open" — abrir a gaveta "Meus Favoritos".
 */

export type WishlistProfile = {
  name: string;
  phone: string;
};

/** O que a peça clicada informa ao cadastro (miniatura de contexto). */
export type FavoriteRequest = {
  id: string;
  title: string;
  image?: string;
  price?: string | null;
};

export type WishlistSyncDetail = {
  id: string;
  favorited: boolean;
  /** Mostra o aviso "Salvo nos seus favoritos" / "Removido". */
  notify?: boolean;
  title?: string;
};

export const WISHLIST_KEY = "esmera:wishlist";
export const PROFILE_KEY = "esmera:wishlist-profile";
const E164_PATTERN = /^\+[1-9]\d{7,14}$/;
const E164_BR_PATTERN = /^55\d{10,11}$/;
let sessionIds: string[] = [];
let sessionProfile: WishlistProfile | null = null;

export function normalizeWishlistIds(value: unknown): string[] {
  return Array.isArray(value)
    ? [
      ...new Set(
        value.filter((id) => typeof id === "string" || typeof id === "number")
          .map(String).map((id) => id.trim()).filter((id) =>
            /^[1-9]\d*$/.test(id)
          ),
      ),
    ]
    : [];
}

/** Todas as superfícies acompanham alterações nesta aba e em outras abas. */
export function subscribeWishlist(listener: () => void): () => void {
  const storage = (event: StorageEvent) => {
    if (
      event.key === null || event.key === WISHLIST_KEY ||
      event.key === PROFILE_KEY
    ) listener();
  };
  globalThis.addEventListener("esmera:wishlist-sync", listener);
  globalThis.addEventListener("storage", storage);
  return () => {
    globalThis.removeEventListener("esmera:wishlist-sync", listener);
    globalThis.removeEventListener("storage", storage);
  };
}

export function readWishlistIds(): string[] {
  try {
    if (!globalThis.localStorage) return [...sessionIds];
    const raw = globalThis.localStorage.getItem(WISHLIST_KEY);
    if (!raw) return sessionIds = [];
    const parsed = JSON.parse(raw);
    sessionIds = normalizeWishlistIds(parsed);
    return [...sessionIds];
  } catch {
    return [...sessionIds];
  }
}

export function writeWishlistIds(ids: string[]): void {
  sessionIds = normalizeWishlistIds(ids);
  try {
    globalThis.localStorage?.setItem(
      WISHLIST_KEY,
      JSON.stringify(sessionIds),
    );
  } catch {
    // Armazenamento indisponível: a lista vale só nesta sessão.
  }
}

export function isFavorite(id: string): boolean {
  return readWishlistIds().includes(id);
}

export function readProfile(): WishlistProfile | null {
  try {
    if (!globalThis.localStorage) return sessionProfile;
    const raw = globalThis.localStorage.getItem(PROFILE_KEY);
    if (!raw) return sessionProfile = null;
    const parsed = JSON.parse(raw) as Partial<WishlistProfile>;
    if (
      typeof parsed.name === "string" &&
      typeof parsed.phone === "string" &&
      parsed.name.trim().length >= 2 &&
      E164_PATTERN.test(parsed.phone)
    ) {
      return sessionProfile = { name: parsed.name.trim(), phone: parsed.phone };
    }
  } catch {
    return sessionProfile;
  }
  return null;
}

export function writeProfile(profile: WishlistProfile): void {
  sessionProfile = profile;
  try {
    globalThis.localStorage?.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // O favorito ainda funciona nesta sessão mesmo sem persistência local.
  }
}

/** "(87) 99999-9999" → "+5587999999999"; null se não for um celular/fixo BR. */
export function normalizePhone(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  const withCountryCode = digits.length === 10 || digits.length === 11
    ? `55${digits}`
    : digits;
  return E164_BR_PATTERN.test(withCountryCode) ? `+${withCountryCode}` : null;
}

/** Máscara de digitação: (DD) 99999-9999. */
export function formatPhoneMask(raw: string): string {
  const digits = raw.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "")
    .slice(0, 11);
  if (digits.length <= 2) return digits.length ? `(${digits}` : "";
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

const syncQueues = new Map<string, Promise<void>>();

/** Serializa cliques rápidos na mesma peça para o CMS preservar a última ação. */
export function syncLeadFavorite(
  profile: WishlistProfile,
  productId: string,
  action: "add" | "remove",
): Promise<void> {
  const key = `${profile.phone}:${productId}`;
  const pending = (syncQueues.get(key) ?? Promise.resolve()).then(() =>
    sendLeadFavorite(profile, productId, action)
  );
  syncQueues.set(key, pending);
  void pending.finally(() => {
    if (syncQueues.get(key) === pending) syncQueues.delete(key);
  });
  return pending;
}

async function sendLeadFavorite(
  profile: WishlistProfile,
  productId: string,
  action: "add" | "remove",
): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = globalThis.setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch("/api/esmera-lead", {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: profile.name,
          phone: profile.phone,
          productId,
          action,
        }),
      });
      await response.body?.cancel();
      if (
        response.ok ||
        (response.status >= 400 && response.status < 500 &&
          response.status !== 429)
      ) return;
    } catch {
      // Tenta mais uma vez sem expor a latência ao cliente.
    } finally {
      globalThis.clearTimeout(timeout);
    }
    if (attempt === 0) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, 500));
    }
  }
}

/** Grava o estado, avisa as ilhas e sincroniza com o CMS quando há perfil. */
export function setFavorite(
  id: string,
  favorited: boolean,
  options: {
    notify?: boolean;
    title?: string;
    sync?: boolean;
    /** Posição na lista ao restaurar (Desfazer); padrão: no fim. */
    position?: number;
  } = {},
): void {
  const ids = readWishlistIds().filter((value) => value !== id);
  if (favorited) {
    const at = options.position ?? ids.length;
    ids.splice(Math.max(0, Math.min(at, ids.length)), 0, id);
  }
  writeWishlistIds(ids);
  const detail: WishlistSyncDetail = {
    id,
    favorited,
    notify: options.notify,
    title: options.title,
  };
  globalThis.dispatchEvent(
    new CustomEvent("esmera:wishlist-sync", { detail }),
  );
  if (options.sync === false) return;
  const profile = readProfile();
  if (profile) void syncLeadFavorite(profile, id, favorited ? "add" : "remove");
}

/**
 * Clique no coração: remove se já salvo; salva se o cliente já se
 * identificou; senão abre o cadastro (nome + WhatsApp) uma única vez.
 */
export function toggleFavorite(request: FavoriteRequest): void {
  if (isFavorite(request.id)) {
    setFavorite(request.id, false, { notify: true, title: request.title });
    return;
  }
  if (!readProfile()) {
    globalThis.dispatchEvent(
      new CustomEvent("esmera:favorites-gate", { detail: request }),
    );
    return;
  }
  setFavorite(request.id, true, { notify: true, title: request.title });
}

export function openFavorites(): void {
  globalThis.dispatchEvent(new CustomEvent("esmera:favorites-open"));
}
