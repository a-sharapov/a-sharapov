<!-- @component
Канал обращения в схеме ИИ-ассистента: выбор канала показывает его сценарий (CSS по `:checked`).
-->
<script lang="ts">
  let { name = '', icon = '', label = '', checked = false } = $props();
</script>

<label
  ><input type="radio" name="case" value={name} {checked} autocomplete="off" />
  <span data-icon={icon || name} aria-hidden="true"></span>{label}</label
>
