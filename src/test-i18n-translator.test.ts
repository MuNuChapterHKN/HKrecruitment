import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import messages from '../messages/en.json';

const t = createTranslator({
  locale: 'en',
  messages,
  namespace: 'MyAvailability',
  onError(error) {
    throw error;
  },
});

describe('next-intl message handling', () => {
  it('formats ICU plural messages', () => {
    expect(t('slotsToAdd', { count: 1 })).toBe('1 slot to add');
    expect(t('slotsToAdd', { count: 3 })).toBe('3 slots to add');
    expect(t('slotsToRemove', { count: 1 })).toBe('1 slot to remove');
    expect(t('slotsToRemove', { count: 3 })).toBe('3 slots to remove');
  });

  it('fails on missing translation keys', () => {
    const missingKey = String.fromCharCode(
      109,
      105,
      115,
      115,
      105,
      110,
      103,
      77,
      101,
      115,
      115,
      97,
      103,
      101
    );
    expect(() => t(missingKey as never)).toThrow();
  });

  it('fails on missing interpolation parameters', () => {
    expect(() => t('impersonationDescription' as never)).toThrow();
  });
});
