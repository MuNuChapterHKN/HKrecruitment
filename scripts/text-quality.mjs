import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, lstatSync } from 'node:fs';
import { extname, basename, relative, resolve } from 'node:path';
import { TextDecoder } from 'node:util';

const mode = process.argv[2];
const args = process.argv.slice(3);

if (!['--check', '--fix'].includes(mode)) {
  console.error('Usage: text-quality.mjs --check|--fix [files...]');
  process.exit(1);
}

const extensions = new Set([
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.mjs',
  '.cjs',
  '.json',
  '.css',
  '.md',
  '.yml',
  '.yaml',
  '.sh',
  '.html',
]);

const filenames = new Set([
  '.editorconfig',
  '.gitattributes',
  '.gitignore',
  '.dockerignore',
  '.prettierrc',
  '.env.example',
  'Dockerfile',
  'pre-commit',
  'pre-push',
]);

function isSupported(file) {
  const name = relative(process.cwd(), resolve(file)).replaceAll('\\', '/');

  if (
    name.startsWith('../') ||
    name.startsWith('drizzle/') ||
    name === 'pnpm-lock.yaml'
  ) {
    return false;
  }

  return extensions.has(extname(name)) || filenames.has(basename(name));
}

const files = args.length
  ? args
  : mode === '--check'
    ? execFileSync('git', ['ls-files', '-z'], {
        encoding: 'utf8',
      })
        .split('\0')
        .filter(Boolean)
    : [];

const decoder = new TextDecoder('utf-8', {
  fatal: true,
  ignoreBOM: true,
});

let checked = 0;
let fixed = 0;
let errors = 0;

for (const file of files) {
  if (!isSupported(file)) continue;

  try {
    if (!lstatSync(file).isFile()) continue;

    const original = readFileSync(file);
    const text = decoder.decode(original);

    if (text.includes('\0')) {
      throw new Error('Unexpected null byte in text file');
    }

    let normalized = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');

    if (normalized && !normalized.endsWith('\n')) {
      normalized += '\n';
    }

    checked++;

    if (text === normalized) continue;

    if (mode === '--fix') {
      writeFileSync(file, normalized, 'utf8');
      console.log(`[fixed] ${file}`);
      fixed++;
    } else {
      console.error(`[invalid] ${file}`);
      errors++;
    }
  } catch (error) {
    console.error(`[error] ${file}: ${error.message}`);
    errors++;
  }
}

console.log(
  `Text quality: ${checked} checked, ${fixed} fixed, ${errors} errors.`
);

if (errors > 0) process.exitCode = 1;
