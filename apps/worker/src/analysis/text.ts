/** Lower case without diacritics, so patterns match "wcześniejsze" and "wczesniejsze" alike. */
export function foldText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/ł/g, 'l')
    .replace(/ı/g, 'i');
}
