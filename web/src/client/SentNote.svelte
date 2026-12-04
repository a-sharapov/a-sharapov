<script lang="ts">
  import { localize } from '#lib/common/utils.ts';
  import type { Dictionary } from '#lib/i18n/context.ts';
  import { route } from './router.svelte.ts';
  import { inquiry } from './sent.svelte.ts';

  interface ISentNote {
    t: Dictionary;
  }

  let { t }: ISentNote = $props();

  const _KEY = 'inquiry.trace';

  const text = $derived(((value) => (value === _KEY ? '' : value))(localize(t)(_KEY)));
  const shown = $derived(inquiry.sent && route.data.slug === 'index' && !route.data.missing);
</script>

<p class="sent-note" role="status" data-shown={shown ? '' : undefined}>{shown ? text : ''}</p>
