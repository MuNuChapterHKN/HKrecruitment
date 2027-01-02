'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2,
  CloudUpload,
  Eye,
  FileText,
  LoaderCircle,
  RefreshCw,
  Trash2,
  TriangleAlert,
} from 'lucide-react';
import { validatePdf } from '@/lib/validation/pdf';
import {
  inspectPdf,
  type PdfInspectionResult,
} from '@/lib/validation/inspectPdf';

export type PdfUploadState = 'empty' | 'checking' | 'valid' | 'invalid';

type Props = {
  id: string;
  disabled: boolean;
  onStateChange: (state: PdfUploadState) => void;
};

function formatFileSize(bytes: number) {
  const value = bytes >= 1024 * 1024 ? bytes / (1024 * 1024) : bytes / 1024;

  const unit = bytes >= 1024 * 1024 ? 'MB' : 'KB';

  return `${new Intl.NumberFormat('it-IT', {
    maximumFractionDigits: 2,
  }).format(value)} ${unit}`;
}

const actionClassName = 'min-h-10 cursor-pointer disabled:cursor-not-allowed';

export function PdfUpload({ id, disabled, onStateChange }: Props) {
  const t = useTranslations('Apply');

  const inputRef = useRef<HTMLInputElement>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<PdfUploadState>('empty');
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<PdfInspectionResult | null>(
    null
  );
  const [dragging, setDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    return () => controllerRef.current?.abort();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function updateState(nextState: PdfUploadState) {
    setState(nextState);
    onStateChange(nextState);
  }

  async function selectFile(selected: File) {
    controllerRef.current?.abort();

    const controller = new AbortController();
    controllerRef.current = controller;

    setPreviewUrl(null);
    setFile(selected);
    setError(null);
    setInspection(null);
    updateState('checking');

    try {
      const validation = await validatePdf(selected, {
        tooLarge: t('pdfTooLarge'),
        invalidPdf: t('pdfInvalid'),
      });

      if (controller.signal.aborted) return;

      if (validation.isErr()) {
        setError(validation.error.message);
        if (inputRef.current) inputRef.current.value = '';
        updateState('invalid');
        return;
      }

      let result: PdfInspectionResult;

      try {
        result = await inspectPdf(selected, controller.signal);
      } catch {
        if (controller.signal.aborted) return;
        result = { status: 'unavailable' };
      }

      if (controller.signal.aborted) return;

      setPreviewUrl(
        URL.createObjectURL(selected.slice(0, selected.size, 'application/pdf'))
      );
      setInspection(result);
      updateState('valid');
    } catch {
      if (controller.signal.aborted) return;

      setError(t('pdfInvalid'));
      if (inputRef.current) inputRef.current.value = '';
      updateState('invalid');
    }
  }

  function removeFile() {
    controllerRef.current?.abort();

    if (inputRef.current) inputRef.current.value = '';

    setPreviewUrl(null);
    setFile(null);
    setError(null);
    setInspection(null);
    setDragging(false);
    updateState('empty');
  }

  function handleDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);

    if (disabled) return;

    const files = event.dataTransfer.files;

    if (files.length !== 1) {
      setError(t('pdfMultipleFiles'));
      return;
    }

    if (!inputRef.current) return;

    const selected = files[0];
    const transfer = new DataTransfer();

    transfer.items.add(selected);
    inputRef.current.files = transfer.files;

    void selectFile(selected);
  }

  const warning =
    inspection?.status === 'password_protected'
      ? t('pdfPassword')
      : inspection?.status === 'unreadable'
        ? t('pdfUnreadable')
        : inspection?.status === 'unavailable'
          ? t('pdfUnavailable')
          : null;

  return (
    <div className="min-w-0 space-y-2">
      <div
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node)) {
            setDragging(false);
          }
        }}
        onDrop={handleDrop}
        className={`relative min-w-0 rounded-xl border bg-slate-50 p-3 transition-colors ${
          dragging
            ? 'border-blue-500 bg-blue-50'
            : state === 'invalid'
              ? 'border-red-300'
              : 'border-slate-300'
        } ${!file ? 'border-dashed' : ''}`}
      >
        <input
          ref={inputRef}
          id={id}
          name={id}
          type="file"
          accept=".pdf,application/pdf"
          required
          disabled={disabled}
          aria-describedby={`${id}-hint ${id}-status`}
          aria-invalid={state === 'invalid'}
          className="peer sr-only"
          onChange={(event) => {
            const selected = event.currentTarget.files?.[0];
            if (selected) void selectFile(selected);
          }}
        />

        {!file ? (
          <Button
            variant="ghost"
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className="flex min-h-32 w-full cursor-pointer disabled:cursor-not-allowed flex-col items-center justify-center gap-2 rounded-lg text-center text-slate-700 focus-visible:ring-2 focus-visible:ring-blue-400 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400"
          >
            <CloudUpload className="size-8 text-slate-400" aria-hidden="true" />
            <span className="text-sm font-semibold">{t('pdfSelect')}</span>
            <span className="hidden text-xs text-slate-500 sm:block">
              {t('pdfDrop')}
            </span>
          </Button>
        ) : (
          <div className="space-y-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-600">
                <FileText className="size-6" aria-hidden="true" />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium break-all text-slate-900">
                  {file.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatFileSize(file.size)}
                  {inspection?.status === 'readable' &&
                    ` · ${t('pdfPages', {
                      count: inspection.pageCount,
                    })}`}
                </p>
              </div>

              {state === 'checking' ? (
                <LoaderCircle
                  className="size-5 shrink-0 animate-spin text-slate-500 motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : state === 'valid' && !warning ? (
                <CheckCircle2
                  className="size-5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
              ) : (
                <TriangleAlert
                  className={`size-5 shrink-0 ${
                    state === 'invalid' ? 'text-red-600' : 'text-amber-600'
                  }`}
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-1 border-t border-slate-200 pt-2">
              {previewUrl && (
                <Button asChild variant="ghost" className={actionClassName}>
                  <a
                    href={previewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={actionClassName}
                  >
                    <Eye className="size-4" aria-hidden="true" />
                    {t('pdfPreview')}
                  </a>
                </Button>
              )}

              <Button
                variant="ghost"
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                className={actionClassName}
              >
                <RefreshCw className="size-4" aria-hidden="true" />
                {t('pdfReplace')}
              </Button>

              <Button
                variant="ghost"
                type="button"
                disabled={disabled}
                onClick={removeFile}
                aria-label={t('pdfRemove')}
                title={t('pdfRemove')}
                className={`${actionClassName} ml-auto`}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}
      </div>

      <div id={`${id}-status`} aria-live="polite">
        {state === 'checking' && (
          <p className="text-xs text-slate-500">{t('pdfChecking')}</p>
        )}

        {error && (
          <p role="alert" className="text-xs font-medium text-red-700">
            {error}
          </p>
        )}

        {warning && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-800">
            <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
            <p>{warning}</p>
          </div>
        )}
      </div>
    </div>
  );
}
