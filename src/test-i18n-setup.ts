import { vi } from 'vitest';
import { createTranslator } from 'next-intl';
import messages from '../messages/en.json';

vi.mock('next-intl/server', async () => {
  const actual =
    await vi.importActual<typeof import('next-intl/server')>(
      'next-intl/server'
    );
  return {
    ...actual,
    getTranslations: async (
      namespaceOrOptions?: string | { locale?: string; namespace?: string }
    ) => {
      const namespace =
        typeof namespaceOrOptions === 'string'
          ? namespaceOrOptions
          : namespaceOrOptions?.namespace;
      return createTranslator({
        locale:
          typeof namespaceOrOptions === 'object' && namespaceOrOptions?.locale
            ? (namespaceOrOptions.locale as 'en')
            : 'en',
        messages,
        ...(namespace ? { namespace: namespace as never } : {}),
        onError(error) {
          throw error;
        },
      });
    },
  };
});
