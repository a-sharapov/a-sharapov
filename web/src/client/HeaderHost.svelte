<script lang="ts">
  import type { NavItem } from '#lib/common/types.ts';
  import Header from '#lib/components/@Layout/Header/Header.svelte';
  import type { Dictionary } from '#lib/i18n/context.ts';
  import { route } from './router.svelte.ts';

  interface IHeaderHost {
    t: Dictionary;
    nav: NavItem[];
  }

  let { t, nav }: IHeaderHost = $props();
</script>

<Header {t} {nav} slug={route.data.missing ? '404' : route.data.slug} />
