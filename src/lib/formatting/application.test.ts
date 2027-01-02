import { describe, expect, it } from 'vitest';
import { normalizeWhitespace, suggestNameFormatting } from './application';

describe('normalizeWhitespace', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    ['Mario', 'Mario'],
    ['  Mario  Rossi  ', 'Mario Rossi'],
    ['Mario\tRossi', 'Mario Rossi'],
    ['Mario\nRossi', 'Mario Rossi'],
    ['Mario\u00a0Rossi', 'Mario Rossi'],
    ['  Mario   De   Luca  ', 'Mario De Luca'],
  ])('normalizes %j to %j', (input, expected) => {
    expect(normalizeWhitespace(input)).toBe(expected);
  });
});

describe('suggestNameFormatting', () => {
  it.each([
    ['', ''],
    ['   ', ''],
    ['mario', 'Mario'],
    ['MARIO', 'Mario'],
    ['Mario', 'Mario'],
    ['  MARIO  ROSSI  ', 'Mario Rossi'],
    ['mario rossi', 'Mario Rossi'],
    ["D'ANGELO", "D'Angelo"],
    ['d’angelo', 'D’Angelo'],
    ['anna-maria', 'Anna-Maria'],
    ['élodie', 'Élodie'],
    ['NICCOLÒ', 'Niccolò'],
    ['McDonald', 'McDonald'],
    ['de Luca', 'de Luca'],
    ['van der Meer', 'van der Meer'],
    ['  Maria   Teresa  ', 'Maria Teresa'],
  ])('suggests %j as %j', (input, expected) => {
    expect(suggestNameFormatting(input)).toBe(expected);
  });
});
