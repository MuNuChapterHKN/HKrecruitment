import { dirname } from 'path';
import { fileURLToPath } from 'url';
import { FlatCompat } from '@eslint/eslintrc';
import prettier from 'eslint-config-prettier/flat';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

const eslintConfig = [
  ...compat.extends('next/core-web-vitals', 'next/typescript'),
  prettier,
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'build/**',
      'next-env.d.ts',
    ],
    rules: {
      '@typescript-eslint/no-explicit-any': 'warn',
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'node:child_process',
              importNames: ['exec', 'execSync'],
              message:
                'Use execFile, execFileSync or spawn without a shell for cross-platform compatibility.',
            },
            {
              name: 'child_process',
              importNames: ['exec', 'execSync'],
              message:
                'Use execFile, execFileSync or spawn without a shell for cross-platform compatibility.',
            },
            {
              name: 'next/font/google',
              message:
                'Use local fonts instead. Remote font downloads make production builds unreliable.',
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
