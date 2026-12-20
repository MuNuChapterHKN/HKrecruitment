'use client';

import { createContext, useContext, useState } from 'react';
import type { TimeslotRange } from '@/lib/timeslotRange';

type TimeslotRangeDraft = {
  values: TimeslotRange;
  isEditing: boolean;
};

type TimeslotFocusContextValue = {
  focusedTimeslotId: string | null;
  focusTimeslot: (timeslotId: string) => void;
  getRangeDraft: (rid: string) => TimeslotRangeDraft | undefined;
  saveRangeDraft: (rid: string, draft: TimeslotRangeDraft) => void;
  clearRangeDraft: (rid: string) => void;
};

const TimeslotFocusContext = createContext<TimeslotFocusContextValue | null>(
  null
);

export function TimeslotFocusProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [focusedTimeslotId, setFocusedTimeslotId] = useState<string | null>(
    null
  );
  const [rangeDrafts, setRangeDrafts] = useState<
    Record<string, TimeslotRangeDraft>
  >({});

  return (
    <TimeslotFocusContext.Provider
      value={{
        focusedTimeslotId,
        focusTimeslot: setFocusedTimeslotId,
        getRangeDraft: (rid) => rangeDrafts[rid],
        saveRangeDraft: (rid, draft) =>
          setRangeDrafts((current) => ({ ...current, [rid]: draft })),
        clearRangeDraft: (rid) =>
          setRangeDrafts((current) => {
            const next = { ...current };
            delete next[rid];
            return next;
          }),
      }}
    >
      {children}
    </TimeslotFocusContext.Provider>
  );
}

export function useTimeslotFocus() {
  const context = useContext(TimeslotFocusContext);
  if (!context) {
    throw new Error('useTimeslotFocus must be used within its provider.');
  }
  return context;
}
