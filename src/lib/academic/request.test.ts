import { describe, expect, it } from 'vitest';
import { isActiveAnalysisRequest } from './request';

describe('academic analysis request lifecycle', () => {
  it('accepts only the active, non-aborted request for the current document', () => {
    const active = new AbortController();
    const stale = new AbortController();

    expect(
      isActiveAnalysisRequest(active, active, 'app:file-a', 'app:file-a')
    ).toBe(true);
    expect(
      isActiveAnalysisRequest(stale, active, 'app:file-a', 'app:file-a')
    ).toBe(false);
    expect(
      isActiveAnalysisRequest(active, active, 'app:file-a', 'app:file-b')
    ).toBe(false);

    active.abort();
    expect(
      isActiveAnalysisRequest(active, active, 'app:file-a', 'app:file-a')
    ).toBe(false);
  });
});
