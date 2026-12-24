export type AcademicExamStatus = 'graded' | 'passed' | 'pending' | 'unknown';

export interface AcademicExam {
  code: string;
  name: string;
  status: AcademicExamStatus;
  grade: number | null;
  honors: boolean;
  credits: number | null;
  creditBreakdown?: {
    credits: number;
    ssd: string;
  }[];
  date?: string;
  annotations?: number[];
  recognized?: boolean;
  supernumerary?: boolean;
  ofa?: boolean;
  rawGrade: string;
  page: number;
}

export interface GpaOptions {
  honorsValue?: number;
}

export interface GpaResult {
  weightedAverage: number | null;
  arithmeticAverage: number | null;
  weightedSum: number;
  gradedCredits: number;
  gradedExams: number;
  honorsExams: number;
  passedCredits: number;
  pendingExams: number;
  unresolvedExams: number;
  complete: boolean;
}

export type AcademicDegreeType = 'bsc' | 'msc' | 'phd';

export interface AcademicMetadata {
  fullName: string | null;
  studentId: string | null;
  degreeProgram: string | null;
  degreeType: AcademicDegreeType | null;
}
