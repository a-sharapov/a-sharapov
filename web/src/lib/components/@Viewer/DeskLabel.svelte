<script lang="ts">
  interface IDeskLabel {
    title: string;
    on: boolean;
    x: number;
    y: number;
  }

  let { title, on, x, y }: IDeskLabel = $props();
</script>

<span
  class="desk-label"
  aria-hidden="true"
  data-on={on ? '' : undefined}
  style:--x="{x}px"
  style:--y="{y}px"
>
  {title}
</span>
