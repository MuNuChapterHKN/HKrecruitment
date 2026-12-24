import { describe, expect, it, vi } from 'vitest';
import {
  analyzeAcademicPages,
  analyzeAcademicPdf,
  getManualReviewReasons,
} from './analyze';
import type { PdfTextItem, PdfTextPage } from './pdf/types';

function item(text: string, x: number, y: number): PdfTextItem {
  return {
    text,
    x,
    y,
    width: text.length * 4.5,
    height: 9,
  };
}

function page(items: PdfTextItem[], number = 1): PdfTextPage {
  return {
    page: number,
    width: 595.275,
    height: 841.889,
    items,
  };
}

function header(includeGrades = true): PdfTextItem[] {
  return [
    item('Codice', 21.71, 700),
    item('Descrizione', 67.07, 700),
    ...(includeGrades ? [item('Voto', 407.14, 700)] : []),
    item('Data', 460.08, 700),
    item('CFU', 496.68, 700),
    item('SSD', 545.36, 700),
  ];
}

function course(
  grade = '30/30',
  credits = '6',
  code = '01ABCDE',
  y = 650
): PdfTextItem[] {
  return [
    item(code, 21.71, y),
    item('Synthetic course', 67.07, y),
    item(grade, 404.14, y),
    item('01/01/2025', 448.08, y),
    item(credits, 501.93, y),
    item('ING-INF/03', 520.61, y),
  ];
}

describe('analyzeAcademicPages', () => {
  it('calculates the GPA of a complete transcript', () => {
    const result = analyzeAcademicPages([
      page([
        ...header(),
        ...course('30/30', '6', '01ABCDE', 650),
        ...course('27/30', '12', '02ABCDE', 630),
      ]),
    ]);

    expect(result).toMatchObject({
      status: 'success',
      format: 'polito',
      complete: true,
      pageCount: 1,
      pagesWithoutText: 0,
    });

    expect(result.exams).toHaveLength(2);
    expect(result.gpa?.weightedAverage).toBe(28);
    expect(result.gpa?.gradedCredits).toBe(18);
    expect(result.issues).toHaveLength(0);
  });

  it('recognizes study plans exported without grades', () => {
    const result = analyzeAcademicPages([
      page([item('Politecnico di Torino', 20, 780), ...header(false)]),
    ]);

    expect(result).toMatchObject({
      status: 'grades_not_included',
      format: 'polito_without_grades',
      complete: false,
      gpa: null,
    });

    expect(result.issues).toHaveLength(0);
  });

  it('recognizes transcripts without numerical grades', () => {
    const result = analyzeAcademicPages([
      page([
        ...header(),
        ...course('-', '6', '01ABCDE', 650),
        ...course('Superato', '4', '02ABCDE', 630),
      ]),
    ]);

    expect(result).toMatchObject({
      status: 'no_graded_activities',
      format: 'polito',
      complete: true,
    });

    expect(result.gpa?.weightedAverage).toBeNull();
    expect(result.gpa?.gradedExams).toBe(0);
    expect(result.exams).toHaveLength(2);
  });

  it('does not expose a partial GPA for incomplete extraction', () => {
    const result = analyzeAcademicPages([
      page([
        ...header(),
        ...course('30/30', '6', '01ABCDE', 650),
        ...course('UNKNOWN', '12', '02ABCDE', 630),
      ]),
    ]);

    expect(result).toMatchObject({
      status: 'incomplete_extraction',
      format: 'polito',
      complete: false,
      gpa: null,
    });

    expect(result.exams).toHaveLength(2);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: 'unknown_grade' })
    );
  });

  it('rejects partially readable transcripts', () => {
    const result = analyzeAcademicPages([
      page([...header(), ...course()], 1),
      page([], 2),
    ]);

    expect(result).toMatchObject({
      status: 'incomplete_extraction',
      complete: false,
      pageCount: 2,
      pagesWithoutText: 1,
      gpa: null,
    });
  });

  it('reports unsupported document layouts', () => {
    const result = analyzeAcademicPages([
      page([item('Unsupported document', 20, 700)]),
    ]);

    expect(result).toMatchObject({
      status: 'unsupported_format',
      format: 'unsupported',
      complete: false,
      gpa: null,
    });
  });

  it('reports documents without extractable text', () => {
    const result = analyzeAcademicPages([page([], 1), page([], 2)]);

    expect(result).toMatchObject({
      status: 'no_text',
      format: 'unknown',
      complete: false,
      pageCount: 2,
      pagesWithoutText: 2,
      gpa: null,
    });
  });

  it('handles an empty page collection', () => {
    const result = analyzeAcademicPages([]);

    expect(result).toMatchObject({
      status: 'no_text',
      pageCount: 0,
      gpa: null,
    });
  });
});

describe('analyzeAcademicPdf', () => {
  type PdfJs = Parameters<typeof analyzeAcademicPdf>[1];

  function failingPdfJs() {
    const destroy = vi.fn().mockResolvedValue(undefined);

    const getDocument = vi.fn(() => ({
      promise: Promise.reject(new Error('Synthetic PDF processing failure')),
      destroy,
    }));

    const pdfjs = {
      getDocument,
      VerbosityLevel: { ERRORS: 0 },
    } as unknown as PdfJs;

    return { pdfjs, getDocument, destroy };
  }

  it('returns a sanitized processing error', async () => {
    const { pdfjs, destroy } = failingPdfJs();

    const result = await analyzeAcademicPdf(new Uint8Array([0]), pdfjs);

    expect(result).toMatchObject({
      status: 'processing_error',
      complete: false,
      gpa: null,
      exams: [],
      issues: [],
    });

    expect(JSON.stringify(result)).not.toContain(
      'Synthetic PDF processing failure'
    );

    expect(destroy).toHaveBeenCalledOnce();
  });

  it('does not process a document after cancellation', async () => {
    const { pdfjs, getDocument } = failingPdfJs();

    const controller = new AbortController();
    controller.abort();

    await expect(
      analyzeAcademicPdf(new Uint8Array([0]), pdfjs, controller.signal)
    ).rejects.toMatchObject({
      name: 'AbortError',
    });

    expect(getDocument).not.toHaveBeenCalled();
  });
});

describe('Academic metadata integration', () => {
  function introduction(
    degree = 'Laurea in',
    includeStudentId = true
  ): PdfTextItem[] {
    return [
      ...(includeStudentId ? [item('Matricola 000123', 20, 820)] : []),
      item('Il sottoscritto EXAMPLE MARIO nato a Example City', 20, 805),
      item('DICHIARA', 250, 790),
      item('Di essere iscritto al Politecnico di Torino', 20, 775),
      item(degree, 250, 760),
      item('EXAMPLE ENGINEERING', 200, 745),
      item('Il piano di studi comprende i seguenti insegnamenti:', 20, 730),
    ];
  }

  it('returns metadata together with a calculated GPA', () => {
    const result = analyzeAcademicPages([
      page([...introduction(), ...header(), ...course()]),
    ]);

    expect(result.status).toBe('success');
    expect(result.gpa?.weightedAverage).toBe(30);
    expect(result.warnings).toEqual([]);

    expect(result.metadata).toEqual({
      fullName: 'EXAMPLE MARIO',
      studentId: '000123',
      degreeType: 'bsc',
      degreeProgram: 'EXAMPLE ENGINEERING',
    });
  });

  it('preserves the GPA when metadata is missing', () => {
    const result = analyzeAcademicPages([page([...header(), ...course()])]);

    expect(result.status).toBe('success');
    expect(result.gpa?.weightedAverage).toBe(30);
    expect(result.metadata).toBeNull();
    expect(result.warnings).toContain('metadata_missing');
  });

  it('preserves the GPA when metadata is incomplete', () => {
    const result = analyzeAcademicPages([
      page([...introduction('Laurea in', false), ...header(), ...course()]),
    ]);

    expect(result.status).toBe('success');
    expect(result.gpa?.weightedAverage).toBe(30);
    expect(result.metadata?.studentId).toBeNull();
    expect(result.warnings).toContain('metadata_incomplete');
  });

  it('does not require examination grades for PhD programmes', () => {
    const result = analyzeAcademicPages([
      page(introduction('Dottorato di ricerca in')),
    ]);

    expect(result).toMatchObject({
      status: 'gpa_not_applicable',
      format: 'polito_phd',
      complete: true,
      gpa: null,
      exams: [],
      issues: [],
      warnings: [],
    });

    expect(result.metadata?.degreeType).toBe('phd');
  });

  it('preserves metadata for study plans exported without grades', () => {
    const result = analyzeAcademicPages([
      page([...introduction(), ...header(false)]),
    ]);

    expect(result.status).toBe('grades_not_included');
    expect(result.gpa).toBeNull();
    expect(result.metadata?.degreeType).toBe('bsc');
    expect(result.warnings).toEqual([]);
  });
});

describe('PoliTO declarations without study plans', () => {
  function declaration(): PdfTextItem[] {
    return [
      item('Matricola 000123', 20, 820),
      item('Il sottoscritto EXAMPLE MARIO nato a Example City', 20, 805),
      item('DICHIARA', 250, 790),
      item('Di essere iscritto al Politecnico di Torino', 20, 775),
      item('Laurea in', 250, 760),
      item('EXAMPLE ENGINEERING', 200, 745),
      item('Classe delle lauree in Example Engineering', 100, 730),
    ];
  }

  it('recognizes declarations without study plans', () => {
    const result = analyzeAcademicPages([page(declaration())]);

    expect(result).toMatchObject({
      status: 'study_plan_not_included',
      format: 'polito_without_study_plan',
      complete: false,
      gpa: null,
      exams: [],
      issues: [],
      warnings: [],
    });

    expect(result.metadata?.degreeType).toBe('bsc');
  });

  it('does not confuse unsupported study plans with absent ones', () => {
    const result = analyzeAcademicPages([
      page([
        ...declaration(),
        item('Il piano di studi comprende i seguenti insegnamenti:', 20, 710),
        item('Codice Attivita Crediti', 20, 680),
      ]),
    ]);

    expect(result.status).toBe('unsupported_format');
    expect(result.gpa).toBeNull();
  });

  it('does not assume study plans are absent from unreadable pages', () => {
    const result = analyzeAcademicPages([page(declaration(), 1), page([], 2)]);

    expect(result.status).toBe('unsupported_format');
    expect(result.pagesWithoutText).toBe(1);
    expect(result.gpa).toBeNull();
  });
});

describe('getManualReviewReasons', () => {
  function completeResult() {
    return {
      ...analyzeAcademicPages([page([...header(), ...course()])]),
      warnings: [],
    };
  }

  it('does not require review for a complete analysis', () => {
    expect(getManualReviewReasons(completeResult())).toEqual([]);
  });

  it('does not require review for a complete PhD analysis', () => {
    const result = {
      ...completeResult(),
      status: 'gpa_not_applicable' as const,
      format: 'polito_phd' as const,
      exams: [],
      gpa: null,
    };

    expect(getManualReviewReasons(result)).toEqual([]);
  });

  it('requires review when metadata is missing', () => {
    const result = analyzeAcademicPages([page([...header(), ...course()])]);

    expect(getManualReviewReasons(result)).toEqual(['metadata_missing']);
  });

  it('requires review when metadata is incomplete', () => {
    const result = {
      ...completeResult(),
      warnings: ['metadata_incomplete' as const],
    };

    expect(getManualReviewReasons(result)).toEqual(['metadata_incomplete']);
  });

  it('requires review for unreadable documents', () => {
    const result = analyzeAcademicPages([]);

    expect(getManualReviewReasons(result)).toEqual(['no_text']);
  });

  it('requires review when there are no graded activities', () => {
    const result = {
      ...analyzeAcademicPages([page([...header(), ...course('-')])]),
      warnings: [],
    };

    expect(getManualReviewReasons(result)).toEqual(['no_graded_activities']);
  });

  it('deduplicates structural extraction issues', () => {
    const result = analyzeAcademicPages([
      page([
        ...header(),
        ...course('UNKNOWN', '6', '01ABCDE', 650),
        ...course('UNKNOWN', '6', '02ABCDE', 630),
      ]),
    ]);

    expect(getManualReviewReasons(result)).toEqual([
      'metadata_missing',
      'incomplete_extraction',
      'unknown_grade',
    ]);
  });

  it('reports incomplete analysis without explicit diagnostics', () => {
    const result = {
      ...completeResult(),
      complete: false,
    };

    expect(getManualReviewReasons(result)).toEqual(['incomplete_analysis']);
  });
});

describe('Partially readable grade-free study plans', () => {
  it.each([[], [item('   ', 20, 700)]])(
    'does not classify a partially readable document as grade-free',
    (...args) => {
      const unreadableItems = args.filter(
        (value): value is PdfTextItem => value !== undefined
      );

      const result = analyzeAcademicPages([
        page([item('Politecnico di Torino', 20, 780), ...header(false)], 1),
        page(unreadableItems, 2),
      ]);

      expect(result).toMatchObject({
        status: 'incomplete_extraction',
        format: 'polito_without_grades',
        complete: false,
        pageCount: 2,
        pagesWithoutText: 1,
        gpa: null,
      });

      expect(getManualReviewReasons(result)).toContain('incomplete_extraction');
    }
  );
});
