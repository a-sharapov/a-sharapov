<!-- @component
Выбранная комплектация текстом: варианты лежат в атрибутах, нужный показывает CSS по выбору в `Pick`.
-->
<script lang="ts">
  let { unit = '', light = '', dark = '' } = $props();

  const _label = (count) => `${count} ${unit}`;
</script>

<span
  class="kit"
  data-k2={_label(2)}
  data-k3={_label(3)}
  data-k4={_label(4)}
  data-light={light}
  data-dark={dark}
  ><span>{_label(3)}, {light}</span></span
>
