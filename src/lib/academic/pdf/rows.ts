import type { PdfTextItem, PdfTextRow } from './types';

export function groupTextRows(
  items: readonly PdfTextItem[],
  tolerance = 2
): PdfTextRow[] {
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new RangeError('Invalid row tolerance');
  }

  const sorted = items
    .filter((item) => item.text.trim())
    .sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: PdfTextRow[] = [];

  for (const item of sorted) {
    const row = rows[rows.length - 1];

    if (row && Math.abs(row.y - item.y) <= tolerance) {
      row.items.push(item);
    } else {
      rows.push({
        y: item.y,
        items: [item],
      });
    }
  }

  for (const row of rows) {
    row.items.sort((a, b) => a.x - b.x);
  }

  return rows;
}

export function rowText(row: PdfTextRow): string {
  return row.items
    .map((item) => item.text)
    .join(' ')
    .trim();
}
