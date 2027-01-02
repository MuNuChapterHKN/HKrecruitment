'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowRight,
  Files,
  FlaskConical,
  GraduationCap,
  LoaderCircle,
  UserRound,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { coursesByDegree } from './courses';
import { degreeLevels, type DegreeLevel } from '@/lib/degrees';
import { ApplicationHeader } from './components/ApplicationHeader';
import { ApplicationSuccess } from './components/ApplicationSuccess';
import { ApplicationTextInput } from './components/ApplicationTextInput';
import {
  normalizeWhitespace,
  suggestNameFormatting,
} from '@/lib/formatting/application';

import { PdfUpload, type PdfUploadState } from './components/PdfUpload';

import { ApplicationSection } from './components/ApplicationSection';
import {
  ApplicationField,
  applicationInputClassName,
} from './components/ApplicationField';

const LANGUAGE_LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2', 'native'] as const;

export default function ApplyPage() {
  const t = useTranslations('Apply');

  const formRef = useRef<HTMLFormElement>(null);

  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [degreeLevel, setDegreeLevel] = useState<DegreeLevel | ''>('');
  const [completedFields, setCompletedFields] = useState<string[]>([]);

  const [cvState, setCvState] = useState<PdfUploadState>('empty');
  const [spState, setSpState] = useState<PdfUploadState>('empty');

  const checkingDocuments = cvState === 'checking' || spState === 'checking';

  const disabled = loading || submitted;

  const degreeLabels: Record<DegreeLevel, string> = {
    bsc: t('degreeBsc'),
    msc: t('degreeMsc'),
    phd: t('degreePhd'),
  };

  function updateCompletion(form: HTMLFormElement) {
    const fields = Array.from(form.elements).filter(
      (element): element is HTMLInputElement | HTMLSelectElement =>
        (element instanceof HTMLInputElement ||
          element instanceof HTMLSelectElement) &&
        element.required &&
        !element.disabled
    );

    const completed = fields
      .filter((field) => {
        if (!field.validity.valid || !field.value.trim()) return false;

        if (field instanceof HTMLInputElement && field.type === 'radio') {
          return field.checked;
        }

        return true;
      })
      .map((field) => field.name);

    setCompletedFields([...new Set(completed)]);
  }

  function handleInputValueChange(input: HTMLInputElement) {
    if (input.form) updateCompletion(input.form);
  }

  useEffect(() => {
    if (formRef.current) updateCompletion(formRef.current);
  }, [degreeLevel, loading, submitted]);

  const personalFields = ['name', 'surname', 'email', 'italianLevel'];

  const academicFields = [
    'degreeLevel',
    ...(degreeLevel === 'phd' ? [] : ['course']),
    'courseArea',
    'gpa',
  ];

  const documentFields = ['cvFile', 'spFile'];

  const sections = [
    {
      id: 'personal-details',
      title: t('personalDetails'),
      icon: UserRound,
      fields: personalFields,
    },
    {
      id: 'academic-details',
      title: t('academicDetails'),
      icon: GraduationCap,
      fields: academicFields,
    },
    {
      id: 'documents',
      title: t('documents'),
      icon: Files,
      fields: documentFields,
    },
  ];

  const countCompleted = (fields: string[]) =>
    fields.filter((field) => {
      if (field === 'cvFile') return cvState === 'valid';
      if (field === 'spFile') return spState === 'valid';
      return completedFields.includes(field);
    }).length;

  const allFields = sections.flatMap((section) => section.fields);
  const totalCompleted = countCompleted(allFields);

  const [dirty, setDirty] = useState(false);

  const hasChanges =
    dirty || totalCompleted > 0 || cvState !== 'empty' || spState !== 'empty';

  useEffect(() => {
    if (submitted || (!hasChanges && !loading)) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasChanges, loading, submitted]);

  useEffect(() => {
    if (submitted) {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [submitted]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (loading || submitted) return;

    if (checkingDocuments) {
      setError(t('pdfCheckingSubmit'));
      return;
    }

    if (cvState !== 'valid' || spState !== 'valid') {
      setError(t('pdfInvalid'));
      return;
    }

    const formData = new FormData(e.currentTarget);

    setLoading(true);
    setError(null);

    const submitPromise = fetch('/recruitment/api/applicants', {
      method: 'POST',
      body: formData,
    }).then(async (res) => {
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        let message = t('submitFailed', { status: res.status });

        if (data && typeof data.error === 'string') {
          message = data.error;
        } else if (Array.isArray(data?.error)) {
          message = data.error
            .map((issue: { message?: string }) => issue.message)
            .filter(Boolean)
            .join(' · ');
        }

        throw new Error(message);
      }
    });

    toast.promise(submitPromise, {
      loading: t('toastLoading'),
      success: t('toastSuccess'),
      error: (err) => (err instanceof Error ? err.message : t('networkError')),
    });

    try {
      await submitPromise;
      setSubmitted(true);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : t('networkError'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      lang="it"
      className="light min-h-screen scheme-light bg-slate-900 px-3 py-6 font-sans sm:px-6 sm:py-10"
    >
      <div className="mx-auto max-w-4xl">
        <ApplicationHeader showDescription={!submitted} />

        {submitted ? (
          <ApplicationSuccess />
        ) : (
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            onChange={(event) => {
              setDirty(true);
              updateCompletion(event.currentTarget);
            }}
            className="space-y-4 sm:space-y-5"
          >
            <div className="rounded-xl border border-slate-700 p-4 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium">{t('applicationProgress')}</span>
                <span className="text-slate-300 tabular-nums">
                  {t('completion', {
                    completed: totalCompleted,
                    total: allFields.length,
                  })}
                </span>
              </div>

              <nav
                aria-label={t('applicationProgress')}
                className="mt-4 grid grid-cols-3 gap-3"
              >
                {sections.map((section) => {
                  const completed = countCompleted(section.fields);
                  const total = section.fields.length;

                  return (
                    <a
                      key={section.id}
                      href={`#${section.id}`}
                      className="min-w-0 rounded-md text-center outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-[width] duration-300 motion-reduce:transition-none"
                          style={{ width: `${(completed / total) * 100}%` }}
                        />
                      </div>
                      <span className="mt-2 block text-xs text-slate-200 hover:text-white sm:text-sm">
                        {section.title}
                      </span>
                    </a>
                  );
                })}
              </nav>

              <p className="mt-4 text-xs text-slate-300">{t('requiredHint')}</p>
            </div>

            <ApplicationSection
              id="personal-details"
              number={1}
              title={t('personalDetails')}
              icon={UserRound}
              completed={countCompleted(personalFields)}
              total={personalFields.length}
            >
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                <ApplicationField id="name" label={t('name')}>
                  <ApplicationTextInput
                    id="name"
                    name="name"
                    type="text"
                    autoComplete="given-name"
                    autoCapitalize="words"
                    required
                    disabled={disabled}
                    onValueChange={handleInputValueChange}
                    normalize={suggestNameFormatting}
                  />
                </ApplicationField>

                <ApplicationField id="surname" label={t('surname')}>
                  <ApplicationTextInput
                    id="surname"
                    name="surname"
                    type="text"
                    autoComplete="family-name"
                    autoCapitalize="words"
                    required
                    disabled={disabled}
                    onValueChange={handleInputValueChange}
                    normalize={suggestNameFormatting}
                  />
                </ApplicationField>

                <ApplicationField id="email" label={t('email')}>
                  <ApplicationTextInput
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    disabled={disabled}
                    onValueChange={handleInputValueChange}
                    normalize={(value) => value.trim()}
                  />
                </ApplicationField>

                <ApplicationField id="italianLevel" label={t('italianLevel')}>
                  <select
                    id="italianLevel"
                    name="italianLevel"
                    defaultValue=""
                    required
                    disabled={disabled}
                    className={`${applicationInputClassName} cursor-pointer`}
                  >
                    <option value="">{t('select')}</option>
                    {LANGUAGE_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level === 'native'
                          ? t('nativeLanguage')
                          : level.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </ApplicationField>
              </div>
            </ApplicationSection>

            <ApplicationSection
              id="academic-details"
              number={2}
              title={t('academicDetails')}
              icon={GraduationCap}
              completed={countCompleted(academicFields)}
              total={academicFields.length}
            >
              <div className="space-y-5">
                <fieldset disabled={disabled}>
                  <legend className="mb-2 text-sm font-medium text-slate-700">
                    {t('degreeType')}
                    <span className="ml-1 text-red-600" aria-hidden="true">
                      *
                    </span>
                  </legend>

                  <div className="grid gap-2 sm:grid-cols-3">
                    {degreeLevels.map((level) => (
                      <label key={level} className="relative min-w-0">
                        <input
                          type="radio"
                          name="degreeLevel"
                          value={level}
                          checked={degreeLevel === level}
                          required
                          disabled={disabled}
                          onChange={() => {
                            setDegreeLevel(level);
                          }}
                          className="peer sr-only"
                        />

                        <span className="flex min-h-14 cursor-pointer items-center justify-center rounded-md border border-input px-3 py-3 text-center text-sm font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 peer-checked:border-slate-800 peer-checked:bg-slate-900 peer-checked:text-white peer-checked:hover:border-slate-700 peer-checked:hover:bg-slate-700 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
                          {degreeLabels[level]}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                {degreeLevel === 'phd' ? (
                  <input type="hidden" name="course" value="PhD" />
                ) : (
                  <div>
                    <ApplicationField id="course" label={t('course')}>
                      <select
                        id="course"
                        name="course"
                        key={degreeLevel}
                        defaultValue=""
                        required
                        disabled={disabled || !degreeLevel}
                        className={applicationInputClassName}
                      >
                        <option value="">
                          {degreeLevel ? t('select') : t('selectDegreeFirst')}
                        </option>

                        {degreeLevel &&
                          coursesByDegree[degreeLevel].map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                      </select>
                    </ApplicationField>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3 sm:gap-5">
                  <div className="sm:col-span-2">
                    <ApplicationField id="courseArea" label={t('courseArea')}>
                      <ApplicationTextInput
                        id="courseArea"
                        name="courseArea"
                        type="text"
                        placeholder={t('courseAreaPlaceholder')}
                        required
                        disabled={disabled}
                        onValueChange={handleInputValueChange}
                        normalize={normalizeWhitespace}
                      />
                    </ApplicationField>
                  </div>

                  <ApplicationField
                    id="gpa"
                    label={t('gpa')}
                    hint={t('gpaHint')}
                  >
                    <ApplicationTextInput
                      id="gpa"
                      name="gpa"
                      type="number"
                      min="18"
                      max="30"
                      step="0.01"
                      inputMode="decimal"
                      required
                      disabled={disabled}
                      aria-describedby="gpa-hint"
                      onValueChange={handleInputValueChange}
                    />
                  </ApplicationField>
                </div>
              </div>
            </ApplicationSection>

            <ApplicationSection
              id="documents"
              number={3}
              title={t('documents')}
              icon={Files}
              completed={countCompleted(documentFields)}
              total={documentFields.length}
            >
              <div className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                <ApplicationField
                  id="cvFile"
                  label={t('cv')}
                  hint={t('pdfHint')}
                >
                  <PdfUpload
                    id="cvFile"
                    disabled={disabled}
                    onStateChange={setCvState}
                  />
                </ApplicationField>

                <ApplicationField
                  id="spFile"
                  label={t('studyPath')}
                  hint={t('pdfHint')}
                >
                  <PdfUpload
                    id="spFile"
                    disabled={disabled}
                    onStateChange={setSpState}
                  />
                </ApplicationField>
              </div>
            </ApplicationSection>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
              >
                <p className="font-semibold">{t('failed')}</p>
                <p className="mt-1">
                  {error} {t('tryAgain')}
                </p>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || checkingDocuments}
              className="min-h-12 w-full cursor-pointer bg-white text-slate-900 hover:bg-slate-100 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <LoaderCircle
                    className="size-5 animate-spin motion-reduce:animate-none"
                    aria-hidden="true"
                  />
                  {t('sending')}
                </>
              ) : (
                <>
                  {t('submit')}
                  <ArrowRight className="size-5" aria-hidden="true" />
                </>
              )}
            </Button>

            <p className="px-2 text-center text-xs leading-relaxed text-slate-300">
              {t('privacy')}
            </p>
          </form>
        )}

        {process.env.NODE_ENV === 'development' && !submitted && (
          <div className="mt-6 border-t border-slate-800 pt-4 text-center">
            <Button
              asChild
              variant="link"
              size="sm"
              className="cursor-pointer text-slate-400 hover:text-white"
            >
              <a href="/recruitment/apply/preview">
                <FlaskConical className="size-4" aria-hidden="true" />
                Preview confirmation page
              </a>
            </Button>
          </div>
        )}
      </div>
    </main>
  );
}
