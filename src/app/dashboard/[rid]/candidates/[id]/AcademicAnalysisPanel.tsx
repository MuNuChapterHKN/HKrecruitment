'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import {
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CircleX,
  FileSearch,
  LoaderCircle,
  RefreshCw,
  X,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  formatGpa,
  getGpaDifference,
  getReliableWeightedGpa,
  type ApplicantDataComparisons,
  type ApplicantDataForComparison,
  type DataConsistencyOutcome,
  type ComparisonOutcome,
} from '@/lib/academic/comparison';
import {
  type AcademicAnalysisResult,
  type AcademicAnalysisStatus,
  type AcademicDocumentFormat,
} from '@/lib/academic/analyze';
import { getManualReviewReasons } from '@/lib/academic/reviewReasons';
import type { AnalysisError, AnalysisState } from '@/lib/documents/types';

type AcademicAnalysisPanelProps = {
  applicant: ApplicantDataForComparison;
  comparisons: ApplicantDataComparisons | null;
  consistencyOutcome: DataConsistencyOutcome;
  result: AcademicAnalysisResult | null;
  state: AnalysisState;
  error: AnalysisError | null;
  showTitle: boolean;
  onAnalyze: () => void;
  onCancel: () => void;
  onClose: () => void;
};

export function AcademicAnalysisPanel({
  applicant,
  comparisons,
  consistencyOutcome,
  result,
  state,
  error,
  showTitle,
  onAnalyze,
  onCancel,
  onClose,
}: AcademicAnalysisPanelProps) {
  const t = useTranslations('Documents.academic');
  const degrees = useTranslations('Degrees');
  const [activitiesOpen, setActivitiesOpen] = useState(false);

  const statusLabels: Record<AcademicAnalysisStatus, string> = {
    success: t('status.success'),
    grades_not_included: t('status.gradesNotIncluded'),
    study_plan_not_included: t('status.studyPlanNotIncluded'),
    no_graded_activities: t('status.noGradedActivities'),
    gpa_not_applicable: t('status.gpaNotApplicable'),
    incomplete_extraction: t('status.incompleteExtraction'),
    unsupported_format: t('status.unsupportedFormat'),
    no_text: t('status.noText'),
    processing_error: t('status.processingError'),
  };
  const formatLabels: Record<AcademicDocumentFormat, string> = {
    polito: t('format.polito'),
    polito_without_grades: t('format.politoWithoutGrades'),
    polito_without_study_plan: t('format.politoWithoutStudyPlan'),
    polito_phd: t('format.politoPhd'),
    unsupported: t('format.unsupported'),
    unknown: t('format.unknown'),
  };
  const outcomes: Record<ComparisonOutcome, string> = {
    match: t('comparison.match'),
    partial_match: t('comparison.partialMatch'),
    equivalent: t('comparison.equivalent'),
    mismatch: t('comparison.mismatch'),
    unavailable: t('comparison.unavailable'),
    not_applicable: t('comparison.notApplicable'),
    not_comparable: t('comparison.notComparable'),
  };
  const reasonMessages: Record<string, string> = {
    metadata_missing: t('diagnostics.metadataMissing'),
    metadata_incomplete: t('diagnostics.metadataIncomplete'),
    success: t('diagnostics.success'),
    grades_not_included: t('diagnostics.gradesNotIncluded'),
    study_plan_not_included: t('diagnostics.studyPlanNotIncluded'),
    no_graded_activities: t('diagnostics.noGradedActivities'),
    gpa_not_applicable: t('diagnostics.gpaNotApplicable'),
    incomplete_extraction: t('diagnostics.incompleteExtraction'),
    unsupported_format: t('diagnostics.unsupportedFormat'),
    no_text: t('diagnostics.noText'),
    processing_error: t('diagnostics.processingError'),
    header_not_found: t('diagnostics.headerNotFound'),
    no_exam_rows: t('diagnostics.noExamRows'),
    missing_course_name: t('diagnostics.missingCourseName'),
    missing_credits: t('diagnostics.missingCredits'),
    unknown_grade: t('diagnostics.unknownGrade'),
    duplicate_course_code: t('diagnostics.duplicateCourseCode'),
    unexpected_table_row: t('diagnostics.unexpectedTableRow'),
    page_without_text: t('diagnostics.pageWithoutText'),
    unresolved_annotation: t('diagnostics.unresolvedAnnotation'),
    conflicting_annotation_legend: t('diagnostics.conflictingAnnotationLegend'),
    possible_exam_outside_table: t('diagnostics.possibleExamOutsideTable'),
    possible_continuation_outside_table: t(
      'diagnostics.possibleContinuationOutsideTable'
    ),
    invalid_date_cell: t('diagnostics.invalidDateCell'),
    incomplete_analysis: t('diagnostics.incompleteAnalysis'),
  };

  const gpaNotApplicable = result?.status === 'gpa_not_applicable';
  const calculatedGpa = getReliableWeightedGpa(result);
  const declaredGpa = formatGpa(applicant.gpa);
  const metadata = result?.metadata;
  const gpaOutcome = comparisons?.gpa ?? 'unavailable';
  const nameOutcome = comparisons?.name ?? 'unavailable';
  const degreeOutcome = comparisons?.degree ?? 'unavailable';
  const programmeOutcome = comparisons?.programme ?? 'unavailable';
  const manualReviewReasons = result ? getManualReviewReasons(result) : [];
  const gpaDifference = getGpaDifference(applicant.gpa, calculatedGpa);
  const notice =
    state === 'loading'
      ? {
          title: t('analyzing'),
          description: t('localProcessing'),
          action: t('cancelAnalysis'),
          run: onCancel,
        }
      : state === 'cancelled'
        ? {
            title: t('analysisCancelled'),
            description: t('cancelledDescription'),
            action: t('analyzePdf'),
            run: onAnalyze,
          }
        : state === 'error'
          ? {
              title: t('errorTitle'),
              description:
                error === 'access' ? t('accessError') : t('processingError'),
              action: t('tryAgain'),
              run: onAnalyze,
            }
          : null;

  function outcomeIcon(outcome: ComparisonOutcome) {
    if (outcome === 'match' || outcome === 'equivalent') {
      return <CircleCheck className="size-4 shrink-0 text-emerald-600" />;
    }
    if (outcome === 'mismatch') {
      return <CircleX className="size-4 shrink-0 text-amber-600" />;
    }
    return <CircleHelp className="size-4 shrink-0 text-muted-foreground" />;
  }

  function comparisonRow(
    label: string,
    declared: string,
    extracted: string | null,
    outcome: ComparisonOutcome
  ) {
    return (
      <div className="space-y-1.5 border-b pb-3 last:border-b-0 last:pb-0">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-sm font-medium">{label}</h4>
          <span className="flex items-center gap-1 text-xs text-muted-foreground">
            {outcomeIcon(outcome)} {outcomes[outcome]}
          </span>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t('declared')}</dt>
            <dd className="break-words">{declared}</dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs text-muted-foreground">{t('extracted')}</dt>
            <dd className="break-words">{extracted || t('unavailable')}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden">
      <header className="flex shrink-0 items-center justify-end gap-2 px-2 py-1">
        {showTitle && (
          <h2 className="mr-auto min-w-0 font-semibold">{t('title')}</h2>
        )}
        <div className="flex shrink-0 items-center gap-1">
          {result && state === 'complete' && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label={t('reanalyze')}
              title={t('reanalyze')}
              onClick={onAnalyze}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-8"
            aria-label={t('closePanel')}
            title={t('closePanel')}
            onClick={onClose}
          >
            <X className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </header>
      <ScrollArea className="min-h-0 flex-1">
        <div className="space-y-3 p-3">
          <p className="text-xs text-muted-foreground">
            {t('assistanceNotice')}
          </p>

          {state === 'idle' && (
            <div className="space-y-2 py-3">
              <FileSearch className="size-6 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">
                {t('startDescription')}
              </p>
              <Button type="button" onClick={onAnalyze}>
                {t('analyzePdf')}
              </Button>
            </div>
          )}

          {notice && (
            <Alert
              variant={state === 'error' ? 'destructive' : 'default'}
              className="min-w-0"
            >
              {state === 'loading' ? (
                <LoaderCircle className="animate-spin" aria-hidden="true" />
              ) : state === 'error' ? (
                <CircleX aria-hidden="true" />
              ) : null}
              <AlertTitle className="whitespace-normal">
                {notice.title}
              </AlertTitle>
              <AlertDescription className="min-w-0">
                <p className="min-w-0 whitespace-normal">
                  {notice.description}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-1 w-full sm:w-auto"
                  onClick={notice.run}
                >
                  {notice.action}
                </Button>
              </AlertDescription>
            </Alert>
          )}

          {result && state === 'complete' && (
            <>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <Badge
                    variant={
                      result.status === 'processing_error'
                        ? 'destructive'
                        : (result.status === 'success' ||
                              result.status === 'gpa_not_applicable') &&
                            result.complete
                          ? 'default'
                          : 'secondary'
                    }
                  >
                    {t('extractionStatus', {
                      status: statusLabels[result.status],
                    })}
                  </Badge>
                  <Badge
                    variant={
                      consistencyOutcome === 'match' ? 'secondary' : 'outline'
                    }
                    className={
                      consistencyOutcome === 'mismatch'
                        ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                        : undefined
                    }
                  >
                    {t('consistencyStatus', {
                      status: outcomes[consistencyOutcome],
                    })}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {t(`statusDescription.${result.status}`)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('extractionDetails', {
                    format: formatLabels[result.format],
                    total: result.pageCount,
                    withoutText: result.pagesWithoutText,
                  })}
                </p>
              </div>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">{t('gpaComparison')}</h3>
                {gpaNotApplicable ? (
                  <div className="rounded-md bg-muted/50 p-3">
                    <p className="text-sm font-medium">{t('notApplicable')}</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t('gpaNotApplicableDescription')}
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-xs text-muted-foreground">
                          {t('declaredGpa')}
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                          {declaredGpa ?? t('unavailable')}
                        </p>
                      </div>
                      <div className="rounded-md bg-muted/50 p-3">
                        <p className="text-xs text-muted-foreground">
                          {t('calculatedWeightedGpa')}
                        </p>
                        <p className="mt-1 text-2xl font-semibold tabular-nums">
                          {formatGpa(calculatedGpa) ?? t('unavailable')}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <p className="flex items-center gap-2">
                        {outcomeIcon(gpaOutcome)} {outcomes[gpaOutcome]}
                      </p>
                      <p className="text-muted-foreground">
                        {t('gpaDifference', {
                          value: gpaDifference ?? t('unavailable'),
                        })}
                      </p>
                    </div>
                  </>
                )}
              </section>

              <section className="space-y-3 border-t pt-4">
                <h3 className="font-semibold">{t('metadata')}</h3>
                <div className="space-y-3">
                  {comparisonRow(
                    t('fullName'),
                    `${applicant.name} ${applicant.surname}`,
                    metadata?.fullName ?? null,
                    nameOutcome
                  )}
                  {comparisonRow(
                    t('degreeLevel'),
                    degrees(applicant.degreeLevel),
                    metadata?.degreeType ? degrees(metadata.degreeType) : null,
                    degreeOutcome
                  )}
                  {comparisonRow(
                    t('degreeProgramme'),
                    applicant.course,
                    metadata?.degreeProgram ?? null,
                    programmeOutcome
                  )}
                  {programmeOutcome === 'not_comparable' && (
                    <p className="text-xs text-muted-foreground">
                      {t('phdProgrammeNotRequested')}
                    </p>
                  )}
                  {metadata?.studentId && (
                    <div className="space-y-1 text-sm">
                      <p className="text-xs text-muted-foreground">
                        {t('studentId')}
                      </p>
                      <p className="break-all font-medium tabular-nums">
                        {metadata.studentId}
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {result.gpa && (
                <section className="space-y-2">
                  <h3 className="font-semibold">{t('academicStatistics')}</h3>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <p>
                      {t('gradedCredits', { count: result.gpa.gradedCredits })}
                    </p>
                    <p>{t('gradedExams', { count: result.gpa.gradedExams })}</p>
                  </div>
                </section>
              )}

              {result.exams.length > 0 && (
                <Collapsible
                  open={activitiesOpen}
                  onOpenChange={setActivitiesOpen}
                >
                  <div className="border-t pt-3">
                    <CollapsibleTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto w-full justify-between px-0 py-2 text-left"
                      >
                        <span>
                          {t('extractedActivities', {
                            count: result.exams.length,
                          })}
                        </span>
                        <ChevronDown
                          className={`size-4 transition-transform ${activitiesOpen ? 'rotate-180' : ''}`}
                          aria-hidden="true"
                        />
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-2">
                      {!result.complete && (
                        <p className="mb-2 text-xs text-amber-700 dark:text-amber-400">
                          {t('activitiesMayBeIncomplete')}
                        </p>
                      )}
                      <Table className="min-w-96 table-fixed">
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[56%] whitespace-normal">
                              {t('course')}
                            </TableHead>
                            <TableHead className="w-[14%]">
                              {t('grade')}
                            </TableHead>
                            <TableHead className="w-[12%]">
                              {t('credits')}
                            </TableHead>
                            <TableHead className="w-[18%] whitespace-normal">
                              {t('activity')}
                            </TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.exams.map((exam, index) => (
                            <TableRow key={`${exam.code}-${index}`}>
                              <TableCell className="min-w-36 whitespace-normal break-words">
                                <span className="block text-xs text-muted-foreground">
                                  {exam.code || t('unavailable')}
                                </span>
                                <span className="block">{exam.name}</span>
                                {exam.honors && (
                                  <Badge variant="outline" className="mt-1">
                                    {t('honors')}
                                  </Badge>
                                )}
                                {exam.recognized && (
                                  <Badge
                                    variant="secondary"
                                    className="mt-1 mr-1"
                                  >
                                    {t('recognized')}
                                  </Badge>
                                )}
                                {exam.supernumerary && (
                                  <Badge variant="secondary" className="mt-1">
                                    {t('supernumerary')}
                                  </Badge>
                                )}
                                {exam.ofa && (
                                  <Badge variant="secondary" className="mt-1">
                                    {t('ofa')}
                                  </Badge>
                                )}
                              </TableCell>
                              <TableCell>
                                {exam.grade ?? exam.rawGrade}
                              </TableCell>
                              <TableCell>
                                {exam.credits ?? t('unavailable')}
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                {t(`examStatus.${exam.status}`)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              )}

              {manualReviewReasons.length > 0 ? (
                <section className="space-y-2 border-t pt-4">
                  <h3 className="font-semibold text-amber-700 dark:text-amber-400">
                    {t('manualReview')}
                  </h3>
                  <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                    {manualReviewReasons.map((reason, index) => (
                      <li key={`${reason}-${index}`}>
                        {reasonMessages[reason] ?? t('diagnostics.unknown')}
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </>
          )}
        </div>
      </ScrollArea>
    </section>
  );
}
