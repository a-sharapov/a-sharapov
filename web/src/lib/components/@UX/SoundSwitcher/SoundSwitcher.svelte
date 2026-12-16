<script lang="ts">
  import { onMount } from 'svelte';
  import { SCENE_MEDIA } from '#lib/common/constants.ts';
  import { GlyphPreview } from '#lib/common/glyph-preview.svelte.ts';
  import { restoreSound, setSound, shell } from '#lib/common/shell.svelte.ts';
  import sound from '#lib/components/@UX/Sound/engine.ts';
  import Speaker from '#lib/i/sound.svg?raw';
  import { useTranslation } from '#lib/i18n/context.ts';
  import './SoundSwitcher.css';

  const getT = useTranslation();
  const t = $derived(getT());
  const preview = new GlyphPreview();

  onMount(() => {
    const desktop = matchMedia(SCENE_MEDIA);
    const sync = () => void (desktop.matches && shell.sound ? sound.arm() : sound.disable());
    const unwatch = sound.watch(() => setSound(false));
    restoreSound();
    sync();
    desktop.addEventListener('change', sync);
    return () => (desktop.removeEventListener('change', sync), unwatch());
  });

  $effect(() => sound.mood(shell.theme === 'dark' ? 'night' : 'day'));

  const toggle = () => (
    preview.hold(), setSound(!shell.sound), shell.sound ? sound.enable() : sound.disable()
  );
</script>

<button
  type="button"
  class="glyph-toggle sound"
  aria-pressed={shell.sound}
  aria-label={t('a11y.sound')}
  data-look={preview.look(shell.sound)}
  onpointerenter={preview.enter}
  onpointerleave={preview.leave}
  onclick={toggle}
>
  {@html Speaker}
  <span class="glyph-label" aria-hidden="true">{t('chrome.sound')}</span>
</button>
