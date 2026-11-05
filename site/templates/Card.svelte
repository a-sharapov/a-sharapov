<!-- @component
Главная: визитка на столе. Для читалок и поисковиков — копия визитки и вводный абзац; на телефоне — бумажная визитка.
-->
<script lang="ts">
  import Layout from '$components/Layout';
  import PaperCard from '$components/PaperCard';
  import Svg from '$components/Svg';
  import { link, setting, t } from '$core';
  import Content from '$core/Content';

  let { page } = $props();

  const contactsHref = $derived(link(Number(setting('contactsPage'))));
</script>

<Layout {page}>
  <section class="card" aria-labelledby="card-title">
    <h1 id="card-title" class="logo">
      <span aria-hidden="true"><Svg name="logo" /></span>
      <span class="sr-only">{t('profile_name')} — {t('profile_role')}</span>
    </h1>
    <p class="tagline">
      <span class="idle">{t('profile_tagline')}</span>
      <a class="cta" href={contactsHref}>{t('profile_taglineHover')}</a>
    </p>
  </section>

  <PaperCard />

  {#if page.content}
    <div class="intro"><Content of={page} /></div>
  {/if}
</Layout>
