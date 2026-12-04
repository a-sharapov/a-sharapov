<!-- @component
Шапка: ссылка к содержанию, меню и переключатели темы, звука и сцены. В браузере её заменяет живая шапка скрипта `shell`.
-->
<script lang="ts">
  import Svg from '$components/Svg';
  import { t } from '$core';

  let { items = [], slug = '' } = $props();
</script>

<header class="chrome">
  <a class="skip" href="#content">{t('a11y_skip')}</a>
  <nav class="nav" aria-label={t('a11y_navigation')}>
    <button
      type="button"
      class="menu"
      aria-expanded="false"
      aria-controls="nav-list"
      aria-label={t('a11y_openMenu')}
    >
      <span aria-hidden="true"><Svg name="menu" /></span>
    </button>
    <ul id="nav-list">
      {#each items as item (item.slug)}
        <li>
          <a
            href={item.href}
            aria-current={item.slug === slug ? 'page' : undefined}
            data-slug={item.slug}
            data-picked={item.slug === slug || undefined}
            data-shot={item.shot}
            >{item.title}</a
          >
        </li>
      {/each}
    </ul>
    <span class="glow" aria-hidden="true" style="translate: 0px 0; width: 0px; opacity: 0"></span>
  </nav>
  <div class="controls">
    <button
      type="button"
      class="glyph-toggle bulb-switch"
      aria-pressed="false"
      aria-label={t('a11y_theme')}
      data-look="off"
    >
      <Svg name="bulb" />
      <span class="glyph-label" aria-hidden="true">{t('chrome_theme')}</span>
    </button>
    <button
      type="button"
      class="glyph-toggle sound"
      aria-pressed="false"
      aria-label={t('a11y_sound')}
      data-look="off"
    >
      <Svg name="sound" />
      <span class="glyph-label" aria-hidden="true">{t('chrome_sound')}</span>
    </button>
    <button
      type="button"
      class="glyph-toggle scene-switch"
      aria-pressed="true"
      aria-label={t('a11y_scene')}
      data-look="on"
    >
      <Svg name="cube" />
      <span class="glyph-label" aria-hidden="true">{t('chrome_scene')}</span>
    </button>
  </div>
</header>
