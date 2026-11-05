<!-- @component
Документ на листе A4: резюме и политика данных.
-->
<script lang="ts">
  import Layout from '$components/Layout';
  import Content from '$core/Content';

  let { page } = $props();
</script>

<Layout {page}>
  <article class="sheet" data-shot="resume" data-layout="article"><Content of={page} /></article>
</Layout>
