import { assertEquals } from "@std/assert";
import {
  normalizeWishlistIds,
  PROFILE_KEY,
  readProfile,
  readWishlistIds,
  setFavorite,
  subscribeWishlist,
  syncLeadFavorite,
  toggleFavorite,
  WISHLIST_KEY,
  writeProfile,
  writeWishlistIds,
} from "../../lib/esmera/wishlist.ts";
import { loadFavoriteProducts } from "../../lib/esmera/favoritesCatalog.ts";
import {
  addFavoriteToBag,
  favoriteAction,
} from "../../lib/esmera/favoriteActions.ts";
import type { EsmeraObject } from "../../lib/payload/types.ts";

function withStorage(run: (values: Map<string, string>) => void) {
  const descriptor = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage",
  );
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    },
  });
  try {
    run(values);
  } finally {
    if (descriptor) {
      Object.defineProperty(globalThis, "localStorage", descriptor);
    } else Reflect.deleteProperty(globalThis, "localStorage");
  }
}

Deno.test("wishlist validates stored IDs and preserves order when undoing", () =>
  withStorage(() => {
    assertEquals(normalizeWishlistIds(["2", 2, null, {}, "", "1", -1, " 3 "]), [
      "2",
      "1",
      "3",
    ]);
    writeWishlistIds(["2", "1", "3"]);
    setFavorite("1", false, { sync: false });
    assertEquals(readWishlistIds(), ["2", "3"]);
    setFavorite("1", true, { sync: false, position: 1 });
    assertEquals(readWishlistIds(), ["2", "1", "3"]);
  }));

Deno.test("first favorite requests identification, cancel does not save", () =>
  withStorage(() => {
    writeWishlistIds([]);
    let requested = "";
    const listener = (event: Event) =>
      requested = (event as CustomEvent).detail.id;
    globalThis.addEventListener("esmera:favorites-gate", listener);
    try {
      toggleFavorite({ id: "4", title: "Peça" });
      assertEquals(requested, "4");
      assertEquals(readWishlistIds(), []);
    } finally {
      globalThis.removeEventListener("esmera:favorites-gate", listener);
    }
  }));

Deno.test("storage denial retains wishlist and profile for the current session", () =>
  withStorage(() => {
    writeWishlistIds(["7"]);
    const profile = { name: "Cliente", phone: "+5587999999999" };
    writeProfile(profile);
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      get() {
        throw new Error("blocked");
      },
    });
    setFavorite("8", true, { sync: false });
    assertEquals(readWishlistIds(), ["7", "8"]);
    assertEquals(readProfile(), profile);
  }));

Deno.test("all surfaces receive restored lists and cross-tab changes; unsubscribe cleans up", () => {
  let count = 0;
  const unsubscribe = subscribeWishlist(() => count++);
  globalThis.dispatchEvent(
    new CustomEvent("esmera:wishlist-sync", { detail: { id: "*" } }),
  );
  for (const key of [WISHLIST_KEY, PROFILE_KEY, null, "unrelated"]) {
    const event = new Event("storage");
    Object.defineProperty(event, "key", { value: key });
    globalThis.dispatchEvent(event);
  }
  assertEquals(count, 4);
  unsubscribe();
  globalThis.dispatchEvent(new CustomEvent("esmera:wishlist-sync"));
  assertEquals(count, 4);
});

Deno.test("rapid add/remove reaches CMS in order without overlapping requests", async () => {
  const fetcher = globalThis.fetch;
  const calls: string[] = [];
  let release!: () => void;
  const first = new Promise<void>((resolve) => release = resolve);
  globalThis.fetch = async (_input, init) => {
    calls.push(JSON.parse(String(init?.body)).action);
    if (calls.length === 1) await first;
    return new Response(null, { status: 204 });
  };
  try {
    const profile = { name: "Cliente", phone: "+5587999999999" };
    const add = syncLeadFavorite(profile, "10", "add");
    const remove = syncLeadFavorite(profile, "10", "remove");
    await Promise.resolve();
    assertEquals(calls, ["add"]);
    release();
    await Promise.all([add, remove]);
    assertEquals(calls, ["add", "remove"]);
  } finally {
    release();
    globalThis.fetch = fetcher;
  }
});

Deno.test("favorites over 40 items are batched and simultaneous loads are deduplicated", async () => {
  const fetcher = globalThis.fetch;
  const batches: string[][] = [];
  globalThis.fetch = (input) => {
    const ids = new URL(String(input), "https://example.com").searchParams.get(
      "ids",
    )!.split(",");
    batches.push(ids);
    return Promise.resolve(Response.json({ items: ids.map((id) => ({ id })) }));
  };
  try {
    const ids = Array.from({ length: 85 }, (_, i) => String(i + 1));
    const [a, b] = await Promise.all([
      loadFavoriteProducts(ids),
      loadFavoriteProducts(ids),
    ]);
    assertEquals(batches.map((batch) => batch.length), [40, 40, 5]);
    assertEquals(a.map((item) => item.id), ids);
    assertEquals(b, a);
  } finally {
    globalThis.fetch = fetcher;
  }
});

Deno.test("failed favorites loads can be retried", async () => {
  const fetcher = globalThis.fetch;
  let attempt = 0;
  globalThis.fetch = () =>
    Promise.resolve(
      ++attempt === 1
        ? new Response(null, { status: 502 })
        : Response.json({ items: [{ id: "99" }] }),
    );
  try {
    await loadFavoriteProducts(["99"]).catch(() => {});
    assertEquals((await loadFavoriteProducts(["99"]))[0].id, "99");
    assertEquals(attempt, 2);
  } finally {
    globalThis.fetch = fetcher;
  }
});

Deno.test("favorites bag action respects unavailable, inquiry, customization and variant choice", () => {
  const product = {
    availability: "available",
    title: "Vaso",
    slug: "vaso",
    variants: [],
  } as unknown as EsmeraObject;
  const variant = {
    sku: "A",
    mediaKeys: [],
    disabled: false,
    priceMode: "fixed" as const,
    isInquiry: false,
    label: "A",
    priceCents: 100,
    formattedPrice: "R$ 1,00",
  };
  assertEquals(favoriteAction(product), "bag");
  assertEquals(
    favoriteAction({ ...product, availability: "archive" }),
    "archive",
  );
  assertEquals(favoriteAction({ ...product, isInquiry: true }), "inquiry");
  assertEquals(favoriteAction({ ...product, variants: [variant] }), "bag");
  assertEquals(
    favoriteAction({
      ...product,
      variants: [variant, { ...variant, sku: "B" }],
    }),
    "choose",
  );
  assertEquals(
    favoriteAction({ ...product, variants: [{ ...variant, disabled: true }] }),
    "archive",
  );
  assertEquals(
    favoriteAction({
      ...product,
      variants: [{ ...variant, priceMode: "inquiry" }],
    }),
    "inquiry",
  );
});

Deno.test("favorites report success only after the existing bag acknowledges", () => {
  const product = {
    id: "3",
    title: "Vaso",
    slug: "vaso",
    availability: "available",
    variants: [],
  } as unknown as EsmeraObject;
  assertEquals(addFavoriteToBag(product), false);
  let count = 0;
  const listener = (event: Event) => {
    count++;
    (event as CustomEvent).detail.onAdded();
  };
  globalThis.addEventListener("esmera:add-to-enquiry", listener);
  try {
    assertEquals(addFavoriteToBag(product), true);
    assertEquals(
      addFavoriteToBag({ ...product, availability: "archive" }),
      false,
    );
    assertEquals(count, 1);
  } finally {
    globalThis.removeEventListener("esmera:add-to-enquiry", listener);
  }
});
