<!-- @component
Заголовок вкладки, ключевые слова, Open Graph и граф JSON-LD: сайт, человек и узел страницы. Canonical, описание, robots, Twitter и Markdown-версию добавляет Eile.
-->
<script module lang="ts">
  import { contacts, json, slugOf } from '$components/Site';
  import { media, site, t } from '$core';

  const _PAGE_TYPES = {
    index: 'ProfilePage',
    cv: 'ProfilePage',
    contacts: 'ContactPage',
  };

  const _PROFILES = ['index', 'cv'];

  const _ENTITIES = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    '#39': "'",
    nbsp: ' ',
  };

  const _decode = (value) =>
    value.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (entity, name) => _ENTITIES[name] ?? entity);

  const _plain = (html) =>
    _decode(html.replace(/<[^>]+>/g, ' '))
      .replace(/\s+/g, ' ')
      .trim();

  const _origin = () => site().siteUrl.replace(/\/$/, '');

  const _absolute = (path) => (path ? `${_origin()}${path}` : '');

  const _hrefs = (kinds) =>
    contacts()
      .filter(({ kind, href }) => kinds.includes(kind) && href)
      .map(({ href }) => href);

  const _person = () => `${_origin()}/#person`;

  const _website = () => `${_origin()}/#website`;

  const _services = (html) => [
    ...[
      ...html.matchAll(
        /<section class="service">\s*<h[23]>([\s\S]*?)<\/h[23]>\s*<p>([\s\S]*?)<\/p>/g
      ),
    ].map(({ 1: name, 2: text }) => ({
      name: _plain(name ?? ''),
      description: _plain(text ?? ''),
    })),
    ...[
      ...(html.match(/<ul class="extras">([\s\S]*?)<\/ul>/)?.[1] ?? '').matchAll(
        /<strong>([\s\S]*?)<\/strong>(?:\s|&nbsp;)*—\s*([\s\S]*?)<\/li>/g
      ),
    ].map(({ 1: name, 2: text }) => ({
      name: _plain(name ?? ''),
      description: _plain(text ?? ''),
    })),
  ];

  const _catalog = (page) => ({
    '@type': 'OfferCatalog',
    name: _plain(page.content.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] ?? page.title),
    itemListElement: _services(page.content).map(({ name, description }) => ({
      '@type': 'Offer',
      itemOffered: {
        '@type': 'Service',
        name,
        description,
        provider: { '@id': _person() },
      },
    })),
  });

  export const siteGraph = () => [
    {
      '@type': 'WebSite',
      '@id': _website(),
      url: `${_origin()}/`,
      name: t('profile_name'),
      description: t('meta_description'),
      inLanguage: 'ru',
      publisher: { '@id': _person() },
    },
    {
      '@type': 'Person',
      '@id': _person(),
      name: t('profile_name'),
      alternateName: t('seo_alternateName'),
      givenName: t('seo_givenName'),
      familyName: t('seo_familyName'),
      jobTitle: t('profile_role'),
      description: t('meta_description'),
      url: `${_origin()}/`,
      image: _absolute(media('images/a-sharapov-photo.webp')),
      email: _hrefs(['email']).map((href) => href.replace('mailto:', ''))[0],
      telephone: _hrefs(['phone']).map((href) => href.replace('tel:', '')),
      sameAs: _hrefs(['linkedin', 'github', 'telegram']),
      knowsAbout: t('seo_knowsAbout').split('\n').filter(Boolean),
    },
  ];

  export const pageGraph = (page) =>
    ((slug, url) => [
      {
        '@type': _PAGE_TYPES[slug] ?? 'WebPage',
        '@id': `${url}#page`,
        url,
        name: page.longTitle || page.title,
        description: page.description || t('meta_description'),
        inLanguage: 'ru',
        isPartOf: { '@id': _website() },
        about: { '@id': _person() },
        dateModified: page.updatedAt,
        ...(_PROFILES.includes(slug) ? { mainEntity: { '@id': _person() } } : {}),
        ...(page.template === 'Services' ? { mainEntity: _catalog(page) } : {}),
        ...(slug === 'index' ? {} : { breadcrumb: { '@id': `${url}#breadcrumb` } }),
      },
      ...(slug === 'index'
        ? []
        : [
            {
              '@type': 'BreadcrumbList',
              '@id': `${url}#breadcrumb`,
              itemListElement: [
                {
                  '@type': 'ListItem',
                  position: 1,
                  name: t('profile_name'),
                  item: `${_origin()}/`,
                },
                {
                  '@type': 'ListItem',
                  position: 2,
                  name: page.title,
                  item: url,
                },
              ],
            },
          ]),
    ])(slugOf(page), slugOf(page) === 'index' ? `${_origin()}/` : `${_origin()}${page.path}`);
</script>

<script lang="ts">
  let { page, title = '', missing = false } = $props();

  const slug = $derived(slugOf(page));
  const heading = $derived(title || page.longTitle || page.title || t('meta_title'));
  const description = $derived(page.description || t('meta_description'));
  const url = $derived(slug === 'index' ? `${_origin()}/` : `${_origin()}${page.path}`);
  const cover = $derived(_absolute(media(page.socialImage || 'images/og/index.jpg')));
  const coverAlt = $derived(
    ((key) => (t(key) === `{i18n.${key}}` ? heading : t(key)))(
      `seo_covers_${page.socialImage ? slug : 'index'}`
    )
  );
  const profile = $derived(_PROFILES.includes(slug));
  const ld = $derived(
    `<script type="application/ld+json">${json({
      '@context': 'https://schema.org',
      '@graph': [...siteGraph(), ...(missing ? [] : pageGraph(page))],
    })}</${'script'}>`
  );
</script>

<svelte:head>
  <title>{heading}</title>
  <meta name="keywords" content={page.fields.keywords || t('meta_keywords')} />
  <meta property="og:locale" content="ru_RU" />
  <meta property="og:type" content={profile ? 'profile' : 'website'} />
  {#if profile}
    <meta property="profile:first_name" content={t('seo_givenName')} />
    <meta property="profile:last_name" content={t('seo_familyName')} />
  {/if}
  <meta property="og:site_name" content={t('profile_name')} />
  <meta property="og:title" content={heading} />
  <meta property="og:description" content={description} />
  <meta property="og:url" content={url} />
  <meta property="og:image" content={cover} />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content={coverAlt} />
  <meta name="twitter:card" content="summary_large_image" />
  {@html ld}
</svelte:head>
