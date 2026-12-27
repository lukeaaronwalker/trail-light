// Builds the app into dist/ with relative addresses, so it works from any folder of a site, and
// gives the service worker the list of files and their hash, which is the app's version.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

function offlineFiles(): Plugin {
  let out = 'dist';
  return {
    name: 'offline-files',
    apply: 'build',
    configResolved(config) {
      out = join(config.root, config.build.outDir);
    },
    closeBundle() {
      const files = readdirSync(out, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(out, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
        .sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(readFileSync(join(out, file)));
      const version = hash.digest('hex').slice(0, 8);
      const rewrite = (file: string, change: (text: string) => string) =>
        writeFileSync(join(out, file), change(readFileSync(join(out, file), 'utf8')));
      // The page knows which version it is, and the worker what that version is made of.
      rewrite('index.html', (html) => html.replace('name="version" content=""', `name="version" content="${version}"`));
      // './' is the page itself, as the app is opened.
      const list = ['./', ...files.filter((file) => file !== 'sw.js' && file !== 'index.html')];
      rewrite('sw.js', (code) => `const __BUILD__=${JSON.stringify({ version, files: list })};\n${code}`);
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offlineFiles()],
  build: {
    rolldownOptions: {
      input: { index: 'index.html', sw: 'src/sw.ts' },
      output: { entryFileNames: (chunk) => (chunk.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
  test: { exclude: ['**/node_modules/**', '**/*.spec.ts'] }, // *.spec.ts is Playwright's
});
