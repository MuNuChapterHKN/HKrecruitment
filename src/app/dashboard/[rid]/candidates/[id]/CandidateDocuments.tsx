'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { formatItalianDateTime } from '@/lib/date';
import { DocumentQrScanner } from './DocumentQrScanner';

type DocumentKind = 'cv' | 'sp';
type CheckUpdate = { updatedAt: Date; updatedBy: string };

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

export function CandidateDocuments({
  applicantId,
  currentUserName,
}: {
  applicantId: string;
  currentUserName: string;
}) {
  const t = useTranslations('Documents');

  const [selectedDocument, setSelectedDocument] = useState<DocumentKind>('cv');
  const [checkUpdates, setCheckUpdates] = useState<
    Record<DocumentKind, (CheckUpdate | null)[]>
  >({
    cv: documents.cv.checks.map(() => null),
    sp: documents.sp.checks.map(() => null),
  });
  const [pendingChecks, setPendingChecks] = useState<Set<string>>(
    () => new Set()
  );
  const pendingTimers = useRef(
    new Map<string, ReturnType<typeof setTimeout>>()
  );
  const documentUrl = `/recruitment/api/applicants/${encodeURIComponent(applicantId)}/documents/${selectedDocument}`;

  useEffect(() => {
    const timers = pendingTimers.current;
    return () => timers.forEach(clearTimeout);
  }, []);

  function setCheck(kind: DocumentKind, index: number, value: boolean) {
    const checkId = `${kind}-document-check-${index}`;
    const nextUpdate = value
      ? { updatedAt: new Date(), updatedBy: currentUserName }
      : null;

    setCheckUpdates((current) => ({
      ...current,
      [kind]: current[kind].map((item, itemIndex) =>
        itemIndex === index ? nextUpdate : item
      ),
    }));
    setPendingChecks((current) => new Set(current).add(checkId));

    clearTimeout(pendingTimers.current.get(checkId));
    pendingTimers.current.set(
      checkId,
      setTimeout(() => {
        setPendingChecks((current) => {
          const next = new Set(current);
          next.delete(checkId);
          return next;
        });
        pendingTimers.current.delete(checkId);
      }, 800)
    );
  }

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <div>
          <h2 className="text-lg font-semibold">{t('title')}</h2>
          <p className="text-sm text-muted-foreground">{t('description')}</p>
        </div>
        {(Object.keys(documents) as DocumentKind[]).map((kind) => {
          const document = documents[kind];

          return (
            <section
              key={kind}
              className={cn(
                'rounded-xl border bg-card p-4',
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
                  onClick={() => setSelectedDocument(kind)}
                >
                  {t(selectedDocument === kind ? 'viewing' : 'viewPdf')}
                </Button>
              </div>
              <div className="mt-4 space-y-3">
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
                          setCheck(kind, index, value === true)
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
                              date: formatItalianDateTime(
                                checkUpdate.updatedAt
                              ),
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
            </section>
          );
        })}
        <p className="text-xs text-muted-foreground">{t('disclaimer')}</p>
      </div>

      <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText className="size-4" aria-hidden="true" />
            {t(documents[selectedDocument].title)}
          </h2>
          <Button asChild variant="outline" size="sm">
            <a href={documentUrl} target="_blank" rel="noopener noreferrer">
              {t('openPdf')} <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
        <iframe
          key={selectedDocument}
          src={documentUrl}
          title={t('pdfTitle', {
            document: t(documents[selectedDocument].title),
          })}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="mt-3 h-[70vh] min-h-[480px] w-full rounded-md border bg-muted/20"
        />
      </section>
    </div>
  );
}
