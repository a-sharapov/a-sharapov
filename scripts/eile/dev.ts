#!/usr/bin/env bun

import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

var _ROOT = resolve(import.meta.dir, '../..');
var _STATIC = resolve(_ROOT, 'web/static');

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

var _video = (): Promise<unknown> =>
  _cms(
    'media',
    'push',
    resolve(_STATIC, 'video'),
    '--into',
    'video',
    '--prune'
  );

var _media = (): Promise<unknown> =>
  _cms('media', 'push', resolve(_ROOT, 'site/media')).then(_video);

var _fresh = (): Promise<unknown> =>
  Bun.$`rm -f ${values.db} ${values.db}-wal ${values.db}-shm`.then(() =>
    _cms('new', './site')
  );

var _COMMANDS: Record<string, () => Promise<unknown>> = {
  db: () => _fresh().then(_video),
  push: () => _cms('elements', 'push', 'site', '--prune').then(_media),
  media: _media,
};

await (
  _COMMANDS[positionals[0] ?? ''] ??
  (() => Promise.reject(new Error('usage: dev.ts db|push|media')))
)();
