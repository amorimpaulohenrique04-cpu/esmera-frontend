import { useEffect } from "preact/hooks";
import { startCustomSelects } from "../lib/esmera/customSelect.ts";

export default function EsmeraSelects() {
  useEffect(() => startCustomSelects(), []);
  return null;
}
