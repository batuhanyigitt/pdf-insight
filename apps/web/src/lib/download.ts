/** Name of the exported file: "umowa 14-2026.pdf" → "umowa 14-2026.insight.json". */
export function resultFileName(sourceName: string): string {
  const base = sourceName
    .replace(/\.pdf$/i, '')
    .replace(/[^\p{L}\p{N} ._-]+/gu, '_')
    .trim();
  return `${base.length > 0 ? base : 'dokument'}.insight.json`;
}

export function toPrettyJson(data: unknown): string {
  return `${JSON.stringify(data, null, 2)}\n`;
}

/** F-05: saves the validated result as a .json file. */
export function downloadJson(data: unknown, fileName: string): void {
  const blob = new Blob([toPrettyJson(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
}
