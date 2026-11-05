#!/usr/bin/env bun

import { resolve } from 'node:path';

type Chunk = { file: string; name: string; source: string };

var _ROOT = resolve(import.meta.dir, '../..');
var _WEB = resolve(_ROOT, 'web');
var _BUILT = resolve(_WEB, '.eile/client');
var _OUT = resolve(_ROOT, 'site/scripts');
var _ENTRY = 'shell.js';
var _MAX_BYTES = 2 * 1024 * 1024;
var _NAME = /^[a-z0-9][a-z0-9-]*$/;

var fail = (message: string): never => {
  throw new Error(message);
};

var _escape = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

var _reference = (file: string): RegExp =>
  new RegExp(`(["'\`])(?:\\./)?${_escape(file)}\\1`, 'g');

var _scriptName = (file: string): string =>
  file
    .replace(/\.js$/, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/[._]+/g, '-')
    .toLowerCase();

var _referenced = (source: string, files: readonly string[]): string[] =>
  files.filter((file) => _reference(file).test(source));

var _visit =
  (sources: ReadonlyMap<string, string>, files: readonly string[]) =>
  (seen: Set<string>, file: string): Set<string> =>
    seen.has(file)
      ? seen
      : _referenced(sources.get(file) ?? '', files).reduce(
          _visit(sources, files),
          seen.add(file)
        );

var _reach = (sources: ReadonlyMap<string, string>): string[] => [
  ..._visit(sources, [...sources.keys()])(new Set(), _ENTRY),
];

var _rewrite = (source: string, names: ReadonlyMap<string, string>): string =>
  [...names].reduce(
    (text, { 0: file, 1: name }) =>
      text.replace(_reference(file), `"./${name}.js"`),
    source
  );

var _check = (chunks: readonly Chunk[]): Chunk[] =>
  ((names) =>
    chunks.map((chunk) =>
      !_NAME.test(chunk.name) || chunk.name.length > 64
        ? fail(`${chunk.file}: "${chunk.name}" is not a script name`)
        : names.filter((_) => _ === chunk.name).length > 1
          ? fail(`two chunks become "${chunk.name}"`)
          : new TextEncoder().encode(chunk.source).length > _MAX_BYTES
            ? fail(`${chunk.name}.js is larger than 2 MiB`)
            : chunk
    ))(chunks.map((_) => _.name));

var _build = (): Promise<unknown> =>
  Bun.$`bun --bun vite build -c vite.eile.config.ts --logLevel error`
    .cwd(_WEB)
    .env({
      ...process.env,
      EILE_CLIENT_OUT: _BUILT,
    });

var _read = (): Promise<Map<string, string>> =>
  Array.fromAsync(new Bun.Glob('*.js').scan({ cwd: _BUILT })).then((files) =>
    Promise.all(
      files.map((file) =>
        Bun.file(resolve(_BUILT, file))
          .text()
          .then((source) => [file, source] as const)
      )
    ).then((entries) => new Map(entries))
  );

var _clean = (): Promise<unknown> =>
  Array.fromAsync(new Bun.Glob('*.js').scan({ cwd: _OUT })).then(
    (files) =>
      Promise.all(files.map((file) => Bun.file(resolve(_OUT, file)).delete())),
    () => undefined
  );

var _write = (chunks: readonly Chunk[]): Promise<unknown> =>
  _clean().then(() =>
    Promise.all(
      chunks.map((chunk) =>
        Bun.write(resolve(_OUT, `${chunk.name}.js`), chunk.source)
      )
    )
  );

var _report = (chunks: readonly Chunk[]): void =>
  chunks.forEach(
    (chunk) =>
      void console.log(
        `${`${chunk.name}.js`.padEnd(28)} ${(new TextEncoder().encode(chunk.source).length / 1024).toFixed(1).padStart(8)} KB`
      )
  );

var _main = (): Promise<void> =>
  _build()
    .then(_read)
    .then((sources) =>
      ((files) =>
        ((names) =>
          _check(
            files.map((file) => ({
              file,
              name: names.get(file) ?? '',
              source: _rewrite(sources.get(file) ?? '', names),
            }))
          ))(new Map(files.map((file) => [file, _scriptName(file)]))))(
        _reach(sources)
      )
    )
    .then((chunks) => _write(chunks).then(() => _report(chunks)));

await _main();
