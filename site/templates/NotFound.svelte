<!-- @component
404: планшет с рекурсией сцены; на экране — код, заголовок, строка и кнопка к визитке.
-->
<script lang="ts">
  import Layout from '$components/Layout';
  import { link, site, t } from '$core';

  let { page } = $props();

  const home = $derived(link(site().homePageId));
</script>

<Layout {page} missing title={`${t('error_notFound_title')} — ${t('profile_name')}`}>
  <article class="sheet" data-shot="tablet" data-layout="notfound">
    <div class="not-found">
      <p class="code" aria-hidden="true">404</p>
      <h1>{t('error_notFound_title')}</h1>
      <p class="text">{t('error_notFound_text')}</p>
      <a class="home" href={home} data-shot="intro">{t('error_notFound_home')}</a>
    </div>
  </article>
</Layout>
