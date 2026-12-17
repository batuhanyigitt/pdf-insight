/**
 * Removes running headers and footers ("Strona 3 z 12", the document title repeated on
 * every page). They add no information, waste tokens and confuse the model about
 * what the document says.
 */

/** How many lines at the top and bottom of each page are checked. */
const EDGE_LINES = 3;
/** Fewer pages than this cannot reveal a repeating pattern. */
const MIN_PAGES = 3;
/** A line counts as a header/footer when it repeats on at least this share of text pages. */
const MIN_SHARE = 0.5;

export function removeRunningHeaders(pages: readonly string[]): string[] {
  const textPages = pages.filter((page) => page.trim().length > 0);
  if (textPages.length < MIN_PAGES) {
    return [...pages];
  }

  const pageCounts = new Map<string, number>();
  for (const page of textPages) {
    const keys = new Set(edgeLines(page.split('\n')).map(normalizeLine));
    for (const key of keys) {
      pageCounts.set(key, (pageCounts.get(key) ?? 0) + 1);
    }
  }

  const threshold = Math.max(MIN_PAGES, Math.ceil(textPages.length * MIN_SHARE));
  const repeated = new Set(
    [...pageCounts]
      .filter(([key, count]) => key.length > 0 && count >= threshold)
      .map(([key]) => key),
  );
  if (repeated.size === 0) {
    return [...pages];
  }

  return pages.map((page) => {
    const lines = page.split('\n');
    const lastIndex = lines.length - 1;
    return lines
      .filter((line, index) => {
        const atEdge = index < EDGE_LINES || index > lastIndex - EDGE_LINES;
        return !(atEdge && repeated.has(normalizeLine(line)));
      })
      .join('\n')
      .trim();
  });
}

function edgeLines(lines: readonly string[]): string[] {
  if (lines.length <= EDGE_LINES * 2) {
    return [...lines];
  }
  return [...lines.slice(0, EDGE_LINES), ...lines.slice(-EDGE_LINES)];
}

/** Page numbers and dates differ between pages, so digits are compared as a pattern. */
function normalizeLine(line: string): string {
  return line.trim().toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ');
}
