<script>
  import { editions, pieces } from "../lib/pieces.js";
  import { parsePuzzle } from "../lib/progress.js";

  export let openExample;
  export let challengeActive;

  // Store solved boards as share codes so rendering the FAQ never runs a search.
  const examples = [
    "#p=1.classic.l528.L700.S034.i011.N113.V320.P708.U105.W326.X015.Y501.I01a",
    "#p=1.fan.l222.L210.i030.N435.V328.P100.U108.W315.Y504.I141.m318.M203",
    "#p=1.magenta.l700.L630.i011.N420.P108.U229.W116.X027.Y734.I102.F113.Z205",
  ].map(parsePuzzle);
</script>

<details id="faq">
  <summary>Frequently asked questions</summary>

  <details>
    <summary>How do I solve a Kanoodle puzzle?</summary>
    <p>
      Start with the pieces shown in your booklet. Look for a tight spot where only one or two
      shapes could fit and try those first. If you get stuck, tap <b>Hint</b> to see just the next piece
      without giving away the rest.
    </p>
  </details>

  <details>
    <summary>Where can I find Kanoodle answers and solutions?</summary>
    <p>
      Copy the starting pieces from your booklet onto the board and tap <b>Solve</b>. You might get
      a different answer than the one in the booklet. Some puzzles have more than one!
      {#if challengeActive}
        You can try the examples below once you finish or cancel your timed challenge.
      {:else}
        Tap an example below to open it, then <b>Undo</b> to get back to your puzzle.
      {/if}
    </p>
    <div class="examples">
      {#each examples as example (example.edition)}
        <button
          disabled={challengeActive}
          on:click={() => openExample(example)}
          aria-label={`Open ${editions[example.edition].label} solution`}
        >
          <svg viewBox="0 0 110 50" aria-hidden="true">
            {#each example.board as row, r (r)}
              {#each row as name, c (c)}
                <circle cx={5 + c * 10} cy={5 + r * 10} r="4.3" fill={pieces[name].color} />
              {/each}
            {/each}
          </svg>
          {editions[example.edition].label}
        </button>
      {/each}
    </div>
  </details>

  <details>
    <summary>Is every Kanoodle puzzle solvable?</summary>
    <p>
      Every <b>Random Game</b> starts with a solved board and takes some pieces away, so there’s
      always a way to finish it. If you’ve added a few pieces yourself, tap <b>Solvable?</b> to check
      whether you’re still on track.
    </p>
  </details>

  <details>
    <summary>Why does my board say “Not Solvable”?</summary>
    <p>
      You’ll need to move at least one piece to finish the puzzle. Try <b>Undo</b> and check again. If
      you’ve just copied a puzzle from the booklet, double-check that none of the pieces are flipped or
      one space off.
    </p>
  </details>

  <details>
    <summary>How many solutions does Kanoodle have?</summary>
    <p>
      An empty Classic board has over 1,000 solutions. With a few pieces in place, you might be down
      to just one. To check yours, turn on <b>Find all solutions</b> in Settings, then tap
      <b>Count</b>. The solver stops counting at 1,000.
    </p>
  </details>

  <details>
    <summary>Can I play Kanoodle online for free?</summary>
    <p>
      Yep! Just tap <b>Random Game</b> to start. No account needed. You can also set a timer or change
      how many pieces you start with in Settings.
    </p>
  </details>

  <details>
    <summary>How do I use the black Fan Edition pieces?</summary>
    <p>
      Tap the gear in the top right and switch <b>Game edition</b> to Fan Edition or Magenta Fan
      Edition. Not sure which one you have? Pick the one whose two black pieces match yours. Choose
      <b>Both Fan Editions</b>
      to mix all four. If your puzzle leaves out specific pieces, select them under
      <b>Exclude pieces</b>.
    </p>
  </details>

  <details>
    <summary>Does this solver support 3D pyramid puzzles?</summary>
    <p>No, it only works with the flat 5 × 11 board.</p>
  </details>
</details>

<style>
  #faq {
    border-bottom: 1px solid var(--divider-color, rgb(255 255 255 / 15%));
    font-size: 0.9rem;
  }
  #faq > summary {
    font-size: 1rem;
    font-weight: 600;
  }
  details {
    border-top: 1px solid var(--divider-color, rgb(255 255 255 / 15%));
  }
  summary {
    padding: 0.7rem 0;
    color: var(--text-color);
    cursor: pointer;
    font-weight: 500;
  }
  p {
    margin: 0 0 1rem;
  }
  .examples {
    display: grid;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }
  button {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    text-align: left;
    font-size: 0.8rem;
    padding: 0.5rem;
    border-color: var(--control-border, var(--piece-color));
  }
  button:enabled:hover {
    border-color: var(--accent-color, var(--text-color));
  }
  button:disabled {
    cursor: default;
    opacity: 0.6;
  }
  svg {
    width: 6rem;
    flex-shrink: 0;
    stroke: currentColor;
    stroke-opacity: 0.35;
    stroke-width: 0.4;
  }
</style>
