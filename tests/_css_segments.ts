// The redesign (Fase 0) fused contiguous stylesheets into static/css/*.css.
// Each fused file keeps a "── origem: <file> ──" comment before the rules that
// came from each source, so contract tests can keep asserting on exactly the
// layer they always guarded.
export function cssSegment(css: string, source: string): string {
  const marker = `── origem: ${source} ──`;
  const start = css.indexOf(marker);
  if (start < 0) throw new Error(`segment ${source} not found`);
  const next = css.indexOf("── origem: ", start + marker.length);
  return css.slice(start + marker.length, next < 0 ? undefined : next);
}

export async function readCssSegment(
  path: string,
  source: string,
): Promise<string> {
  return cssSegment(await Deno.readTextFile(path), source);
}
