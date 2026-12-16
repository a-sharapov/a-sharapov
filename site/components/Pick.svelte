<!-- @component
Выбор комплектации на развороте «Услуг»: число модулей и корпус. Рисунки и текст заявки меняет CSS по `:checked`.
-->
<script lang="ts">
  let { group = '', count = '', unit = '', tone = '' } = $props();

  const _COUNTS = ['2', '3', '4'];
  const _DEFAULT = '3';
</script>

<span class="pick" role="group" aria-label={group}
  ><span class="counts" role="radiogroup" aria-label={count}
    >{#each _COUNTS as value (value)}
      <label
        ><input type="radio" name="kit" {value} checked={value === _DEFAULT} autocomplete="off" />
        {value}</label
      >
    {/each}</span
  ><span class="unit">{unit}</span
  ><label class="tone"><input type="checkbox" name="tone" autocomplete="off" />{tone}</label></span
>
