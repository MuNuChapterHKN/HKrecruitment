import { describe, expect, it } from 'vitest';
import { createTranslator } from 'next-intl';
import { parse } from '@formatjs/icu-messageformat-parser';
import messages from '../../messages/en.json';
import { pseudoLocalize } from './pseudo';

describe('Pseudo-localization', () => {
  it('wraps plain messages', () => {
    expect(pseudoLocalize('Candidates')).toBe('⟦Candidates⟧');
  });

  it('preserves nested dictionary structure', () => {
    expect(
      pseudoLocalize({
        Sidebar: { candidates: 'Candidates' },
        Common: { cancel: 'Cancel' },
      })
    ).toEqual({
      Sidebar: { candidates: '⟦Candidates⟧' },
      Common: { cancel: '⟦Cancel⟧' },
    });
  });

  it('does not mutate the source dictionary', () => {
    const source = { label: 'Candidates' };
    const transformed = pseudoLocalize(source);

    expect(source.label).toBe('Candidates');
    expect(transformed.label).toBe('⟦Candidates⟧');
    expect(transformed).not.toBe(source);
  });

  const t = createTranslator({
    locale: 'en',
    messages: pseudoLocalize(messages),
    onError(error) {
      throw error;
    },
  });

  it('preserves interpolation', () => {
    expect(t('QrScanner.page', { page: 3 })).toBe('⟦Page 3⟧');
  });

  it('preserves singular ICU pluralization', () => {
    expect(t('MyAvailability.slotsToAdd', { count: 1 })).toBe(
      '⟦1 slot to add⟧'
    );
  });

  it('preserves plural ICU pluralization', () => {
    expect(t('MyAvailability.slotsToAdd', { count: 3 })).toBe(
      '⟦3 slots to add⟧'
    );
  });

  it('preserves rich-text markup', () => {
    expect(
      t.markup('MyAvailability.impersonationDescription', {
        name: 'Andrea',
        user: (chunks) => `<strong>${chunks}</strong>`,
      })
    ).toBe(
      '⟦You are viewing and editing the availability of <strong>Andrea</strong>. Changes will be saved to their account.⟧'
    );
  });

  it('preserves ICU syntax throughout the dictionary', () => {
    function validate(value: unknown): void {
      if (typeof value === 'string') {
        parse(value);
      } else if (value !== null && typeof value === 'object') {
        Object.values(value).forEach(validate);
      }
    }

    expect(() => validate(pseudoLocalize(messages))).not.toThrow();
  });
});
