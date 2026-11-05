<!-- @component
«Услуги» на развороте скетчбука: две страницы `<div class="page">` в тексте, рисунки — `[[Art name="…"]]`.
-->
<script lang="ts">
  import Layout from '$components/Layout';
  import Content from '$core/Content';

  let { page } = $props();
</script>

<Layout {page}>
  <article class="sheet" data-shot="sketchbook" data-layout="article">
    <Content of={page} />
  </article>
</Layout>
