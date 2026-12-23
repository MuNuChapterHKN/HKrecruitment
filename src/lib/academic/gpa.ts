import type { AcademicExam, GpaOptions, GpaResult } from './types';

export function calculateGpa(
  exams: readonly AcademicExam[],
  options: GpaOptions = {}
): GpaResult {
  const honorsValue = options.honorsValue ?? 30;

  if (!Number.isFinite(honorsValue) || honorsValue < 30) {
    throw new RangeError('Invalid honors value');
  }

  let weightedSum = 0;
  let gradeSum = 0;
  let gradedCredits = 0;
  let gradedExams = 0;
  let honorsExams = 0;
  let passedCredits = 0;
  let pendingExams = 0;
  let unresolvedExams = 0;

  for (const exam of exams) {
    switch (exam.status) {
      case 'graded': {
        if (
          exam.grade === null ||
          !Number.isInteger(exam.grade) ||
          exam.grade < 18 ||
          exam.grade > 30 ||
          exam.credits === null ||
          !Number.isFinite(exam.credits) ||
          exam.credits <= 0 ||
          (exam.honors && exam.grade !== 30)
        ) {
          unresolvedExams++;
          break;
        }

        const grade = exam.honors ? honorsValue : exam.grade;

        weightedSum += grade * exam.credits;
        gradeSum += grade;
        gradedCredits += exam.credits;
        gradedExams++;

        if (exam.honors) honorsExams++;
        break;
      }

      case 'passed':
        if (
          exam.credits !== null &&
          Number.isFinite(exam.credits) &&
          exam.credits > 0
        ) {
          passedCredits += exam.credits;
        }
        break;

      case 'pending':
        pendingExams++;
        break;

      case 'unknown':
        unresolvedExams++;
        break;
    }
  }

  return {
    weightedAverage: gradedCredits > 0 ? weightedSum / gradedCredits : null,
    arithmeticAverage: gradedExams > 0 ? gradeSum / gradedExams : null,
    weightedSum,
    gradedCredits,
    gradedExams,
    honorsExams,
    passedCredits,
    pendingExams,
    unresolvedExams,
    complete: unresolvedExams === 0,
  };
}
