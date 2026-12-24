// @vitest-environment jsdom

import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCurrentTime } from './use-current-time';

describe('useCurrentTime', () => {
  const initialTime = new Date('2026-12-24T12:00:00Z');
  const roots = new Map<Root, HTMLDivElement>();

  function Clock() {
    const now = useCurrentTime();
    return createElement('span', null, now ?? 'unavailable');
  }

  function mountClock() {
    const container = document.createElement('div');
    document.body.appendChild(container);

    const root = createRoot(container);
    roots.set(root, container);

    act(() => {
      root.render(createElement(Clock));
    });

    return { root, container };
  }

  function unmountClock(root: Root) {
    act(() => {
      root.unmount();
    });

    roots.get(root)?.remove();
    roots.delete(root);
  }

  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    vi.setSystemTime(initialTime);
  });

  afterEach(() => {
    for (const root of roots.keys()) {
      unmountClock(root);
    }

    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('initializes with the current time', () => {
    const { container } = mountClock();

    expect(container.textContent).toBe(String(initialTime.getTime()));
  });

  it('updates every 30 seconds', () => {
    const { container } = mountClock();

    act(() => {
      vi.advanceTimersByTime(29_999);
    });

    expect(container.textContent).toBe(String(initialTime.getTime()));

    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(container.textContent).toBe(String(initialTime.getTime() + 30_000));
  });

  it('shares one timer between multiple subscribers', () => {
    const first = mountClock();
    const second = mountClock();

    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(first.container.textContent).toBe(second.container.textContent);

    expect(first.container.textContent).toBe(
      String(initialTime.getTime() + 30_000)
    );
  });

  it('keeps the timer while subscribers remain', () => {
    const first = mountClock();
    const second = mountClock();

    unmountClock(first.root);

    expect(vi.getTimerCount()).toBe(1);

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(second.container.textContent).toBe(
      String(initialTime.getTime() + 30_000)
    );
  });

  it('stops the timer when the last subscriber unmounts', () => {
    const { root } = mountClock();

    expect(vi.getTimerCount()).toBe(1);

    unmountClock(root);

    expect(vi.getTimerCount()).toBe(0);
  });

  it('restarts with a fresh timestamp after all subscribers unmount', () => {
    const first = mountClock();

    unmountClock(first.root);

    vi.advanceTimersByTime(120_000);

    const second = mountClock();

    expect(second.container.textContent).toBe(
      String(initialTime.getTime() + 120_000)
    );

    expect(vi.getTimerCount()).toBe(1);
  });
});
