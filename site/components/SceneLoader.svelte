<!-- @component
Лоадер сцены: подпись ложится краской, под ней бегущий маркер и слоган. Предложение 2D-версии и выбор режима добавляет скрипт `shell`.
-->
<script lang="ts">
  import { attribute, ICONS } from '$components/Svg';
  import { t } from '$core';

  const viewBox = attribute(ICONS.logo, 'viewBox');
  const d = attribute(ICONS.logo, 'd');
</script>

<div class="scene-loader">
  <span class="logo-loader" role="status">
    <svg class="ink" {viewBox} aria-hidden="true"><path {d} fill-rule="evenodd" /></svg>
    <span class="veil" aria-hidden="true"></span>
    <svg class="sketch" {viewBox} aria-hidden="true"><path {d} fill-rule="evenodd" /></svg>
    <svg class="signed" {viewBox} aria-hidden="true"><path {d} fill-rule="evenodd" /></svg>
    <span class="sr-only">{t('scene_loading')}</span>
  </span>
  <div class="caption">
    <span class="runner" aria-hidden="true"><span></span></span>
    <p class="tagline" aria-hidden="true">{t('profile_tagline')}</p>
  </div>
  <template data-mount="loader-extras"></template>
</div>
