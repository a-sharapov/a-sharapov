#!/usr/bin/env bun

import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

var _ROOT = resolve(import.meta.dir, '../..');
var _MEDIA = resolve(_ROOT, 'site/media');
var _VIDEO = resolve(_ROOT, 'web/static/video');

var { values, positionals } = parseArgs({
  args: Bun.argv.slice(2),
  allowPositionals: true,
  options: {
    cms: { type: 'string', default: 'cms' },
    db: { type: 'string', default: resolve(_ROOT, '.eile/dev.db') },
  },
});

var _cms = (...args: string[]) =>
  Bun.$`${values.cms} ${args} --db ${values.db}`.cwd(_ROOT);

var _folders = (): Promise<string[]> =>
  Array.fromAsync(new Bun.Glob('*/**').scan({ cwd: _MEDIA })).then((files) =>
    [...new Set(files.map((file) => file.split('/')[0] ?? ''))].sort()
  );

var _pushFolder = (path: string, into: string): Promise<unknown> =>
  _cms('media', 'push', path, '--into', into, '--prune');

var _media = (): Promise<unknown> =>
  _folders()
    .then((folders) =>
      folders.reduce<Promise<unknown>>(
        (chain, folder) =>
          chain.then(() => _pushFolder(resolve(_MEDIA, folder), folder)),
        Promise.resolve()
      )
    )
    .then(() => _pushFolder(_VIDEO, 'video'));

var _fresh = (): Promise<unknown> =>
  Bun.$`rm -f ${values.db} ${values.db}-wal ${values.db}-shm`.then(() =>
    _cms('new', './site')
  );

var _COMMANDS: Record<string, () => Promise<unknown>> = {
  db: () => _fresh().then(() => _pushFolder(_VIDEO, 'video')),
  push: () => _cms('elements', 'push', 'site', '--prune').then(_media),
  media: _media,
};

await (
  _COMMANDS[positionals[0] ?? ''] ??
  (() => Promise.reject(new Error('usage: dev.ts db|push|media')))
)();
