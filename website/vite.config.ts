import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { createServer, defineConfig, type Plugin, type ViteDevServer } from 'vite';

const root = fileURLToPath(new URL('.', import.meta.url));
const repo = resolve(root, '..');
const { version } = JSON.parse(readFileSync(resolve(repo, 'extension/package.json'), 'utf8')) as { version: string };
const packages = ['chrome', 'edge'].map((browser) => ({
  name: `downloads/my-meet-${browser}.zip`, file: resolve(repo, `extension/dist/my-meet-${browser}-${version}.zip`),
}));
const shared = {
  root, base: './', plugins: [react()], define: { __VERSION__: JSON.stringify(version) },
  server: { fs: { allow: [repo] } },
};

type Renderer = typeof import('./src/entry-server');

/** Renders every page to plain HTML, in development and in the build, so nothing waits for JavaScript. */
function prerender(): Plugin {
  let dev: ViteDevServer | null = null;
  // Pages are rendered at the same time, so they share the promise: a second helper would keep the build from exiting.
  let helper: Promise<ViteDevServer> | null = null;
  const load = async () => {
    const server = dev ?? (await (helper ??= createServer({
      ...shared, configFile: false, appType: 'custom', server: { ...shared.server, middlewareMode: true, ws: false }, logLevel: 'error',
    })));
    return (await server.ssrLoadModule('/src/entry-server.tsx')) as Renderer;
  };
  return {
    name: 'my-meet-prerender',
    configureServer(server) {
      dev = server;
      server.middlewares.use((request, response, next) => {
        const found = packages.find((p) => request.url === `/${p.name}` && existsSync(p.file));
        if (found) response.end(readFileSync(found.file));
        else next();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, { path }) {
        const { render } = await load();
        const { head, body } = render(path.split('/').pop() || 'index.html');
        return html.replace('<!--head-->', () => head).replace('<!--body-->', () => body);
      },
    },
    async generateBundle() {
      const { extraFiles } = await load();
      for (const [fileName, source] of Object.entries(extraFiles())) this.emitFile({ type: 'asset', fileName, source });
      for (const { name, file } of packages) {
        if (!existsSync(file)) this.error(`${file} is missing. Run "npm run package" first: the site offers it as a download.`);
        this.emitFile({ type: 'asset', fileName: name, source: readFileSync(file) });
      }
    },
    async closeBundle() {
      await (await helper)?.close();
    },
  };
}

export default defineConfig({
  ...shared,
  plugins: [...shared.plugins, prerender()],
  build: {
    outDir: 'dist', emptyOutDir: true, target: 'es2022', modulePreload: { polyfill: false },
    rollupOptions: { input: ['index', 'docs', 'privacy', 'terms', '404'].map((p) => resolve(root, `${p}.html`)) },
  },
});
