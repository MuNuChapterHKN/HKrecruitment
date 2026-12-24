'use client';

import { useTranslations } from 'next-intl';
import {
  Eye,
  FileSearch,
  FileText,
  LoaderCircle,
  RefreshCw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { formatDateTime } from '@/lib/date';
import type { AcademicAnalysisResult } from '@/lib/academic/analyze';
import type { DataConsistencyOutcome } from '@/lib/academic/comparison';
import type { AnalysisExtractionOutcome } from '@/lib/academic/reviewReasons';
import type {
  AnalysisError,
  AnalysisState,
  CheckUpdate,
  DocumentKind,
} from '@/lib/documents/types';
import { DocumentQrScanner } from './DocumentQrScanner';

const documents = {
  cv: {
    title: 'cv.title',
    checks: [
      'cv.checks.legibility',
      'cv.checks.personalDetails',
      'cv.checks.educationAndExperience',
    ],
  },
  sp: {
    title: 'sp.title',
    checks: [
      'sp.checks.legibility',
      'sp.checks.degreeAndCourse',
      'sp.checks.academicHistory',
    ],
  },
} as const;

export function DocumentChecksPanel({
  applicantId,
  selectedDocument,
  onSelectDocument,
  checkUpdates,
  pendingChecks,
  onCheck,
  analysisState,
  analysisResult,
  extractionOutcome,
  consistencyOutcome,
  analysisError,
  onAnalyze,
  onOpenAnalysis,
}: {
  applicantId: string;
  selectedDocument: DocumentKind;
  onSelectDocument: (kind: DocumentKind) => void;
  checkUpdates: Record<DocumentKind, (CheckUpdate | null)[]>;
  pendingChecks: Set<string>;
  onCheck: (kind: DocumentKind, index: number, value: boolean) => void;
  analysisState: AnalysisState;
  analysisResult: AcademicAnalysisResult | null;
  extractionOutcome: AnalysisExtractionOutcome | null;
  consistencyOutcome: DataConsistencyOutcome;
  analysisError: AnalysisError | null;
  onAnalyze: () => void;
  onOpenAnalysis: () => void;
}) {
  const t = useTranslations('Documents');
  const analysisText = useTranslations('Documents.academic');
  return (
    <div className="min-w-0 h-full min-h-0 space-y-3 overflow-y-auto p-2 sm:p-3">
      {(Object.keys(documents) as DocumentKind[]).map((kind) => {
        const document = documents[kind];

        return (
          <section
            key={kind}
            className={cn(
              'rounded-lg border bg-background p-3',
              selectedDocument === kind && 'border-primary'
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-semibold">
                <FileText className="size-4" aria-hidden="true" />
                {t(document.title)}
              </h3>
              <Button
                type="button"
                size="sm"
                variant={selectedDocument === kind ? 'secondary' : 'outline'}
                aria-pressed={selectedDocument === kind}
                onClick={() => onSelectDocument(kind)}
              >
                {t(selectedDocument === kind ? 'viewing' : 'viewPdf')}
              </Button>
            </div>
            <div className="mt-3 space-y-3">
              {document.checks.map((check, index) => {
                const checkId = `${kind}-document-check-${index}`;
                const checkUpdate = checkUpdates[kind][index];

                return (
                  <div key={checkId} className="flex items-start gap-2">
                    <Checkbox
                      id={checkId}
                      checked={checkUpdate !== null}
                      loading={pendingChecks.has(checkId)}
                      onCheckedChange={(value) =>
                        onCheck(kind, index, value === true)
                      }
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={checkId}
                        className="cursor-pointer text-sm leading-5"
                      >
                        {t(check)}
                      </label>
                      {checkUpdate && (
                        <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                          {t.rich('lastUpdated', {
                            date: formatDateTime(checkUpdate.updatedAt),
                            user: checkUpdate.updatedBy,
                            time: (chunks) => (
                              <time
                                dateTime={checkUpdate.updatedAt.toISOString()}
                              >
                                {chunks}
                              </time>
                            ),
                          })}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
            <DocumentQrScanner
              documentUrl={`/recruitment/api/applicants/${encodeURIComponent(applicantId)}/documents/${kind}`}
            />
            {kind === 'sp' && (
              <div className="mt-3 space-y-2 border-t pt-3">
                {analysisState === 'idle' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={onAnalyze}
                  >
                    <FileSearch className="size-4" aria-hidden="true" />
                    {analysisText('analyzePdf')}
                  </Button>
                )}
                {analysisState === 'loading' && (
                  <div className="flex min-w-0 items-center gap-2">
                    <LoaderCircle
                      className="size-4 shrink-0 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                      {analysisText('analyzing')}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={onOpenAnalysis}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      {analysisText('viewProgress')}
                    </Button>
                  </div>
                )}
                {analysisState === 'complete' && (
                  <div className="space-y-2">
                    {analysisResult && extractionOutcome && (
                      <div className="space-y-1 text-xs">
                        <p
                          className={cn(
                            extractionOutcome === 'complete'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : extractionOutcome === 'failed'
                                ? 'text-destructive'
                                : 'text-amber-700 dark:text-amber-400'
                          )}
                        >
                          {analysisText(`cardExtraction.${extractionOutcome}`)}
                        </p>
                        <p
                          className={cn(
                            consistencyOutcome === 'mismatch'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-muted-foreground'
                          )}
                        >
                          {analysisText(
                            `cardConsistency.${consistencyOutcome}`
                          )}
                        </p>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full"
                      onClick={onOpenAnalysis}
                    >
                      <Eye className="size-4" aria-hidden="true" />
                      {analysisText('viewResults')}
                    </Button>
                  </div>
                )}
                {(analysisState === 'error' ||
                  analysisState === 'cancelled') && (
                  <div className="space-y-2">
                    <p
                      className={cn(
                        'text-xs',
                        analysisState === 'error'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                      )}
                    >
                      {analysisText(
                        analysisState === 'error'
                          ? analysisError === 'access'
                            ? 'accessError'
                            : 'processingError'
                          : 'cancelledDescription'
                      )}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={onAnalyze}
                    >
                      <RefreshCw className="size-4" aria-hidden="true" />
                      {analysisText('tryAgain')}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="w-full"
                      onClick={onOpenAnalysis}
                    >
                      {analysisText('viewStatus')}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
      <p className="px-1 text-xs text-muted-foreground">{t('disclaimer')}</p>
    </div>
  );
}
