'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useHealthChecks } from './HealthCheckProvider';
import {
  ChevronDown,
  CircleCheck,
  CircleHelp,
  CircleX,
  TriangleAlert,
  FlaskConical,
  MinusCircle,
  Settings2,
} from 'lucide-react';

export type IntegrationStatus =
  | 'configured'
  | 'not-configured'
  | 'healthy'
  | 'degraded'
  | 'unhealthy'
  | 'unknown'
  | 'simulated'
  | 'disabled';

const statusStyles = {
  configured: {
    icon: Settings2,
    className: 'text-muted-foreground',
  },
  'not-configured': {
    icon: CircleHelp,
    className: 'text-muted-foreground',
  },
  healthy: {
    icon: CircleCheck,
    className: 'text-emerald-600 dark:text-emerald-400',
  },
  degraded: {
    icon: TriangleAlert,
    className: 'text-amber-600 dark:text-amber-400',
  },
  unhealthy: {
    icon: CircleX,
    className: 'text-red-600 dark:text-red-400',
  },
  unknown: {
    icon: CircleHelp,
    className: 'text-muted-foreground',
  },
  simulated: {
    icon: FlaskConical,
    className: 'text-muted-foreground',
  },
  disabled: {
    icon: MinusCircle,
    className: 'text-muted-foreground',
  },
} as const;

export function IntegrationStatusIndicator({
  status,
  label,
}: {
  status: IntegrationStatus;
  label: string;
}) {
  const { icon: Icon, className } = statusStyles[status];

  return (
    <span className="flex items-center gap-2 text-sm">
      <span className={className}>
        <Icon className="size-5 shrink-0" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </span>
  );
}

export function IntegrationSection({
  title,
  icon,
  status,
  statusLabel,
  children,
}: {
  title: string;
  icon: ReactNode;
  status: IntegrationStatus;
  statusLabel: string;
  children: ReactNode;
}) {
  const { expansionCommand } = useHealthChecks();
  const detailsRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (expansionCommand && detailsRef.current) {
      detailsRef.current.open = expansionCommand.open;
    }
  }, [expansionCommand]);

  return (
    <details
      ref={detailsRef}
      className="group rounded-lg border bg-card text-card-foreground"
    >
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 rounded-lg p-4 hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        <span className="text-muted-foreground">{icon}</span>

        <h2 className="flex-1 font-medium">{title}</h2>

        <IntegrationStatusIndicator status={status} label={statusLabel} />

        <ChevronDown
          className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>

      <div className="space-y-3 border-t p-4">{children}</div>
    </details>
  );
}
