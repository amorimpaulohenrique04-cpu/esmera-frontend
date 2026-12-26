import { assert, assertEquals } from "@std/assert";

const css = await Deno.readTextFile("static/css/components/esm-favorites.css");
const island = await Deno.readTextFile("islands/FavoritesCenter.tsx");

Deno.test("a saída dos favoritos tem animação própria", () => {
  // Inverter a direção de uma animação já terminada não a reinicia: o modal
  // sumia no primeiro quadro. Nome novo reinicia.
  assertEquals(css.match(/reverse/g), null);
  for (const name of ["fade", "rise", "slide", "sheet"]) {
    assert(css.includes(`@keyframes esm-fav-${name}-out`), name);
  }
});

Deno.test("o dialog fecha antes de perder a vista, sem piscar o fundo", () => {
  const exit = island.slice(
    island.indexOf("exitTimer.current = globalThis.setTimeout"),
    island.indexOf("}, EXIT_MS)"),
  );
  const closed = exit.indexOf("dialogRef.current?.close()");
  assert(closed > -1 && closed < exit.indexOf("setView(null)"));
});
