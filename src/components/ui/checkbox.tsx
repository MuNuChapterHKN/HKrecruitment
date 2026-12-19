'use client';

import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { CheckIcon, LoaderCircle } from 'lucide-react';

import { cn } from '@/lib/utils';

function Checkbox({
  className,
  loading = false,
  disabled,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root> & {
  loading?: boolean;
}) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      data-loading={loading || undefined}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      className={cn(
        'peer relative border-input dark:bg-input/30 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground dark:data-[state=checked]:bg-primary data-[state=checked]:border-primary focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive size-4 shrink-0 rounded-[4px] border shadow-xs transition-shadow outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50 data-[loading=true]:opacity-100',
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className={cn(
          'grid place-content-center text-current transition-none',
          loading && 'invisible'
        )}
      >
        <CheckIcon className="size-3.5" />
      </CheckboxPrimitive.Indicator>
      {loading && (
        <LoaderCircle
          className="absolute inset-0 m-auto size-3 animate-spin text-current"
          aria-hidden="true"
        />
      )}
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
