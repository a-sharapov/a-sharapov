<script lang="ts">
  import type { ContactRecord } from '#lib/common/types.ts';
  import { localize } from '#lib/common/utils.ts';
  import type { Dictionary } from '#lib/i18n/context.ts';
  import Logo from '#lib/logo.svg?raw';
  import PaperCard from './PaperCard.svelte';
  import './Card.css';

  interface ICard {
    t: Dictionary;
    href: string;
    content: string;
    contacts: ContactRecord[];
  }

  let { t: dictionary, href, content, contacts }: ICard = $props();

  const t = $derived(localize(dictionary));
</script>

<section class="card" aria-labelledby="card-title">
  <h1 id="card-title" class="logo">
    <span aria-hidden="true">{@html Logo}</span>
    <span class="sr-only">{t('profile.name')} — {t('profile.role')}</span>
  </h1>
  <p class="tagline">
    <span class="idle">{t('profile.tagline')}</span>
    <a class="cta" {href}>{t('profile.taglineHover')}</a>
  </p>
</section>

<PaperCard t={dictionary} {contacts} />

{#if content}
  <div class="intro">{@html content}</div>
{/if}
