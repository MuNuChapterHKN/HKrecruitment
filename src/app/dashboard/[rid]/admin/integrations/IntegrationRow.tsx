import type { ReactNode } from 'react';

export function IntegrationRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <div className="text-sm font-medium">{label}</div>

        {description && (
          <div className="break-all text-xs text-muted-foreground">
            {description}
          </div>
        )}
      </div>

      <div className="min-w-0 break-all text-right text-sm">{children}</div>
    </div>
  );
}
