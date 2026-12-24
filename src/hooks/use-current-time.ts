'use client';

import { useSyncExternalStore } from 'react';

const UPDATE_INTERVAL = 30_000;

const listeners = new Set<() => void>();

let currentTime: number | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

function updateTime() {
  currentTime = Date.now();

  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);

  if (timer === null) {
    currentTime = Date.now();
    timer = setInterval(updateTime, UPDATE_INTERVAL);
  }

  return () => {
    listeners.delete(listener);

    if (listeners.size === 0 && timer !== null) {
      clearInterval(timer);
      timer = null;
      currentTime = null;
    }
  };
}

function getSnapshot() {
  return currentTime;
}

function getServerSnapshot() {
  return null;
}

export function useCurrentTime(): number | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
