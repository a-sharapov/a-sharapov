<script lang="ts">
  import { SCENE_MEDIA } from '#lib/common/constants.ts';
  import { shell } from '#lib/common/shell.svelte.ts';
  import type { ContactRecord, NavItem } from '#lib/common/types.ts';
  import Island from '#lib/components/@UX/Island/Island.svelte';
  import type { Dictionary } from '#lib/i18n/context.ts';
  import { route } from './router.svelte.ts';

  interface IViewerHost {
    t: Dictionary;
    contacts: ContactRecord[];
    nav: NavItem[];
  }

  let { t, contacts, nav }: IViewerHost = $props();

  const loadViewer = () => import('#lib/components/@Viewer/Viewer.svelte');
  const loadVideo = () => import('#lib/components/@Viewer/Video/VideoViewer.svelte');
  const _LOADERS = { '3d': loadViewer, video: loadVideo, choose: undefined };

  const mode = $derived(shell.choosing ? 'choose' : shell.scene);
</script>

{#key mode}
  <Island
    when="media"
    query={SCENE_MEDIA}
    load={_LOADERS[mode]}
    props={{
      t,
      shot: route.data.missing ? 'tablet' : route.data.shot,
      notFound: route.data.missing,
      contacts,
      nav,
    }}
  >
    {#snippet fallback()}
      <div class="viewer" data-phase="boot" aria-hidden="true"></div>
    {/snippet}
  </Island>
{/key}
