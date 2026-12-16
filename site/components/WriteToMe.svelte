<script lang="ts">
  import { contacts } from '$components/Site';
  import { link, setting, t } from '$core';

  let { telegram = '', message = '' } = $props();

  const channels = contacts();
  const chat = channels.find(({ kind }) => kind === 'telegram');
  const email = channels.find(({ kind }) => kind === 'email');
  const href = $derived(link(Number(setting('contactsPage'))));
</script>

<div class="service-links">
  {#if chat?.href}
    <a class="messenger" href={chat.href} target="_blank" rel="noopener">
      <svg
        viewBox="0 0 32 32"
        width="32"
        height="32"
        fill="#fffdf7"
        stroke="#37302c"
        stroke-width="1.65"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path d="M1.5 15.5L30 4L24 28L15.4 21.7L10.5 27L10 18.5Z" />
        <path stroke="currentColor" fill="#ffe0d3" d="M10 18.5L30 4L14.2 20.8L10.5 27Z" />
      </svg>
      {telegram}
    </a>
  {/if}
  <a class="letter-link" {href} data-shot="portrait">
    <svg
      viewBox="0 0 32 32"
      width="32"
      height="32"
      fill="#fffdf7"
      stroke="#37302c"
      stroke-width="1.65"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M24.5 9V3.5H3V28.5H24.5V22M7 8.5H19.5M7 13H16.5M7 17.5H12.5" />
      <path
        stroke="currentColor"
        fill="#ffe0d3"
        d="M15 20.25L26 9.25L29.75 13L18.75 24L13.75 25.25ZM23.75 11.5L27.5 15.25M15 20.25L18.75 24"
      />
    </svg>
    {message}
  </a>
</div>
<div class="print-contact">
  {t('profile_name')}
  {#if email}
    <a href={email.href}>{email.label}</a>
  {/if}
</div>
