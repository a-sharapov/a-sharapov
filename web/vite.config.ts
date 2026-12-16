import type { IncomingMessage, ServerResponse } from 'node:http';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig, type Plugin } from 'vite';

var _EMPTY = '\0eile-empty-css';

var _CORE = [
  '/node_modules/svelte/',
  '/node_modules/esm-env/',
  '/src/lib/common/',
  '/src/lib/i18n/',
  '/src/lib/components/',
  '/src/client/router.svelte.ts',
  '/src/client/navigation.ts',
];

var _OWN = [
  '/src/lib/components/@Viewer/',
  '/src/lib/components/@UX/SceneChoice/',
  '/src/lib/components/@UX/Sound/mixer.ts',
  '/src/lib/components/@UX/Sound/voices.ts',
  '/src/lib/components/@UX/Sound/samples.ts',
  '/src/lib/components/@UX/SceneLoader/SceneLoaderExtras.svelte',
];

var _EILE = process.env.EILE_URL ?? 'http://127.0.0.1:5704';

var _OWN_PATHS = /^\/(@|src\/|node_modules\/|__vite)/;

var _SHELL =
  /<script type="module" src="\/_cms\/scripts\/shell\.[^"]+"><\/script>/;

var _DEV_SHELL = [
  '<script type="module" src="/@vite/client"></script>',
  '<script type="module" src="/src/client/main.svelte.ts"></script>',
].join('');

var _DROPPED = new Set([
  'connection',
  'content-encoding',
  'content-length',
  'keep-alive',
  'set-cookie',
  'transfer-encoding',
]);

var coreChunk = (id: string): string | null =>
  _CORE.some((part) => id.includes(part)) &&
  !_OWN.some((part) => id.includes(part))
    ? 'core'
    : null;

var stripCss = (): Plugin => ({
  name: 'eile-strip-css',
  enforce: 'pre',
  resolveId: (id) => (id.endsWith('.css') ? _EMPTY : null),
  load: (id) => (id === _EMPTY ? 'export {};' : null),
});

var _requestBody = (
  request: IncomingMessage
): Promise<Uint8Array<ArrayBuffer> | undefined> =>
  request.method === 'GET' || request.method === 'HEAD'
    ? Promise.resolve(undefined)
    : Array.fromAsync(request as AsyncIterable<Buffer>).then((chunks) =>
        Uint8Array.from(Buffer.concat(chunks))
      );

var _requestHeaders = (request: IncomingMessage): Headers =>
  ((headers) => (headers.delete('accept-encoding'), headers))(
    new Headers(
      Object.entries(request.headers).flatMap(({ 0: name, 1: value }) =>
        [value ?? []].flat().map((one): [string, string] => [name, one])
      )
    )
  );

var _responseBody = (response: Response): Promise<Buffer | string> =>
  (response.headers.get('content-type') ?? '').startsWith('text/html')
    ? response.text().then((html) => html.replace(_SHELL, _DEV_SHELL))
    : response.arrayBuffer().then((buffer) => Buffer.from(buffer));

var _send = (
  target: ServerResponse,
  response: Response,
  body: Buffer | string
): void =>
  void ((target.statusCode = response.status),
  response.headers.forEach(
    (value, name) => void (_DROPPED.has(name) || target.setHeader(name, value))
  ),
  response.headers.getSetCookie().length &&
    target.setHeader('set-cookie', response.headers.getSetCookie()),
  target.end(body));

var _proxy = (request: IncomingMessage, target: ServerResponse): void =>
  void _requestBody(request)
    .then((body) =>
      fetch(new URL(request.url ?? '/', _EILE), {
        method: request.method,
        headers: _requestHeaders(request),
        body,
        redirect: 'manual',
      })
    )
    .then((response) =>
      _responseBody(response).then((body) => _send(target, response, body))
    )
    .catch(
      (error: Error) =>
        void ((target.statusCode = 502),
        target.end(`Eile ${_EILE}: ${error.message}`))
    );

var eileDev = (): Plugin => ({
  name: 'eile-dev',
  apply: 'serve',
  configureServer: (server) =>
    void server.middlewares.use((request, target, next) =>
      _OWN_PATHS.test(request.url ?? '/') ? next() : _proxy(request, target)
    ),
});

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    stripCss(),
    svelte({ compilerOptions: { css: 'external' } }),
    eileDev(),
  ],
  resolve: {
    alias: {
      '$app/navigation': new URL('./src/client/navigation.ts', import.meta.url)
        .pathname,
    },
  },
  server: { host: '127.0.0.1', port: 5701, strictPort: true },
  optimizeDeps: {
    entries: ['src/client/main.svelte.ts'],
    include: [
      '@threlte/core',
      '@threlte/extras',
      'three',
      'three/tsl',
      'three/webgpu',
      'three/addons/environments/RoomEnvironment.js',
      'three/addons/geometries/RoundedBoxGeometry.js',
      'three/addons/loaders/SVGLoader.js',
      'three/addons/tsl/display/BloomNode.js',
      'three/addons/tsl/display/DenoiseNode.js',
      'three/addons/tsl/display/GaussianBlurNode.js',
      'three/addons/tsl/display/GTAONode.js',
      'three/addons/tsl/display/Lut3DNode.js',
      'three/addons/tsl/display/TRAANode.js',
      'three/addons/utils/BufferGeometryUtils.js',
    ],
  },
  worker: {
    format: 'es',
    rollupOptions: {
      output: { entryFileNames: '[name].js', chunkFileNames: '[name].js' },
    },
  },
  build: {
    outDir: process.env.EILE_CLIENT_OUT ?? '.eile/client',
    emptyOutDir: true,
    target: 'es2022',
    modulePreload: false,
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      input: {
        shell: new URL('./src/client/main.svelte.ts', import.meta.url).pathname,
      },
      output: {
        format: 'es',
        entryFileNames: '[name].js',
        chunkFileNames: '[name].js',
        assetFileNames: '[name][extname]',
        codeSplitting: { groups: [{ name: coreChunk }] },
      },
    },
  },
});
