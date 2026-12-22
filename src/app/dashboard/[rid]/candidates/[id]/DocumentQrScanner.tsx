'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Check,
  Copy,
  ExternalLink,
  LoaderCircle,
  ScanQrCode,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { QrCodeResult, QrScanErrorCode } from '@/lib/qr/scanPdf';

type ScanStatus = 'idle' | 'scanning' | 'done' | 'error';

function parseWebLink(content: string) {
  const text = content.trim();
  const parts = /^(https?:\/\/)([^/?#]+)(.*)$/i.exec(text);
  if (!parts) return null;

  try {
    const url = new URL(text);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      return null;
    }
    return {
      href: url.href,
      prefix: parts[1],
      domain: parts[2],
      suffix: parts[3],
    };
  } catch {
    return null;
  }
}

export function DocumentQrScanner({ documentUrl }: { documentUrl: string }) {
  const t = useTranslations('QrScanner');
  const common = useTranslations('Common');

  const [status, setStatus] = useState<ScanStatus>('idle');
  const [progress, setProgress] = useState('');
  const [results, setResults] = useState<QrCodeResult[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<number | null>(null);
  const [linkToOpen, setLinkToOpen] = useState<string | null>(null);
  const scanController = useRef<AbortController | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      scanController.current?.abort();
      if (copyTimer.current) clearTimeout(copyTimer.current);
    };
  }, []);

  async function scan() {
    scanController.current?.abort();
    const controller = new AbortController();
    scanController.current = controller;
    setStatus('scanning');
    setProgress(t('loadingDocument'));
    setResults([]);
    setError('');

    try {
      const { scanPdfForQrCodes } = await import('@/lib/qr/scanPdf');
      const found = await scanPdfForQrCodes(
        documentUrl,
        controller.signal,
        (page, total) => setProgress(t('scanningPage', { page, total }))
      );
      if (controller.signal.aborted) return;
      setResults(found);
      setStatus('done');
    } catch (cause) {
      if (controller.signal.aborted) return;
      const errorCode =
        typeof cause === 'object' && cause !== null && 'code' in cause
          ? (cause as { code?: QrScanErrorCode }).code
          : undefined;
      setError(
        errorCode === 'document_access_failed'
          ? t('accessError')
          : errorCode === 'document_processing_failed' || cause instanceof Error
            ? t('processingError')
            : t('scanError')
      );
      setStatus('error');
    } finally {
      if (scanController.current === controller) {
        scanController.current = null;
      }
    }
  }

  async function copy(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(index);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(null), 2000);
    } catch {
      setError(t('copyError'));
    }
  }

  return (
    <div className="mt-4 space-y-2 border-t pt-3">
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-medium">{t('title')}</h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={status === 'scanning'}
          onClick={scan}
        >
          {status === 'scanning' ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <ScanQrCode className="size-4" aria-hidden="true" />
          )}
          {t('scanPdf')}
        </Button>
      </div>
      {status === 'idle' && (
        <p className="text-xs text-muted-foreground">{t('instructions')}</p>
      )}
      {status === 'scanning' && (
        <p className="text-xs text-muted-foreground" role="status">
          {progress}
        </p>
      )}
      {status === 'done' && results.length === 0 && (
        <p className="text-xs text-muted-foreground" role="status">
          {t('noResults')}
        </p>
      )}
      {status === 'done' && results.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground" role="status">
            {t('resultsFound', { count: results.length })}
          </p>
          {results.map((result, index) => {
            const webLink = parseWebLink(result.content);

            return (
              <div
                key={`${result.page}-${index}`}
                className="rounded-md bg-muted/50 p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {t('page', { page: result.page })}
                  </span>
                  <div className="flex items-center gap-1">
                    {webLink && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        aria-label={t('openLinkTo', {
                          domain: webLink.domain,
                        })}
                        onClick={() => setLinkToOpen(webLink.href)}
                      >
                        <ExternalLink className="size-3.5" aria-hidden="true" />
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label={t(
                        copied === index ? 'copied' : 'copyContent'
                      )}
                      onClick={() => copy(result.content, index)}
                    >
                      {copied === index ? (
                        <Check className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="size-3.5" aria-hidden="true" />
                      )}
                    </Button>
                  </div>
                </div>
                <pre className="whitespace-pre-wrap break-all font-mono text-xs">
                  {webLink ? (
                    <>
                      {webLink.prefix}
                      <strong>{webLink.domain}</strong>
                      {webLink.suffix}
                    </>
                  ) : (
                    result.content
                  )}
                </pre>
              </div>
            );
          })}
        </div>
      )}
      <Dialog
        open={linkToOpen !== null}
        onOpenChange={(open) => !open && setLinkToOpen(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('openExternalLink')}</DialogTitle>
            <DialogDescription>
              {t('externalLinkDescription')}
            </DialogDescription>
          </DialogHeader>
          <p className="break-all rounded-md bg-muted p-3 font-mono text-xs">
            {linkToOpen &&
              (() => {
                const webLink = parseWebLink(linkToOpen);
                return webLink ? (
                  <>
                    {webLink.prefix}
                    <strong>{webLink.domain}</strong>
                    {webLink.suffix}
                  </>
                ) : (
                  linkToOpen
                );
              })()}
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                {common('cancel')}
              </Button>
            </DialogClose>
            {linkToOpen && (
              <Button asChild>
                <a
                  href={linkToOpen}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setLinkToOpen(null)}
                >
                  {t('openLink')}{' '}
                  <ExternalLink className="size-4" aria-hidden="true" />
                </a>
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {error && (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
