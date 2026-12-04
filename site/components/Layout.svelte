<!-- @component
Рамка сайта: head, шапка, main с планом сцены, подвал, лоадер и место сцены. Живые части монтирует скрипт `shell`.
-->
<script lang="ts">
  import Fonts from '$components/Fonts';
  import Footer from '$components/Footer';
  import Head from '$components/Head';
  import Header from '$components/Header';
  import SceneLoader from '$components/SceneLoader';
  import ShellInit from '$components/ShellInit';
  import { contacts, dictionary, json, nav, shotOf, slugOf } from '$components/Site';
  import Styles from '$components/Styles';
  import { media, script } from '$core';

  let { page, title = '', missing = false, children } = $props();

  const items = nav();
  const shell = script('shell');
  const slug = $derived(missing ? '404' : slugOf(page));
  const boot = json({ i18n: dictionary(), contacts: contacts(), nav: items });
</script>

<svelte:head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <ShellInit />
  <meta name="theme-color" content="#bdbdbd" />
  <link rel="icon" href={media('icons/favicon.ico')} sizes="32x32" />
  <link rel="icon" type="image/svg+xml" href={media('icons/favicon.svg')} />
  <link rel="apple-touch-icon" href={media('icons/apple-touch-icon.png')} />
  <link rel="manifest" href="/site.webmanifest" />
  {#if shell}
    <script type="module" src={shell}></script>
  {/if}
</svelte:head>

<Fonts />
<Styles />
<Head {page} {title} {missing} />

<noscript><span class="no-js" hidden></span></noscript>
<Header {items} {slug} />
<main
  id="content"
  tabindex="-1"
  data-shot={missing ? 'tablet' : shotOf(page.template)}
  data-slug={slug}
  data-status={missing ? '404' : undefined}
>
  {@render children()}
</main>
<Footer />
<SceneLoader />
<div class="viewer" data-phase="boot" data-mount="viewer" aria-hidden="true"></div>
{@html `<script type="application/json" id="as-boot">${boot}</${'script'}>`}
