import { readdir } from 'node:fs/promises';
import { join } from 'node:path';

export async function findStudyPathFiles(directory: string): Promise<string[]> {
  const files: string[] = [];

  const entries = await readdir(directory, {
    withFileTypes: true,
  });

  for (const entry of entries) {
    const path = join(directory, entry.name);

    if (entry.isDirectory()) {
      files.push(...(await findStudyPathFiles(path)));
    } else if (entry.isFile() && entry.name.toLowerCase() === 'studypath.pdf') {
      files.push(path);
    }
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
