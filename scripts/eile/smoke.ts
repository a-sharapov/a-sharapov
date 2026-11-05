#!/usr/bin/env bun

import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

type Check = {
  path: string;
  status: number;
  type?: string;
  has?: string;
  to?: string;
};

type Result = { check: Check; problem: string };

var _ROOT = resolve(import.meta.dir, '../..');
var _SCRATCH = resolve(_ROOT, '.eile/smoke');
var _HEALTH_TRIES = 60;

var _CHECKS: Check[] = [
  { path: '/_cms/health', status: 200 },
  { path: '/', status: 200, type: 'text/html', has: 'id="as-boot"' },
  { path: '/ru/cv', status: 200, type: 'text/html', has: 'data-shot="resume"' },
  { path: '/ru/services', status: 200, has: 'data-shot="sketchbook"' },
  { path: '/ru/contacts', status: 200, has: 'data-cms-form="inquiry"' },
  { path: '/ru/privacy', status: 200, has: 'data-shot="resume"' },
  { path: '/ru/no-such-page', status: 404, has: 'data-status="404"' },
  { path: '/cv', status: 301, to: '/ru/cv' },
  { path: '/en/services', status: 301, to: '/ru/services' },
  { path: '/favicon.ico', status: 301, to: '/media/icons/favicon.ico' },
  { path: '/site.webmanifest', status: 200, type: 'application/manifest+json' },
  { path: '/sitemap.xml', status: 200, type: 'application/xml' },
  { path: '/robots.txt', status: 200, type: 'text/plain' },
  { path: '/llms.txt', status: 200, type: 'text/markdown' },
  { path: '/index.md', status: 200, type: 'text/markdown' },
  { path: '/media/icons/favicon.svg', status: 200, type: 'image/svg+xml' },
  { path: '/media/fonts/pt-sans-400-cyrillic.woff2', status: 200 },
];

var _VIDEO: Check = {
  path: '/media/video/hd/light/intro.webm',
  status: 200,
  type: 'video/webm',
};

var _SHELL = /\/_cms\/scripts\/shell\.[a-z0-9]+\.js/;

var _IMPORTS = /["'](\.\/[a-z0-9-]+\.[a-z0-9]+\.js)["']/g;

var { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    base: { type: 'string' },
    cms: { type: 'string', default: 'cms' },
    port: { type: 'string', default: '5798' },
    video: { type: 'boolean', default: false },
  },
});

var _fetch = (base: string, path: string): Promise<Response> =>
  fetch(new URL(path, base), {
    redirect: 'manual',
    headers: { accept: 'text/html,*/*' },
  });

var _problem = (check: Check, response: Response, body: string): string =>
  response.status !== check.status
    ? `status ${response.status}, expected ${check.status}`
    : check.type &&
        !(response.headers.get('content-type') ?? '').startsWith(check.type)
      ? `type ${response.headers.get('content-type')}, expected ${check.type}`
      : check.has && !body.includes(check.has)
        ? `no ${check.has}`
        : check.to &&
            new URL(response.headers.get('location') ?? '', response.url)
              .pathname !== check.to
          ? `location ${response.headers.get('location')}, expected ${check.to}`
          : '';

var _run = (base: string, check: Check): Promise<Result> =>
  _fetch(base, check.path)
    .then((response) =>
      (check.has ? response.text() : response.arrayBuffer()).then((body) => ({
        check,
        problem: _problem(
          check,
          response,
          typeof body === 'string' ? body : ''
        ),
      }))
    )
    .catch((error: Error) => ({ check, problem: error.message }));

var _scripts = (base: string): Promise<Check[]> =>
  _fetch(base, '/')
    .then((response) => response.text())
    .then((html) => html.match(_SHELL)?.[0] ?? '/_cms/scripts/shell.missing.js')
    .then((shell) =>
      _fetch(base, shell)
        .then((response) => response.text())
        .then((source) => [
          { path: shell, status: 200, type: 'text/javascript' },
          ...[...new Set([...source.matchAll(_IMPORTS)].map((_) => _[1]))].map(
            (file) => ({
              path: new URL(file ?? '', new URL(shell, base)).pathname,
              status: 200,
              type: 'text/javascript',
            })
          ),
        ])
    );

var _report = (results: Result[]): number => (
  results.forEach(
    ({ check, problem }) =>
      void console.log(`${problem ? 'FAIL' : 'ok  '} ${check.path} ${problem}`)
  ),
  results.filter((_) => _.problem).length
);

var _check = (base: string): Promise<number> =>
  _scripts(base)
    .then((scripts) =>
      Promise.all(
        [..._CHECKS, ...scripts, ...(values.video ? [_VIDEO] : [])].map(
          (check) => _run(base, check)
        )
      )
    )
    .then(_report);

var _healthy = (base: string, tries: number): Promise<void> =>
  fetch(new URL('/_cms/health', base))
    .then((response) => response.ok)
    .catch(() => false)
    .then((ok) =>
      ok
        ? undefined
        : tries <= 0
          ? Promise.reject(new Error(`${base} did not become healthy`))
          : Bun.sleep(500).then(() => _healthy(base, tries - 1))
    );

var _local = (): Promise<number> =>
  ((db) =>
    Bun.$`rm -rf ${_SCRATCH} && mkdir -p ${_SCRATCH}`
      .then(() => Bun.$`${values.cms} new ./site --db ${db}`.cwd(_ROOT).quiet())
      .then(() =>
        Bun.$`${values.cms} elements check site --db ${db}`.cwd(_ROOT)
      )
      .then(() =>
        ((server, base) =>
          _healthy(base, _HEALTH_TRIES)
            .then(() => _check(base))
            .finally(() => server.kill()))(
          Bun.spawn([values.cms, '--db', db, '--port', values.port], {
            cwd: _ROOT,
            stdout: 'ignore',
            stderr: 'inherit',
          }),
          `http://127.0.0.1:${values.port}`
        )
      ))(resolve(_SCRATCH, 'site.db'));

var _failed = await (values.base
  ? _healthy(values.base, _HEALTH_TRIES).then(() => _check(values.base ?? ''))
  : _local());

process.exit(_failed ? 1 : 0);
