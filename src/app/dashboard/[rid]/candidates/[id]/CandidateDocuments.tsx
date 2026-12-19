'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileText, LoaderCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { formatItalianDateTime } from '@/lib/date';
import { DocumentQrScanner } from './DocumentQrScanner';

type DocumentKind = 'cv' | 'sp';
type CheckUpdate = { updatedAt: Date; updatedBy: string };

const documents = {
  cv: {
    title: 'CV',
    checks: [
      'Document is legible',
      'Personal details are present',
      'Education and experience can be assessed',
    ],
  },
  sp: {
    title: 'Study Path',
    checks: [
      'Document is legible',
      'Degree and course are identifiable',
      'Academic history is complete',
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
          <h2 className="text-lg font-semibold">Document checks</h2>
          <p className="text-sm text-muted-foreground">
            Review each document and mark the checks you have completed.
          </p>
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
                  {document.title}
                </h3>
                <Button
                  type="button"
                  size="sm"
                  variant={selectedDocument === kind ? 'secondary' : 'outline'}
                  aria-pressed={selectedDocument === kind}
                  onClick={() => setSelectedDocument(kind)}
                >
                  {selectedDocument === kind ? 'Viewing' : 'View PDF'}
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
                        disabled={pendingChecks.has(checkId)}
                        onCheckedChange={(value) =>
                          setCheck(kind, index, value === true)
                        }
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <label
                            htmlFor={checkId}
                            className="cursor-pointer text-sm leading-5"
                          >
                            {check}
                          </label>
                          {pendingChecks.has(checkId) && (
                            <span
                              className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
                              role="status"
                            >
                              <LoaderCircle
                                className="size-3 animate-spin"
                                aria-hidden="true"
                              />
                              Updating…
                            </span>
                          )}
                        </div>
                        {checkUpdate && (
                          <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">
                            Last updated{' '}
                            <time
                              dateTime={checkUpdate.updatedAt.toISOString()}
                            >
                              {formatItalianDateTime(checkUpdate.updatedAt)}
                            </time>{' '}
                            by {checkUpdate.updatedBy}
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
        <p className="text-xs text-muted-foreground">
          These checks are for demonstration only and will be replaced with the
          actual requirements. Your selections are temporary and reset when the
          page is refreshed.
        </p>
      </div>

      <section className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <FileText className="size-4" aria-hidden="true" />
            {documents[selectedDocument].title}
          </h2>
          <Button asChild variant="outline" size="sm">
            <a href={documentUrl} target="_blank" rel="noopener noreferrer">
              Open PDF <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>
        <iframe
          key={selectedDocument}
          src={documentUrl}
          title={`${documents[selectedDocument].title} PDF`}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="mt-3 h-[70vh] min-h-[480px] w-full rounded-md border bg-muted/20"
        />
      </section>
    </div>
  );
}
