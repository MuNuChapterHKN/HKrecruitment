import { describe, expect, it } from 'vitest';
import { groupTextRows, rowText } from './rows';
import type { PdfTextItem } from './types';

function item(text: string, x: number, y: number): PdfTextItem {
  return {
    text,
    x,
    y,
    width: text.length * 5,
    height: 9,
  };
}

describe('groupTextRows', () => {
  it('groups items with slightly different vertical positions', () => {
    const rows = groupTextRows([
      item('01TEST1', 20, 450.98),
      item('Example course', 67, 450.74),
      item('30/30', 406, 450.74),
      item('6', 504, 450.74),
    ]);

    expect(rows).toHaveLength(1);
    expect(rowText(rows[0])).toBe('01TEST1 Example course 30/30 6');
  });

  it('sorts rows from top to bottom', () => {
    const rows = groupTextRows([
      item('Third', 20, 100),
      item('First', 20, 300),
      item('Second', 20, 200),
    ]);

    expect(rows.map(rowText)).toEqual(['First', 'Second', 'Third']);
  });

  it('sorts items horizontally within a row', () => {
    const rows = groupTextRows([
      item('6', 500, 300),
      item('28/30', 400, 300),
      item('Example course', 70, 300),
      item('01TEST1', 20, 300),
    ]);

    expect(rowText(rows[0])).toBe('01TEST1 Example course 28/30 6');
  });

  it('keeps nearby but distinct rows separate', () => {
    const rows = groupTextRows([
      item('First', 20, 300),
      item('Second', 20, 295),
    ]);

    expect(rows).toHaveLength(2);
  });

  it('does not progressively merge distant items', () => {
    const rows = groupTextRows([
      item('A', 20, 300),
      item('B', 40, 298.5),
      item('C', 60, 297),
    ]);

    expect(rows).toHaveLength(2);
  });

  it('supports configurable tolerance', () => {
    const items = [item('A', 20, 300), item('B', 40, 297)];

    expect(groupTextRows(items, 2)).toHaveLength(2);
    expect(groupTextRows(items, 4)).toHaveLength(1);
  });

  it('ignores empty text items', () => {
    const rows = groupTextRows([
      item('   ', 20, 300),
      item('Example', 40, 300),
    ]);

    expect(rowText(rows[0])).toBe('Example');
  });

  it('does not mutate the input order', () => {
    const items = [item('B', 40, 300), item('A', 20, 300)];

    groupTextRows(items);

    expect(items.map((entry) => entry.text)).toEqual(['B', 'A']);
  });

  it('handles empty pages', () => {
    expect(groupTextRows([])).toEqual([]);
  });

  it('rejects invalid tolerances', () => {
    for (const tolerance of [-1, NaN, Infinity]) {
      expect(() => groupTextRows([], tolerance)).toThrow(RangeError);
    }
  });
});
