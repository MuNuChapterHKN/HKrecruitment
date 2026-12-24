import { describe, expect, it } from 'vitest';
import { extractPolitoMetadata } from './polito-metadata';
import type { PdfTextPage } from '../pdf/types';

function document(lines: string[]): PdfTextPage[] {
  return [
    {
      page: 1,
      width: 595.275,
      height: 841.889,
      items: lines.map((text, index) => ({
        text,
        x: 20,
        y: 800 - index * 15,
        width: text.length * 4.5,
        height: 9,
      })),
    },
  ];
}

const introduction = [
  'DICHIARAZIONE SOSTITUTIVA DI CERTIFICAZIONI',
  'Matricola 000123',
  'Il sottoscritto EXAMPLE MARIO nato a Example City',
  'DICHIARA',
];

describe('extractPolitoMetadata', () => {
  it.each([
    ['Di essere iscritto', 'bsc', 'Laurea in'],
    ['Di esser stato iscritto', 'bsc', 'Laurea in'],
    ['Di essere stato iscritto', 'bsc', 'Laurea in'],
    ['Di essere iscritta', 'msc', 'Laurea Magistrale in'],
    ['Di esser stata iscritta', 'msc', 'Laurea Magistrale in'],
    ['Di essere stata iscritta', 'msc', 'Laurea Magistrale in'],
    ['Di essere iscritto', 'phd', 'Dottorato di ricerca in'],
    ['Di aver conseguito presso', 'bsc', 'Laurea in'],
    ['Di avere conseguito presso', 'msc', 'Laurea Magistrale in'],
  ])(
    'recognizes career statement: %s (%s)',
    (statement, degreeType, degreeLabel) => {
      const result = extractPolitoMetadata(
        document([
          ...introduction,
          `${statement} al Politecnico di Torino`,
          degreeLabel,
          'EXAMPLE ENGINEERING',
          'Il piano di studi comprende i seguenti insegnamenti:',
        ])
      );

      expect(result).toEqual({
        fullName: 'EXAMPLE MARIO',
        studentId: '000123',
        degreeType,
        degreeProgram: 'EXAMPLE ENGINEERING',
      });
    }
  );

  it('recognizes feminine declarations', () => {
    const result = extractPolitoMetadata(
      document([
        'Matricola 000123',
        'La sottoscritta EXAMPLE MARIA nata a Example City',
        'DICHIARA',
        'Di essere iscritta al Politecnico di Torino',
        'Laurea in',
        'EXAMPLE ENGINEERING',
      ])
    );

    expect(result?.fullName).toBe('EXAMPLE MARIA');
  });

  it('preserves multilingual and multiline program names', () => {
    const result = extractPolitoMetadata(
      document([
        ...introduction,
        'Di essere iscritto al Politecnico di Torino',
        'Laurea Magistrale in',
        'EXAMPLE ENGINEERING',
        '(INGEGNERIA DI ESEMPIO)',
        'Classe delle lauree magistrali',
      ])
    );

    expect(result?.degreeProgram).toBe(
      'EXAMPLE ENGINEERING (INGEGNERIA DI ESEMPIO)'
    );
  });

  it('does not require an examination table', () => {
    const result = extractPolitoMetadata(
      document([
        ...introduction,
        'Di essere iscritto al Politecnico di Torino',
        'Laurea in',
        'EXAMPLE ENGINEERING',
      ])
    );

    expect(Object.values(result ?? {}).filter(Boolean)).toHaveLength(4);
  });

  it('does not guess missing student identifiers', () => {
    const result = extractPolitoMetadata(
      document([
        ...introduction.filter((line) => !line.startsWith('Matricola')),
        'Di essere iscritto al Politecnico di Torino',
        'Laurea in',
        'EXAMPLE ENGINEERING',
      ])
    );

    expect(result?.studentId).toBeNull();
  });

  it('rejects conflicting student identifiers', () => {
    const result = extractPolitoMetadata(
      document([
        'Matricola 000456',
        ...introduction,
        'Di essere iscritto al Politecnico di Torino',
        'Laurea in',
        'EXAMPLE ENGINEERING',
      ])
    );

    expect(result?.studentId).toBeNull();
  });

  it('rejects documents from unsupported institutions', () => {
    expect(
      extractPolitoMetadata(
        document([
          ...introduction,
          'Di essere iscritto alla Example University',
          'Laurea in',
          'EXAMPLE ENGINEERING',
        ])
      )
    ).toBeNull();
  });

  it('handles empty documents', () => {
    expect(extractPolitoMetadata([])).toBeNull();
  });
});
