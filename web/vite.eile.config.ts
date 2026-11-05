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
  '/src/lib/components/@UX/SceneLoader/SceneLoaderExtras.svelte',
];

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

export default defineConfig({
  base: './',
  publicDir: false,
  define: { 'import.meta.env.VITE_ASSETS': JSON.stringify('/media') },
  plugins: [stripCss(), svelte({ compilerOptions: { css: 'external' } })],
  resolve: {
    alias: {
      '$app/navigation': new URL('./src/client/navigation.ts', import.meta.url)
        .pathname,
    },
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
