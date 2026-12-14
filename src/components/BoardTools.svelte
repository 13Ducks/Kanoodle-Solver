<script>
  import { onDestroy } from "svelte";

  export let canUndo;
  export let canRedo;
  export let undo;
  export let redo;
  export let hash;

  let copied = "";
  let timeout;
  onDestroy(() => clearTimeout(timeout));

  async function copyLink() {
    const url = new URL(location.href);
    url.hash = hash;
    try {
      await navigator.clipboard.writeText(url.href);
      copied = url.hash;
      clearTimeout(timeout);
      timeout = setTimeout(() => (copied = ""), 1800);
    } catch {
      // Local HTTP previews and browsers without clipboard permission.
      window.prompt("Copy this puzzle link:", url.href);
    }
  }
</script>

<div class="board-tools">
  <button aria-label="Undo" title="Undo (Ctrl/⌘ Z)" disabled={!canUndo} on:click={undo}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 4 3 10l6 6M3 10h11a7 7 0 0 1 7 7v2" />
    </svg>
  </button>
  <button aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)" disabled={!canRedo} on:click={redo}>
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="m15 4 6 6-6 6m6-6H10a7 7 0 0 0-7 7v2" />
    </svg>
  </button>
  <button class="copy" on:click={copyLink} aria-live="polite" title="Copy link">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {#if copied === hash}
        <path d="m4 12 5 5L20 6" />
      {:else}
        <path
          d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 1 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 1 0 7 7L12 19"
        />
      {/if}
    </svg>
    <span>{copied === hash ? "Copied!" : "Copy link"}</span>
  </button>
</div>

<style>
  .board-tools {
    display: flex;
    align-self: center;
    gap: 4px;
  }
  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    color: var(--text-color);
    background: transparent;
    width: 40px;
    height: 40px;
    font-size: 14px;
    padding: 0;
    touch-action: manipulation;
  }
  button:disabled {
    opacity: 0.3;
    border-color: transparent;
    cursor: default;
  }
  .copy {
    width: 108px;
    background: var(--button-bg-color);
    margin-left: 6px;
  }
  svg {
    width: 18px;
    height: 18px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  @media (max-width: 480px) {
    :global(header.timed) .copy {
      width: 40px;
      margin-left: 0;
    }
    :global(header.timed) .copy span {
      position: absolute;
      clip-path: inset(50%);
    }
  }
</style>
