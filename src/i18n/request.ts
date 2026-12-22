import { getRequestConfig } from 'next-intl/server';
import messages from '../../messages/en.json';
import { formats } from './formats';

import { pseudoLocalize } from './pseudo';

export default getRequestConfig(async () => ({
  locale: 'en',
  formats,
  messages:
    process.env.NODE_ENV === 'development' && process.env.I18N_PSEUDO === '1'
      ? pseudoLocalize(messages)
      : messages,
}));
