'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { FileText, LoaderCircle, ShieldCheck, CircleAlert } from 'lucide-react';
import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Separator,
} from '@/components/ui';
import { DialogDescription } from '@/components/ui/dialog';
import { getApplicantEmailContentAction } from '@/lib/actions/emails';
import { createEmailPreviewDocument } from '@/lib/email/preview';

type EmailPreviewDialogProps = {
  rid: string;
  applicantId: string;
  emailId: string;
  subject: string;
  recipient: string;
};

type PreviewState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; document: string };

export function EmailPreviewDialog({
  rid,
  applicantId,
  emailId,
  subject,
  recipient,
}: EmailPreviewDialogProps) {
  const t = useTranslations('Correspondence');

  const [state, setState] = useState<PreviewState>({
    status: 'idle',
  });

  const requestId = useRef(0);

  async function loadContent() {
    const currentRequest = ++requestId.current;

    setState({ status: 'loading' });

    try {
      const result = await getApplicantEmailContentAction(
        rid,
        applicantId,
        emailId
      );

      if (currentRequest !== requestId.current) return;

      if (!result.success) {
        setState({ status: 'error' });
        return;
      }

      setState({
        status: 'ready',
        document: createEmailPreviewDocument(result.html),
      });
    } catch {
      if (currentRequest !== requestId.current) return;

      setState({ status: 'error' });
    }
  }

  function handleOpenChange(open: boolean) {
    if (open) {
      void loadContent();
    } else {
      requestId.current++;
      setState({ status: 'idle' });
    }
  }

  return (
    <Dialog onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <FileText aria-hidden="true" className="size-4" />
          {t('viewEmail')}
        </Button>
      </DialogTrigger>

      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 sm:max-w-4xl">
        <DialogHeader className="pr-6">
          <DialogTitle>{t('previewTitle')}</DialogTitle>
          <DialogDescription>{t('previewDescription')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 text-sm">
          <div>
            <span className="font-medium">{t('subject')}: </span>
            <span className="break-words">{subject || t('noSubject')}</span>
          </div>

          <div>
            <span className="font-medium">{t('recipient')}: </span>
            <span className="break-all">{recipient}</span>
          </div>
        </div>

        <Separator />

        <div className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="size-4 shrink-0" />
          {t('previewSecurityNotice')}
        </div>

        {state.status === 'loading' && (
          <div
            role="status"
            className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground"
          >
            <LoaderCircle aria-hidden="true" className="size-5 animate-spin" />
            {t('loadingContent')}
          </div>
        )}

        {state.status === 'error' && (
          <div
            role="alert"
            className="flex min-h-48 flex-col items-center justify-center gap-3 text-sm text-muted-foreground"
          >
            <CircleAlert aria-hidden="true" className="size-6" />
            <p>{t('contentLoadFailed')}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadContent()}
            >
              {t('retry')}
            </Button>
          </div>
        )}

        {state.status === 'ready' && (
          <iframe
            title={t('previewFrameTitle')}
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={state.document}
            className="h-[55dvh] min-h-0 w-full rounded-md border bg-white"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
