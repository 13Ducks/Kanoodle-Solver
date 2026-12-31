<script>
  import { pieces } from "../lib/pieces.js";

  export let name;
  export let isLightMode;
  $: shape = pieces[name].shape;
</script>

<svg width={shape[0].length * 10} height={shape.length * 10} aria-hidden="true">
  {#each shape as row, r (r)}
    {#each row as filled, c (c)}
      {#if filled}
        <circle
          cx={c * 10 + 5}
          cy={r * 10 + 5}
          r={isLightMode ? 4 : 4.5}
          fill={pieces[name].color}
          stroke={isLightMode ? "none" : "#888"}
        />
      {/if}
    {/each}
  {/each}
</svg>
