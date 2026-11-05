<!-- @component
Подвал: годы, копилефт и ссылка на политику данных (своя настройка `privacy` — id страницы).
-->
<script lang="ts">
  import { link, setting, t } from '$core';

  const year = new Date().getFullYear();
  const privacy = $derived(link(Number(setting('privacy'))));
</script>

<footer class="colophon">
  <p class="copyleft">
    <span class="years">2011 – {year}</span>
    <span class="glyph" aria-hidden="true">©</span>
    {t('footer_copyleft')}&nbsp;<span class="divider" aria-hidden="true">·</span>
    <a href={privacy} data-shot="resume">{t('footer_privacy')}</a>
  </p>
</footer>
