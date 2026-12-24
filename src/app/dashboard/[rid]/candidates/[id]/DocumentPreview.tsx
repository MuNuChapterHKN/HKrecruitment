'use client';

import { useTranslations } from 'next-intl';
import { ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DocumentKind } from '@/lib/documents/types';

const documentTitles = {
  cv: 'cv.title',
  sp: 'sp.title',
} as const;

export function DocumentPreview({
  applicantId,
  studyPathFileId,
  selectedDocument,
  narrow,
}: {
  applicantId: string;
  studyPathFileId: string;
  selectedDocument: DocumentKind;
  narrow: boolean;
}) {
  const t = useTranslations('Documents');
  const documentUrl = `/recruitment/api/applicants/${encodeURIComponent(applicantId)}/documents/${selectedDocument}`;

  return (
    <section
      className={cn(
        'flex min-h-0 min-w-0 flex-col p-3 sm:p-4',
        narrow ? 'min-h-[28rem]' : 'h-full'
      )}
    >
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 pb-3">
        <h2 className="flex min-w-0 items-center gap-2 font-semibold">
          <FileText className="size-4 shrink-0" aria-hidden="true" />
          <span className="break-words">
            {t(documentTitles[selectedDocument])}
          </span>
        </h2>
        <Button asChild variant="outline" size="sm">
          <a href={documentUrl} target="_blank" rel="noopener noreferrer">
            {t('openPdf')}{' '}
            <ExternalLink className="size-4" aria-hidden="true" />
          </a>
        </Button>
      </div>
      <iframe
        key={`${applicantId}:${studyPathFileId}:${selectedDocument}`}
        src={documentUrl}
        title={t('pdfTitle', {
          document: t(documentTitles[selectedDocument]),
        })}
        loading="lazy"
        referrerPolicy="no-referrer"
        className={cn(
          'w-full min-w-0 flex-1 rounded-md border bg-muted/20',
          narrow ? 'min-h-96' : 'min-h-0'
        )}
      />
    </section>
  );
}
