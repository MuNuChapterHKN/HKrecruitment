import type { DegreeLevel } from '@/lib/degrees';

const establishedBilingualNames: Partial<Record<DegreeLevel, string[][]>> = {
  bsc: [
    [
      'Electronic and Communications Engineering (Ingegneria Elettronica e delle Comunicazioni)',
      'Electronic and Communications Engineering',
      'Ingegneria Elettronica e delle Comunicazioni',
    ],
    [
      'Ingegneria Informatica (Computer Engineering)',
      'Ingegneria Informatica',
      'Computer Engineering',
    ],
  ],
  msc: [
    [
      'Ingegneria Informatica (Computer Engineering)',
      'Ingegneria Informatica',
      'Computer Engineering',
    ],
    [
      'Nanotechnologies for ICTs (Nanotecnologie per le ICT)',
      'Nanotechnologies for ICTs',
      'Nanotecnologie per le ICT',
    ],
    [
      'Physics of Complex Systems (Fisica dei Sistemi Complessi)',
      'Physics of Complex Systems',
      'Fisica dei Sistemi Complessi',
    ],
    [
      'Mechatronic Engineering (Ingegneria Meccatronica)',
      'Mechatronic Engineering',
      'Ingegneria Meccatronica',
    ],
  ],
};

const confirmedHistoricalNames: Partial<Record<DegreeLevel, string[][]>> = {
  msc: [
    [
      'Communications Engineering',
      'Communications and Computer Networks Engineering',
      'Ingegneria Telematica e delle Comunicazioni',
      'Communications and Computer Networks Engineering (Ingegneria Telematica e delle Comunicazioni)',
    ],
  ],
};

function normalized(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}

export function areEquivalentProgrammes(
  degreeLevel: DegreeLevel,
  left: string,
  right: string
): boolean {
  const leftNormalized = normalized(left);
  const rightNormalized = normalized(right);
  if (leftNormalized === rightNormalized) return true;

  const groups = [
    ...(establishedBilingualNames[degreeLevel] ?? []),
    ...(confirmedHistoricalNames[degreeLevel] ?? []),
  ];

  return groups.some((group) => {
    const values = new Set(group.map(normalized));
    return values.has(leftNormalized) && values.has(rightNormalized);
  });
}
