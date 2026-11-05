<!-- @component
Общие функции сайта: план сцены по шаблону, меню, контакты из своей настройки `contacts`, словарь для браузера.
-->
<script module lang="ts">
  import { children, link, page, setting, site } from '$core';

  const _SHOTS = {
    Card: 'intro',
    Resume: 'resume',
    Services: 'sketchbook',
    Contacts: 'portrait',
    NotFound: 'tablet',
  };

  const _LISTS = ['form_topic_variants', 'seo_knowsAbout'];

  const _SPLIT = /^(.*\)\s*)(.+)$/;

  export const shotOf = (template) => _SHOTS[template] ?? 'intro';

  export const slugOf = (view) => (view.id === site().homePageId ? 'index' : view.alias);

  export const splitLabel = (label) =>
    ((match) => (match ? [match[1], match[2]] : [label, '']))(label.match(_SPLIT));

  const _item = (view) => ({
    slug: slugOf(view),
    title: view.menuTitle || view.title,
    href: link(view.id),
    shot: shotOf(view.template),
  });

  export const nav = () =>
    ((home, section) => [
      ...(home ? [_item(home)] : []),
      ...(section ? children(section).map(_item) : []),
    ])(page(site().homePageId), Number(setting('section')) || null);

  const _line = (group) => (line, index) =>
    (({ 0: kind = '', 1: label = '', 2: href = '' }) => ({
      id: `${group}-${index}`,
      kind,
      label,
      href,
      group,
      sort: index,
    }))(line.split('|').map((part) => part.trim()));

  export const contacts = () =>
    setting('contacts')
      .split(/\n\s*\n/)
      .flatMap((block, group) =>
        block
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
          .map(_line(group))
      );

  const _nest = (tree, { 0: key, 1: value }) =>
    ((path) =>
      path.reduce(
        (node, part, index) =>
          index === path.length - 1
            ? ((node[part] = _LISTS.includes(key) ? value.split('\n').filter(Boolean) : value),
              node)
            : (node[part] ??= {}),
        tree
      ) && tree)(key.split('_'));

  export const dictionary = () => Object.entries(site().i18n ?? {}).reduce(_nest, {});

  export const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c');
</script>
