'use client';

import { useRef, useState, type ComponentProps } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { CircleAlert, Sparkles } from 'lucide-react';
import { Input } from '@/components/ui/input';

type Props = Omit<ComponentProps<'input'>, 'onChange'> & {
  normalize?: (value: string) => string;
  onValueChange: (input: HTMLInputElement) => void;
};

export function ApplicationTextInput({
  normalize,
  onValueChange,
  onBlur,
  className,
  ...props
}: Props) {
  const t = useTranslations('Apply');
  const inputRef = useRef<HTMLInputElement>(null);

  const [suggestion, setSuggestion] = useState('');
  const [error, setError] = useState('');
  const [touched, setTouched] = useState(false);

  function validate(input: HTMLInputElement) {
    let message = '';

    input.setCustomValidity('');

    if (input.validity.badInput) {
      message = t('invalidGpa');
    } else if (input.required && !input.value.trim()) {
      message = t('requiredField');
    } else if (input.validity.typeMismatch && input.type === 'email') {
      message = t('invalidEmail');
    } else if (input.type === 'number' && !input.validity.valid) {
      message = t('invalidGpa');
    } else if (!input.validity.valid) {
      message = input.validationMessage;
    }

    input.setCustomValidity(message);
    setError(message);

    return !message;
  }

  const visibleError = touched ? error : '';
  const errorId = `${props.id}-error`;

  const describedBy = [
    props['aria-describedby'],
    visibleError ? errorId : undefined,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-2">
      <Input
        {...props}
        ref={inputRef}
        aria-invalid={Boolean(visibleError)}
        aria-describedby={describedBy || undefined}
        className={`min-h-11 text-base md:text-base ${
          visibleError
            ? 'border-red-400 focus:border-red-500 focus:ring-red-100'
            : ''
        } ${className ?? ''}`}
        onChange={(event) => {
          const input = event.currentTarget;

          validate(input);
          setSuggestion('');
          onValueChange(input);
        }}
        onBlur={(event) => {
          const input = event.currentTarget;
          const valid = validate(input);

          setTouched(true);
          onValueChange(input);

          if (valid && normalize) {
            const nextValue = normalize(input.value);

            setSuggestion(nextValue !== input.value ? nextValue : '');
          }

          onBlur?.(event);
        }}
        onInvalid={(event) => {
          validate(event.currentTarget);
          setTouched(true);
          props.onInvalid?.(event);
        }}
      />

      {visibleError && !props.disabled && (
        <p
          id={errorId}
          className="flex items-start gap-1.5 text-xs text-red-700"
        >
          <CircleAlert
            className="mt-0.5 size-3.5 shrink-0"
            aria-hidden="true"
          />
          {visibleError}
        </p>
      )}

      {suggestion && !visibleError && !props.disabled && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600 animate-in fade-in duration-200 motion-reduce:animate-none">
          <Sparkles className="size-3.5 shrink-0" aria-hidden="true" />

          <p className="min-w-0 flex-1 wrap-anywhere">
            {t('formattingSuggestion', { value: suggestion })}
          </p>

          <Button
            type="button"
            onClick={() => {
              const input = inputRef.current;

              if (!input) return;

              input.value = suggestion;
              validate(input);
              setSuggestion('');
              onValueChange(input);
              input.focus();
            }}
            variant="ghost"
            size="sm"
            className="cursor-pointer"
          >
            {t('applyFormatting')}
          </Button>
        </div>
      )}
    </div>
  );
}
