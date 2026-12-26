import { assertEquals } from "@std/assert";
import {
  AMBIENT_PHOTOS,
  ambientPhotoFor,
  ambientTileFor,
} from "../../lib/esmera/collectionAmbient.ts";

const tree = [
  { id: "1", slug: "pecas", title: "PEÇAS", parentId: null, order: 1 },
  { id: "2", slug: "lavabo", title: "LAVABO", parentId: "1", order: 1 },
  {
    id: "3",
    slug: "objetos-de-design",
    title: "OBJETOS DE DESIGN",
    parentId: "1",
    order: 2,
  },
  { id: "4", slug: "bandejas", title: "BANDEJAS", parentId: "1", order: 3 },
  { id: "5", slug: "escultura", title: "ESCULTURAS", parentId: null, order: 2 },
  { id: "6", slug: "difusores", title: "DIFUSORES", parentId: "2", order: 1 },
];

Deno.test("opening uses the collection photo, then the parent's", () => {
  assertEquals(ambientPhotoFor(tree, "pecas"), AMBIENT_PHOTOS.pecas);
  // Sem foto própria: herda a de Peças.
  assertEquals(
    ambientPhotoFor(tree, "objetos-de-design"),
    AMBIENT_PHOTOS.pecas,
  );
  assertEquals(ambientPhotoFor(tree, "difusores"), AMBIENT_PHOTOS.lavabo);
  assertEquals(ambientPhotoFor(tree, "inexistente"), null);
});

Deno.test("grid tile links to a neighbour with a different photo", () => {
  const pecasTile = ambientTileFor(tree, "pecas", AMBIENT_PHOTOS.pecas);
  assertEquals(pecasTile?.href, "/colecao/lavabo");
  assertEquals(pecasTile?.label, "Lavabo");

  // Irmã com foto própria; nunca a mesma foto da abertura.
  const lavaboTile = ambientTileFor(tree, "lavabo", AMBIENT_PHOTOS.lavabo);
  assertEquals(lavaboTile?.href, "/colecao/bandejas");

  // Sem vizinhas com foto: sem tile.
  assertEquals(
    ambientTileFor(tree, "escultura", AMBIENT_PHOTOS.escultura),
    null,
  );
});
