'use client';

import {
  createContext,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { runAllPassiveHealthChecks } from '@/lib/actions/health';
import type { HealthCheckId, HealthCheckResult } from '@/lib/health/types';

type HealthCheckContextValue = {
  results: Partial<Record<HealthCheckId, HealthCheckResult>>;
  checking: boolean;
  requestFailed: boolean;
  completedAt: string | null;
  durationMs: number | null;
  runAll: () => Promise<void>;
  expansionCommand: { open: boolean } | null;
  setAllExpanded: (open: boolean) => void;
};

const HealthCheckContext = createContext<HealthCheckContextValue | null>(null);

export function HealthCheckProvider({ children }: { children: ReactNode }) {
  const [results, setResults] = useState<
    Partial<Record<HealthCheckId, HealthCheckResult>>
  >({});

  const [checking, setChecking] = useState(false);
  const [requestFailed, setRequestFailed] = useState(false);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [durationMs, setDurationMs] = useState<number | null>(null);

  const running = useRef(false);

  const [expansionCommand, setExpansionCommand] = useState<{
    open: boolean;
  } | null>(null);

  function setAllExpanded(open: boolean) {
    setExpansionCommand({ open });
  }

  async function runAll() {
    if (running.current) return;

    running.current = true;
    setChecking(true);
    setRequestFailed(false);
    setResults({});
    setCompletedAt(null);
    setDurationMs(null);

    const startedAt = performance.now();

    try {
      const checks = await runAllPassiveHealthChecks();

      const nextResults: Partial<Record<HealthCheckId, HealthCheckResult>> = {};

      for (const result of checks) {
        nextResults[result.id] = result;
      }

      setResults(nextResults);
      setCompletedAt(new Date().toISOString());
      setDurationMs(Math.round(performance.now() - startedAt));
    } catch {
      setRequestFailed(true);
    } finally {
      running.current = false;
      setChecking(false);
    }
  }

  return (
    <HealthCheckContext.Provider
      value={{
        results,
        checking,
        requestFailed,
        completedAt,
        durationMs,
        runAll,
        expansionCommand,
        setAllExpanded,
      }}
    >
      {children}
    </HealthCheckContext.Provider>
  );
}

export function useHealthChecks() {
  const context = useContext(HealthCheckContext);

  if (!context) {
    throw new Error('HealthCheckProvider is missing');
  }

  return context;
}
