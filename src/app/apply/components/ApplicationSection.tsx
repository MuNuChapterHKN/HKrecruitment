import type { ReactNode } from 'react';
import { Check, type LucideIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export function ApplicationSection({
  id,
  number,
  title,
  icon: Icon,
  completed,
  total,
  children,
}: {
  id: string;
  number: number;
  title: string;
  icon: LucideIcon;
  completed: number;
  total: number;
  children: ReactNode;
}) {
  const complete = completed === total;

  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="scroll-mt-6">
      <Card className="gap-0 rounded-xl py-0 shadow-sm">
        <CardHeader className="border-b px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            {complete ? (
              <Check
                className="size-5 shrink-0 text-emerald-600"
                aria-hidden="true"
              />
            ) : (
              <Icon
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
            )}

            <CardTitle className="min-w-0 flex-1 text-base sm:text-lg">
              <h2 id={`${id}-heading`}>
                {number}. {title}
              </h2>
            </CardTitle>

            <span
              className={`shrink-0 text-xs tabular-nums ${
                complete
                  ? 'font-medium text-emerald-600'
                  : 'text-muted-foreground'
              }`}
            >
              {completed}/{total}
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-6">{children}</CardContent>
      </Card>
    </section>
  );
}
