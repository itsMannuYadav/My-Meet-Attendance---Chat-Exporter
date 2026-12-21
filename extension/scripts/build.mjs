/** Builds the extension for Chrome and Edge into dist/<browser>. With --zip, also makes store packages. */
import { cp, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { zipFolder } from './zip.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const chrome = resolve(dist, 'chrome');
const page = (name) => resolve(root, `src/${name}/index.html`);
const shared = { root, configFile: false, logLevel: 'warn', publicDir: false };

await rm(dist, { recursive: true, force: true });
await Promise.all([
  build({
    ...shared,
    publicDir: resolve(root, 'public'),
    plugins: [react()],
    build: {
      outDir: chrome, emptyOutDir: false, target: 'chrome116', modulePreload: { polyfill: false },
      rollupOptions: {
        input: { sidepanel: page('sidepanel'), popup: page('popup'), options: page('options'), onboarding: page('onboarding') },
      },
    },
  }),
  // Content scripts cannot use import, and the worker is simplest as one file too.
  ...[['content/index.ts', 'content.js', 'iife'], ['background/service-worker.ts', 'service-worker.js', 'es']].map(([entry, file, format]) =>
    build({
      ...shared,
      build: {
        outDir: chrome, emptyOutDir: false, target: 'chrome116',
        lib: { entry: resolve(root, 'src', entry), formats: [format], name: 'MyMeet', fileName: () => file },
      },
    })),
]);

const manifest = JSON.parse(await readFile(resolve(root, 'src/manifest.json'), 'utf8'));
const { version } = JSON.parse(await readFile(resolve(root, 'package.json'), 'utf8'));
manifest.version = version;
await writeFile(resolve(chrome, 'manifest.json'), JSON.stringify(manifest, null, 2));

// Same code, separate package: each store gets its own upload, and Edge can diverge later if it has to.
await cp(chrome, resolve(dist, 'edge'), { recursive: true });

if (process.argv.includes('--zip')) {
  for (const target of ['chrome', 'edge']) {
    const file = resolve(dist, `my-meet-${target}-${version}.zip`);
    await writeFile(file, await zipFolder(resolve(dist, target)));
    console.log('Packaged', file);
  }
}
console.log('Built dist/chrome and dist/edge');
