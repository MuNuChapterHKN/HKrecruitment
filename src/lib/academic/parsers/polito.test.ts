import { describe, expect, it } from 'vitest';
import {
  parsePolitoTranscript,
  isPolitoStudyPlanWithoutGrades,
} from './polito';
import { calculateGpa } from '../gpa';
import type { PdfTextItem, PdfTextPage } from '../pdf/types';

function item(text: string, x: number, y: number): PdfTextItem {
  return {
    text,
    x,
    y,
    width: text.length * 4.5,
    height: 9,
  };
}

function header(y = 700): PdfTextItem[] {
  return [
    item('Codice', 21.71, y),
    item('Descrizione', 67.07, y),
    item('Voto', 407.14, y),
    item('Data', 460.08, y),
    item('CFU', 496.68, y),
    item('SSD', 545.36, y),
  ];
}

function course(
  y: number,
  code = '01ABCDE',
  grade = '30/30',
  credits = '6'
): PdfTextItem[] {
  return [
    item(code, 21.71, y + 0.24),
    item('Synthetic course', 67.07, y),
    item(grade, 404.14, y),
    item('01/01/2025', 448.08, y),
    item(credits, 501.93, y),
    item('ING-INF/03', 520.61, y + 0.24),
  ];
}

function page(items: PdfTextItem[], number = 1): PdfTextPage {
  return {
    page: number,
    width: 595.275,
    height: 841.889,
    items,
  };
}

describe('parsePolitoTranscript', () => {
  it('recognizes the standard Italian transcript layout', () => {
    const result = parsePolitoTranscript([page([...header(), ...course(650)])]);

    expect(result.format).toBe('polito');
    expect(result.complete).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.exams).toHaveLength(1);
    expect(result.exams[0]).toMatchObject({
      code: '01ABCDE',
      name: 'Synthetic course',
      grade: 30,
      credits: 6,
      status: 'graded',
      honors: false,
      page: 1,
    });
  });

  it('separates credits from the adjacent SSD column', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '28/30', '12')]),
    ]);

    expect(result.exams[0].credits).toBe(12);
    expect(result.complete).toBe(true);
  });

  it('recognizes honors grades', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '30L/30')]),
    ]);

    expect(result.exams[0]).toMatchObject({
      grade: 30,
      honors: true,
      status: 'graded',
      rawGrade: '30L/30',
    });
  });

  it('recognizes passed activities', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', 'superato', '30')]),
    ]);

    expect(result.exams[0]).toMatchObject({
      grade: null,
      honors: false,
      status: 'passed',
      credits: 30,
    });
  });

  it('recognizes pending examinations', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '-')]),
    ]);

    expect(result.exams[0].status).toBe('pending');
    expect(result.complete).toBe(true);
  });

  it('supports decimal credits', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '28/30', '4,5')]),
    ]);

    expect(result.exams[0].credits).toBe(4.5);
    expect(result.complete).toBe(true);
  });

  it('reports unknown grades', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '???')]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].status).toBe('unknown');
    expect(result.issues).toContainEqual({
      code: 'unknown_grade',
      page: 1,
    });
  });

  it('reports missing credits', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE', '30/30', '')]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual({
      code: 'missing_credits',
      page: 1,
    });
  });

  it('reports duplicate course codes', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650), ...course(630)]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual({
      code: 'duplicate_course_code',
      page: 1,
    });
  });

  it('ignores year headings', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        item('ANNO: 1', 64.64, 680),
        ...course(650),
        item('ANNO: 2', 64.64, 630),
        ...course(610, '02ABCDE'),
      ]),
    ]);

    expect(result.exams).toHaveLength(2);
    expect(result.complete).toBe(true);
  });

  it('stops at recognized table endings', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('Distribuzione voti:', 20, 630),
        item('Unrelated document text', 20, 610),
      ]),
    ]);

    expect(result.exams).toHaveLength(1);
    expect(result.complete).toBe(true);
  });

  it('supports multiple pages with repeated headers', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650)], 1),
      page([...header(), ...course(650, '02ABCDE')], 2),
    ]);

    expect(result.headersFound).toBe(2);
    expect(result.exams).toHaveLength(2);
    expect(result.exams[1].page).toBe(2);
    expect(result.complete).toBe(true);
  });

  it('reports pages without extractable text', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650)]),
      page([], 2),
    ]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual({
      code: 'page_without_text',
      page: 2,
    });
  });

  it('rejects unsupported layouts', () => {
    const result = parsePolitoTranscript([
      page([item('Unrelated document', 20, 700)]),
    ]);

    expect(result.format).toBe('unsupported');
    expect(result.complete).toBe(false);
    expect(result.exams).toEqual([]);
  });

  it('reports tables without examinations', () => {
    const result = parsePolitoTranscript([page(header())]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual({
      code: 'no_exam_rows',
      page: 0,
    });
  });

  it('reports unexpected rows inside a table', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650), item('Unrecognized row', 20, 630)]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual({
      code: 'unexpected_table_row',
      page: 1,
      y: 630,
    });
  });

  it('integrates correctly with the GPA calculator', () => {
    const parsed = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE', '24/30', '6'),
        ...course(630, '02ABCDE', '30L/30', '12'),
        ...course(610, '03ABCDE', 'superato', '30'),
      ]),
    ]);

    const gpa = calculateGpa(parsed.exams);

    expect(parsed.complete).toBe(true);
    expect(gpa.complete).toBe(true);
    expect(gpa.weightedAverage).toBe(28);
    expect(gpa.gradedCredits).toBe(18);
    expect(gpa.passedCredits).toBe(30);
    expect(gpa.honorsExams).toBe(1);
  });
});

describe('PoliTO credit breakdown', () => {
  it('sums credits assigned to multiple SSDs', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE', '30L/30', '7'),
        item('3', 501.93, 633),
        item('MAT/08', 520.61, 633),
        ...course(616, '02ABCDE', '24/30', '6'),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams).toHaveLength(2);
    expect(result.exams[0].credits).toBe(10);

    expect(result.exams[0].creditBreakdown).toEqual([
      { credits: 7, ssd: 'ING-INF/03' },
      { credits: 3, ssd: 'MAT/08' },
    ]);

    const gpa = calculateGpa(result.exams);

    expect(gpa.gradedCredits).toBe(16);
    expect(gpa.weightedAverage).toBe(27.75);
  });

  it('supports repeated dashes for pending activities', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE', '-', '4'),
        item('-', 416, 633),
        item('4', 501.93, 633),
        item('MAT/08', 520.61, 633),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams).toHaveLength(1);
    expect(result.exams[0].credits).toBe(8);
    expect(result.exams[0].status).toBe('pending');

    const gpa = calculateGpa(result.exams);

    expect(gpa.gradedCredits).toBe(0);
    expect(gpa.weightedAverage).toBeNull();
  });

  it('rejects orphan credit continuation rows', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        item('3', 501.93, 650),
        item('MAT/08', 520.61, 650),
        ...course(633),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].credits).toBe(6);
    expect(result.issues).toContainEqual({
      code: 'unexpected_table_row',
      page: 1,
      y: 650,
    });
  });

  it('does not associate credits across year headings', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('ANNO: 2', 64.64, 633),
        item('3', 501.93, 616),
        item('MAT/08', 520.61, 616),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].credits).toBe(6);
  });
});

describe('PoliTO transcript regression tests', () => {
  it('splits combined course codes and descriptions', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        item('01ABCDE Synthetic course', 21.71, 650),
        item('28/30', 404.14, 650),
        item('01/01/2025', 448.08, 650),
        item('8', 501.93, 650),
        item('MAT/05', 520.61, 650),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams).toHaveLength(1);
    expect(result.exams[0]).toMatchObject({
      code: '01ABCDE',
      name: 'Synthetic course',
      grade: 28,
      credits: 8,
    });
  });

  it('reconstructs wrapped descriptions before credit continuations', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE', '28/30', '3'),
        item('additional description', 67.07, 635),
        item('2', 501.93, 618),
        item('MAT/05', 520.61, 618),
        item('5', 501.93, 601),
        item('MAT/08', 520.61, 601),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams).toHaveLength(1);
    expect(result.exams[0].name).toBe(
      'Synthetic course additional description'
    );
    expect(result.exams[0].credits).toBe(10);
    expect(result.exams[0].creditBreakdown).toHaveLength(3);
  });

  it('supports credit continuations across page boundaries', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80, '01ABCDE', '28/30', '6')], 1),
      page(
        [
          ...header(810),
          item('4', 501.93, 788),
          item('MAT/08', 520.61, 788),
          ...course(770, '02ABCDE', '30/30', '6'),
        ],
        2
      ),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams).toHaveLength(2);
    expect(result.exams[0].credits).toBe(10);
    expect(result.exams[1].credits).toBe(6);
    expect(result.exams[0].page).toBe(1);
    expect(result.exams[1].page).toBe(2);

    expect(calculateGpa(result.exams).weightedAverage).toBe(28.75);
  });

  it('supports fractional credits across page boundaries', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80, '01ABCDE', '28/30', '5')], 1),
      page(
        [
          ...header(810),
          item('0,5', 501.93, 788),
          item('MAT/05', 520.61, 788),
          item('0,5', 501.93, 771),
          item('MAT/08', 520.61, 771),
        ],
        2
      ),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].credits).toBe(6);
    expect(result.exams[0].creditBreakdown).toHaveLength(3);
  });

  it('does not continue a completed table on another page', () => {
    const result = parsePolitoTranscript([
      page(
        [...header(), ...course(650), item('Distribuzione voti:', 20, 630)],
        1
      ),
      page(
        [...header(810), item('4', 501.93, 788), item('MAT/08', 520.61, 788)],
        2
      ),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].credits).toBe(6);
  });

  it('associates displaced dates and annotation markers', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650).filter((entry) => entry.x !== 448.08),
        item('01/01/2025', 448.08, 646),
        item('(1)', 480, 643),
        item('(1) Esame convalidato', 20, 620),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0]).toMatchObject({
      date: '01/01/2025',
      annotations: [1],
      recognized: true,
    });
  });

  it('associates superscript markers above the corresponding exam', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(670, '01ABCDE'),
        item('(1)', 480, 653),
        ...course(650, '02ABCDE'),
        item('(1) Esame convalidato', 20, 620),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].annotations).toEqual([]);
    expect(result.exams[1].annotations).toEqual([1]);
    expect(result.exams[1].recognized).toBe(true);
  });

  it('interprets composite annotation legends', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('(5)', 480, 647),
        item(
          "(5) Esame convalidato, in soprannumero rispetto al minimo per l'Esame finale",
          20,
          620
        ),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0]).toMatchObject({
      annotations: [5],
      recognized: true,
      supernumerary: true,
    });
  });

  it('recognizes international mobility annotations', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('(7)', 480, 647),
        item(
          "(7) Esame convalidato da questo Ateneo e sostenuto in mobilità. La data riportata è relativa alla convalida dell'esame presso questo Politecnico.",
          20,
          620
        ),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].recognized).toBe(true);
  });

  it('recognizes OFA annotations', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('(11)', 480, 647),
        item('(11) Esame OFA', 20, 620),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].ofa).toBe(true);
  });

  it('derives annotation meanings from legends rather than numbers', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('(42)', 480, 647),
        item('(42) Esame convalidato', 20, 620),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].recognized).toBe(true);
    expect(result.exams[0].annotations).toEqual([42]);
  });
});

describe('PoliTO study plans without grades', () => {
  function gradeFreeHeader(y = 700) {
    return [
      item('Codice', 21.71, y),
      item('Descrizione', 67.07, y),
      item('Data', 460.08, y),
      item('CFU', 496.68, y),
      item('SSD', 545.36, y),
    ];
  }

  it('recognizes Italian study plans without grades', () => {
    expect(
      isPolitoStudyPlanWithoutGrades([
        page([item('Politecnico di Torino', 20, 780), ...gradeFreeHeader()]),
      ])
    ).toBe(true);
  });

  it('recognizes English study plans without grades', () => {
    expect(
      isPolitoStudyPlanWithoutGrades([
        page([
          item('Polytechnic University of Turin', 20, 780),
          item('Code', 21.71, 700),
          item('Description', 67.07, 700),
          item('Date', 460.08, 700),
          item('Credits', 496.68, 700),
          item('SSD', 545.36, 700),
        ]),
      ])
    ).toBe(true);
  });

  it('does not classify standard graded transcripts as grade-free', () => {
    expect(
      isPolitoStudyPlanWithoutGrades([
        page([
          item('Politecnico di Torino', 20, 780),
          ...header(),
          ...course(650),
        ]),
      ])
    ).toBe(false);
  });

  it('rejects similar tables without a PoliTO reference', () => {
    expect(
      isPolitoStudyPlanWithoutGrades([
        page([item('Example University', 20, 780), ...gradeFreeHeader()]),
      ])
    ).toBe(false);
  });

  it('rejects empty documents', () => {
    expect(isPolitoStudyPlanWithoutGrades([page([])])).toBe(false);
  });

  it('gives precedence to graded tables in mixed documents', () => {
    expect(
      isPolitoStudyPlanWithoutGrades([
        page([item('Politecnico di Torino', 20, 780), ...gradeFreeHeader()], 1),
        page([...header(), ...course(650)], 2),
      ])
    ).toBe(false);
  });
});

describe('PoliTO table continuity safeguards', () => {
  it('does not associate credits across unrelated intermediate pages', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('Unrelated document content', 20, 700)], 2),
      page(
        [
          ...header(810),
          item('4', 501.93, 788),
          item('MAT/08', 520.61, 788),
          ...course(770, '02ABCDE'),
        ],
        3
      ),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams).toHaveLength(2);
    expect(result.exams[0].credits).toBe(6);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'unexpected_table_row',
        page: 3,
      })
    );
  });

  it('does not associate credits across separate tables on the same page', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        ...header(550),
        item('4', 501.93, 528),
        item('MAT/08', 520.61, 528),
        ...course(510, '02ABCDE'),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams).toHaveLength(2);
    expect(result.exams[0].credits).toBe(6);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'unexpected_table_row',
        page: 1,
      })
    );
  });
});

describe('PoliTO annotation safeguards', () => {
  it('reports annotations without a recognized legend', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650), item('(42)', 480, 647)]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].annotations).toEqual([42]);
    expect(result.exams[0].recognized).toBeUndefined();
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'unresolved_annotation',
        page: 1,
      })
    );
  });

  it('accepts repeated identical annotation legends', () => {
    const result = parsePolitoTranscript([
      page(
        [
          ...header(),
          ...course(650),
          item('(1)', 480, 647),
          item('(1) Esame convalidato', 20, 620),
        ],
        1
      ),
      page([item('(1) Esame convalidato', 20, 700)], 2),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].recognized).toBe(true);
    expect(result.issues).toHaveLength(0);
  });

  it('reports conflicting annotation legends', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('(1)', 480, 647),
        item('(1) Esame convalidato', 20, 620),
        item('(1) Esame OFA', 20, 600),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].recognized).toBeUndefined();
    expect(result.exams[0].ofa).toBeUndefined();
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'conflicting_annotation_legend',
        page: 1,
      })
    );
  });

  it('resolves annotation legends on subsequent pages', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650), item('(1)', 480, 647)], 1),
      page([item('(1) Esame convalidato', 20, 700)], 2),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].recognized).toBe(true);
  });

  it('preserves extracted grades and credits for unresolved annotations', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE', '28/30', '6'),
        item('(42)', 480, 647),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0]).toMatchObject({
      grade: 28,
      credits: 6,
      annotations: [42],
    });

    expect(calculateGpa(result.exams).weightedAverage).toBe(28);
  });
});

describe('PoliTO examination omission safeguards', () => {
  it('reports possible examinations on pages without table headers', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE')], 1),
      page([...course(750, '02ABCDE', '28/30', '8')], 2),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams).toHaveLength(1);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_exam_outside_table',
        page: 2,
      })
    );
  });

  it('reports possible examinations after a table ending', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650, '01ABCDE'),
        item('Distribuzione voti:', 20, 630),
        ...course(600, '02ABCDE'),
      ]),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams).toHaveLength(1);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_exam_outside_table',
        page: 1,
      })
    );
  });

  it('detects combined course codes outside recognized tables', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(650, '01ABCDE')], 1),
      page(
        [
          item('02ABCDE Synthetic course', 21.71, 750),
          item('28/30', 404.14, 750),
          item('8', 501.93, 750),
        ],
        2
      ),
    ]);

    expect(result.complete).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_exam_outside_table',
        page: 2,
      })
    );
  });

  it('ignores isolated course codes and grades outside tables', () => {
    const result = parsePolitoTranscript([
      page([
        ...header(),
        ...course(650),
        item('Distribuzione voti:', 20, 630),
        item('02ABCDE', 20, 600),
        item('28/30', 400, 580),
      ]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.issues).toHaveLength(0);
  });
});

describe('PoliTO date validation and diagnostic scope', () => {
  function courseWithDate(date: string) {
    return [
      ...course(650).filter((entry) => entry.x !== 448.08),
      item(date, 448.08, 650),
    ];
  }

  it('accepts valid leap-year dates', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...courseWithDate('29/02/2024')]),
    ]);

    expect(result.complete).toBe(true);
    expect(result.exams[0].date).toBe('29/02/2024');
  });

  it.each(['29/02/2025', '31/04/2025', '01/13/2025', 'invalid date'])(
    'reports invalid date cells: %s',
    (date) => {
      const result = parsePolitoTranscript([
        page([...header(), ...courseWithDate(date)]),
      ]);

      expect(result.complete).toBe(false);
      expect(result.exams[0].date).toBeUndefined();
      expect(result.issues).toContainEqual(
        expect.objectContaining({
          code: 'invalid_date_cell',
          page: 1,
        })
      );
    }
  );

  it('does not report omitted examinations in unsupported layouts', () => {
    const result = parsePolitoTranscript([
      page([item('Unsupported document layout', 20, 700), ...course(650)]),
    ]);

    expect(result.format).toBe('unsupported');
    expect(result.complete).toBe(false);
    expect(result.issues).toEqual([
      {
        code: 'header_not_found',
        page: 0,
      },
    ]);
  });
});

describe('PoliTO headerless continuation safeguards', () => {
  it('reports credit continuations without a repeated header', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('4', 501.93, 780), item('MAT/08', 520.61, 780)], 2),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams).toHaveLength(1);
    expect(result.exams[0].credits).toBe(6);

    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_continuation_outside_table',
        page: 2,
      })
    );
  });

  it.each(['Superato', '-'])(
    'reports headerless activities with grade %s',
    (grade) => {
      const result = parsePolitoTranscript([
        page([...header(), ...course(80)], 1),
        page(course(750, '02ABCDE', grade), 2),
      ]);

      expect(result.complete).toBe(false);
      expect(result.exams).toHaveLength(1);

      expect(result.issues).toContainEqual(
        expect.objectContaining({
          code: 'possible_exam_outside_table',
          page: 2,
        })
      );
    }
  );

  it('reports displaced dates without a repeated header', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('02/01/2025', 448.08, 780)], 2),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].date).toBe('01/01/2025');

    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_continuation_outside_table',
        page: 2,
      })
    );
  });

  it('reports displaced annotations without a repeated header', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('(1)', 480, 780)], 2),
    ]);

    expect(result.complete).toBe(false);
    expect(result.exams[0].annotations).toEqual([]);

    expect(result.issues).toContainEqual(
      expect.objectContaining({
        code: 'possible_continuation_outside_table',
        page: 2,
      })
    );
  });

  it('does not interpret unrelated text as a continuation', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('Unrelated document content', 20, 780)], 2),
    ]);

    expect(result.complete).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it('does not retain diagnostic context after a table ending', () => {
    const result = parsePolitoTranscript([
      page(
        [...header(), ...course(100), item('Distribuzione voti:', 20, 80)],
        1
      ),
      page([item('4', 501.93, 780), item('MAT/08', 520.61, 780)], 2),
    ]);

    expect(result.complete).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.exams[0].credits).toBe(6);
  });

  it('reports pages containing only whitespace', () => {
    const result = parsePolitoTranscript([
      page([...header(), ...course(80)], 1),
      page([item('   ', 20, 780)], 2),
    ]);

    expect(result.complete).toBe(false);

    expect(result.issues).toContainEqual({
      code: 'page_without_text',
      page: 2,
    });
  });
});
