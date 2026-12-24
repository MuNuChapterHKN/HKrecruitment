import { describe, expect, it } from 'vitest';
import { getDocumentLayoutMode } from './layout';

describe('document layout mode', () => {
  it('uses the available container width at the responsive boundaries', () => {
    expect(getDocumentLayoutMode(699)).toBe('narrow');
    expect(getDocumentLayoutMode(700)).toBe('intermediate');
    expect(getDocumentLayoutMode(1199)).toBe('intermediate');
    expect(getDocumentLayoutMode(1200)).toBe('wide');
  });
});
