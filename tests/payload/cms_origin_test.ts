import { assertEquals } from "@std/assert";
import { AMBIENT_PHOTOS } from "../../lib/esmera/collectionAmbient.ts";
import { getPayloadBaseURL } from "../../lib/payload/client.ts";

Deno.test("fotos de abertura das coleções vêm do mesmo CMS dos dados", () => {
  const origin = new URL(getPayloadBaseURL()).origin;
  for (const [slug, photo] of Object.entries(AMBIENT_PHOTOS)) {
    assertEquals(new URL(photo.url).origin, origin, slug);
  }
});

Deno.test("nenhum código do site aponta para o CMS desativado", async () => {
  const root = new URL("../../", import.meta.url);
  const offenders: string[] = [];
  async function scan(dir: string) {
    for await (const entry of Deno.readDir(new URL(dir, root))) {
      const path = `${dir}${entry.name}`;
      if (entry.isDirectory) await scan(`${path}/`);
      else if (/\.(tsx?|css|html|js)$/.test(entry.name)) {
        const source = await Deno.readTextFile(new URL(path, root));
        if (source.includes("esmeracms-green")) offenders.push(path);
      }
    }
  }
  for (
    const dir of [
      "components/",
      "islands/",
      "lib/",
      "loaders/",
      "routes/",
      "sections/",
      "static/",
    ]
  ) await scan(dir);
  assertEquals(offenders, []);
});
