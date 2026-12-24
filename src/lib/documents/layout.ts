export type DocumentLayoutMode = 'wide' | 'intermediate' | 'narrow';

export function getDocumentLayoutMode(width: number): DocumentLayoutMode {
  if (width >= 1200) return 'wide';
  if (width >= 700) return 'intermediate';
  return 'narrow';
}
