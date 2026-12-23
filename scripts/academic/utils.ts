import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export type StudyPathVersion = 'original' | 'latest' | 'all';

const studyPathPattern =
  /^studypath(?:_(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}))?\.pdf$/i;

export async function findStudyPathFiles(
  directory: string,
  version: StudyPathVersion = 'original'
): Promise<string[]> {
  const files: string[] = [];
  const localFiles: { path: string; timestamp: string }[] = [];

  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await findStudyPathFiles(path, version)));
      continue;
    }

    if (!entry.isFile()) continue;

    const match = studyPathPattern.exec(entry.name);
    if (!match) continue;

    localFiles.push({
      path,
      timestamp: match[1] ?? '',
    });
  }

  if (version === 'all') {
    files.push(...localFiles.map((file) => file.path));
  } else if (version === 'latest') {
    localFiles.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    if (localFiles.length > 0) {
      files.push(localFiles[0].path);
    }
  } else {
    files.push(
      ...localFiles.filter((file) => !file.timestamp).map((file) => file.path)
    );
  }

  return files.sort();
}

export function silenceConsole(): () => void {
  const original = {
    log: console.log,
    warn: console.warn,
    error: console.error,
    info: console.info,
    debug: console.debug,
  };

  console.log = () => {};
  console.warn = () => {};
  console.error = () => {};
  console.info = () => {};
  console.debug = () => {};

  return () => {
    Object.assign(console, original);
  };
}

export function isStudyPathVersion(value: string): value is StudyPathVersion {
  return value === 'original' || value === 'latest' || value === 'all';
}

export function increment(counts: Record<string, number>, key: string): void {
  counts[key] = (counts[key] ?? 0) + 1;
}

export async function withSilentConsole<T>(
  operation: () => Promise<T>
): Promise<T> {
  const restore = silenceConsole();

  try {
    return await operation();
  } finally {
    restore();
  }
}
