'use client';

import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import {
  IntegrationStatusIndicator,
  type IntegrationStatus,
} from './IntegrationSection';

export function IntegrationResource({
  title,
  description,
  status,
  statusLabel,
  children,
}: {
  title: ReactNode;
  description?: ReactNode;
  status: IntegrationStatus;
  statusLabel: string;
  children: ReactNode;
}) {
  return (
    <details className="group/resource rounded-md border">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-md p-3 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <div className="min-w-0 flex-1">
          <div className="break-words text-sm font-medium">{title}</div>

          {description && (
            <div className="mt-1 break-words text-xs text-muted-foreground">
              {description}
            </div>
          )}
        </div>

        <IntegrationStatusIndicator status={status} label={statusLabel} />

        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-open/resource:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="space-y-3 border-t p-3">{children}</div>
    </details>
  );
}
