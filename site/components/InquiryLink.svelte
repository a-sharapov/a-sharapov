<script lang="ts">
  import { contacts } from '$components/Site';
  import { link, setting, t } from '$core';

  let { text = '' } = $props();

  const href = $derived(link(Number(setting('contactsPage'))));
  const email = contacts().find(({ kind }) => kind === 'email');
</script>

<a class="inquiry-link" {href} data-shot="portrait">
  {text}
  <svg width="32" height="24" viewBox="0 0 32 24" fill="currentColor" aria-hidden="true">
    <path d="M1 9 31 1 11 14Z" />
    <path d="M11 14 31 1 13 22Z" fill="#841608" />
    <path d="M13 22 17 13 31 1Z" fill="#af2415" />
    <path d="M31 1 14 15 26 21Z" />
    <path d="M26 21 14 15 31 1" stroke="#fff" stroke-opacity=".55" fill="none" />
  </svg>
</a>
<div class="print-contact">
  {t('profile_name')}
  {#if email}
    <a href={email.href}>{email.label}</a>
  {/if}
</div>
