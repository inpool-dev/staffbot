import { readdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Recursively collects every .js file inside a directory.
 */
export async function loadFiles(directory) {
  const files = [];

  async function walk(current) {
    const entries = await readdir(current, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = join(current, entry.name);

      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (extname(entry.name) === '.js') {
        files.push(fullPath);
      }
    }
  }

  await walk(directory);
  return files;
}

/**
 * Imports a file as ESM and returns its default export.
 */
export async function importFile(file) {
  const module = await import(pathToFileURL(file).href);
  return module.default ?? module;
}
