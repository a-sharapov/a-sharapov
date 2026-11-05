#!/usr/bin/env bun

import { resolve } from 'node:path';

type Page = { slug: string; content: string };

var _ROOT = resolve(import.meta.dir, '../..');
var _WEB = resolve(_ROOT, 'web');
var _LIB = resolve(_WEB, 'src/lib');
var _STATIC = resolve(_WEB, 'static');
var _SITE = resolve(_ROOT, 'site');
var _SEED = resolve(_ROOT, 'cms/seed');

var _CSS = [
  'static/css/normalize.css',
  'static/css/theme.css',
  'static/css/base.css',
  'src/lib/components/@Layout/Footer/Footer.css',
  'src/lib/components/@Nav/Nav/Nav.css',
  'src/lib/components/@UX/SceneSwitcher/SceneSwitcher.css',
  'src/lib/components/@UX/SoundSwitcher/SoundSwitcher.css',
  'src/lib/components/@UX/ThemeSwitcher/ThemeSwitcher.css',
  'src/lib/components/@Layout/Header/Header.css',
  'src/lib/components/@UX/LogoLoader/LogoLoader.css',
  'src/lib/components/@UX/SceneLoader/SceneLoader.css',
  'src/lib/components/@UX/SceneChoice/SceneChoice.css',
  'src/lib/components/@Viewer/Viewer.css',
  'src/lib/components/@Viewer/Video/Video.css',
  'src/lib/styles/Html.css',
  'src/lib/components/@Content/Card/Card.css',
  'src/lib/components/@Content/Contacts/Contacts.css',
  'src/lib/components/@UX/Loader/Loader.css',
  'src/lib/components/@Forms/InquiryForm/InquiryForm.eile.css',
  'src/lib/components/@Content/Sheet/Sheet.css',
  'src/lib/styles/Article.css',
  'src/lib/styles/Services.css',
  'src/lib/components/@Content/NotFound/NotFound.css',
];

var _ICONS = [
  'bulb',
  'close',
  'cube',
  'github',
  'linkedin',
  'mail',
  'menu',
  'phone',
  'send',
  'sound',
  'telegram',
  'turn',
];

var _PAGE_FILES: Record<string, string> = {
  index: 'index',
  cv: 'cv',
  services: 'services',
  contacts: 'contacts',
  privacy: 'privacy',
};

var _MEDIA_DIRS = ['fonts', 'textures', 'sounds', 'images', 'i'];

var _MEDIA_FILES = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
];

var _MEDIA_SKIP = /(^|\/)(LICENSES\.md|\.[^/]*)$/;

var _copyMedia = (): Promise<unknown> =>
  Bun.$`rm -rf ${resolve(_SITE, 'media')}`.then(() =>
    Promise.all([
      ..._MEDIA_FILES.map((file) =>
        Bun.write(
          resolve(_SITE, 'media', file),
          Bun.file(resolve(_STATIC, file))
        )
      ),
      ..._MEDIA_DIRS.map((dir) =>
        Array.fromAsync(
          new Bun.Glob('**/*').scan({ cwd: resolve(_STATIC, dir) })
        ).then((files) =>
          Promise.all(
            files
              .filter((file) => !_MEDIA_SKIP.test(file))
              .map((file) =>
                Bun.write(
                  resolve(_SITE, 'media', dir, file),
                  Bun.file(resolve(_STATIC, dir, file))
                )
              )
          )
        )
      ),
    ])
  );

var _text = (path: string): Promise<string> => Bun.file(path).text();

var _json = <T>(path: string): Promise<T> =>
  Bun.file(path).json() as Promise<T>;

var _media = (css: string): string =>
  css.replace(/url\((['"]?)\/(i|fonts|images|textures)\//g, 'url($1/media/$2/');

var _indent = (text: string): string =>
  text
    .split('\n')
    .map((line) => (line ? `    ${line}` : line))
    .join('\n');

var _faces = (css: string): { remote: string[]; local: string } =>
  ((blocks) => ({
    remote: blocks.filter((block) => block.includes('url(/fonts/')),
    local: blocks
      .filter((block) => !block.includes('url(/fonts/'))
      .join('\n\n'),
  }))(css.match(/@font-face\s*\{[^}]*\}/g) ?? []);

var _styles = (): Promise<string> =>
  Promise.all([
    _text(resolve(_STATIC, 'css/fonts.css')),
    ..._CSS.map((path) => _text(resolve(_WEB, path))),
  ]).then(({ 0: fonts, ...rest }) =>
    [
      '<style>',
      '  :global {',
      _indent(
        _media(
          [_faces(fonts).local, ...Object.values(rest)].join('\n\n')
        ).trim()
      ),
      '  }',
      '</style>',
      '',
    ].join('\n')
  );

var _fontFace = (block: string): { css: string; path: string } =>
  ((file) => ({
    path: `fonts/${file}`,
    css: block.replace(/\s+/g, ' ').replace(`url(/fonts/${file})`, '__URL__'),
  }))(block.match(/url\(\/fonts\/([^)]+)\)/)?.[1] ?? '');

var _fonts = (): Promise<string> =>
  _text(resolve(_STATIC, 'css/fonts.css')).then((css) =>
    ((faces) =>
      [
        '<script>',
        "  import { media } from '$core';",
        '',
        `  const _FACES = ${JSON.stringify(faces.map(_fontFace), null, 2).replace(/\n/g, '\n  ')};`,
        '',
        "  const _PRELOAD = ['fonts/pt-sans-400-cyrillic.woff2', 'fonts/pt-sans-narrow-400-cyrillic.woff2'];",
        '',
        "  const style = `<style>${_FACES.map((_) => _.css.replace('__URL__', `url(${media(_.path)})`)).join('')}</style>`;",
        '</script>',
        '',
        '<svelte:head>',
        '  {#each _PRELOAD as path (path)}',
        '    <link rel="preload" href={media(path)} as="font" type="font/woff2" crossorigin="anonymous" />',
        '  {/each}',
        '  {@html style}',
        '</svelte:head>',
        '',
      ].join('\n'))(_faces(css).remote)
  );

var _svg = (svg: string): string => svg.replace(/^<\?xml[^>]*>\s*/, '');

var _icons = (): Promise<string> =>
  Promise.all([
    ..._ICONS.map((name) =>
      _text(resolve(_LIB, `i/${name}.svg`)).then(
        (svg) => [name, _svg(svg)] as const
      )
    ),
    _text(resolve(_LIB, 'logo.svg')).then(
      (svg) => ['logo', _svg(svg)] as const
    ),
  ]).then((entries) =>
    [
      '<script module>',
      `  export const ICONS = ${JSON.stringify(Object.fromEntries(entries), null, 2).replace(/\n/g, '\n  ')};`,
      '',
      '  export const attribute = (svg, name) => svg.match(new RegExp(`\\\\s${name}="([^"]+)"`))?.[1] ?? \'\';',
      '</script>',
      '',
      '<script>',
      '  let { name } = $props();',
      '</script>',
      '',
      "{@html ICONS[name] ?? ''}",
      '',
    ].join('\n')
  );

var _art = (): Promise<string> =>
  Array.fromAsync(
    new Bun.Glob('*.svg').scan({
      cwd: resolve(_LIB, 'components/@Content/Sheet/art'),
    })
  )
    .then((files) =>
      Promise.all(
        files.sort().map((file) =>
          _text(resolve(_LIB, 'components/@Content/Sheet/art', file)).then(
            (svg) =>
              [
                file.slice(0, -'.svg'.length),
                _svg(svg)
                  .trim()
                  .replace(
                    '<svg',
                    `<svg class="art" data-art="${file.slice(0, -4)}" aria-hidden="true"`
                  ),
              ] as const
          )
        )
      )
    )
    .then((entries) =>
      [
        '<!-- @component',
        'Рисунок разворота «Услуг»: схема, пиктограмма условия или «также делаю».',
        '-->',
        '<script module>',
        `  const _ART = ${JSON.stringify(Object.fromEntries(entries), null, 2).replace(/\n/g, '\n  ')};`,
        '</script>',
        '',
        '<script lang="ts">',
        '  let {',
        '    /** Рисунок */',
        `    name = '${entries[0]?.[0] ?? ''}',`,
        `  }: { name: ${entries.map(({ 0: name }) => `'${name}'`).join(' | ')} } = $props();`,
        '</script>',
        '',
        "{@html _ART[name] ?? ''}",
        '',
      ].join('\n')
    );

var _content = (html: string): string =>
  html.replace(/<span data-art="([\w-]+)"[^>]*><\/span>/g, '[[Art name="$1"]]');

var _pages = (): Promise<unknown> =>
  _json<Page[]>(resolve(_SEED, 'pages.json')).then((pages) =>
    Promise.all(
      pages
        .filter(({ slug }) => slug in _PAGE_FILES)
        .map(({ slug, content }) =>
          Bun.write(
            resolve(_SITE, `pages/${_PAGE_FILES[slug]}.html`),
            `${_content(content).trim()}\n`
          )
        )
    )
  );

var _shellInit = (): Promise<string> =>
  _text(resolve(_STATIC, 'js/shell-init.js')).then((code) =>
    [
      '<!-- @component',
      'Скрипт до первой отрисовки: тема по времени посетителя или выбору, режим сцены, сторож загрузки.',
      '-->',
      '<script module>',
      `  const _CODE = ${JSON.stringify(code.trim())};`,
      '</script>',
      '',
      "{@html `<script>${_CODE}</${'script'}>`}",
      '',
    ].join('\n')
  );

var _write = (path: string, text: Promise<string>): Promise<unknown> =>
  text.then((value) => Bun.write(resolve(_SITE, path), value));

await Promise.all([
  _write('components/Styles.svelte', _styles()),
  _write('components/Fonts.svelte', _fonts()),
  _write('components/Svg.svelte', _icons()),
  _write('components/Art.svelte', _art()),
  _write('components/ShellInit.svelte', _shellInit()),
  _copyMedia(),
  Bun.argv.includes('--pages') ? _pages() : Promise.resolve(),
]);

console.log(
  `site/: styles, fonts, icons, art, media${Bun.argv.includes('--pages') ? ', pages' : ''}`
);
