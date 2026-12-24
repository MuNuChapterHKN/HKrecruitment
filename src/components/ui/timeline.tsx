import * as React from 'react';

import { cn } from '@/lib/utils';

function Timeline({ className, ...props }: React.ComponentProps<'ol'>) {
  return (
    <ol
      data-slot="timeline"
      className={cn('flex flex-col', className)}
      {...props}
    />
  );
}

function TimelineItem({ className, ...props }: React.ComponentProps<'li'>) {
  return (
    <li
      data-slot="timeline-item"
      className={cn(
        'relative grid grid-cols-[2rem_minmax(0,1fr)] items-start gap-3 pb-6 last:pb-0',
        'before:absolute before:top-4 before:bottom-0 before:left-4 before:w-px before:-translate-x-1/2 before:bg-border',
        'last:before:hidden',
        className
      )}
      {...props}
    />
  );
}

function TimelineIndicator({
  className,
  children,
  ...props
}: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="timeline-indicator"
      aria-hidden="true"
      className={cn(
        'relative z-10 flex size-8 items-center justify-center rounded-full border bg-background text-muted-foreground',
        '[&>svg]:size-4',
        className
      )}
      {...props}
    >
      {children ?? <span className="size-2 rounded-full bg-current" />}
    </div>
  );
}

function TimelineContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="timeline-content"
      className={cn('min-w-0', className)}
      {...props}
    />
  );
}

export { Timeline, TimelineItem, TimelineIndicator, TimelineContent };
