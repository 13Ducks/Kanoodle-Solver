<script>
  import { onDestroy } from "svelte";
  import { emptyBoard } from "../lib/pieces.js";

  export let board;
  export let edition;
  export let excluded;
  export let findAllSolutionsEnabled;
  export let onResult;
  export let onReset;

  let worker = null;
  let status = "";
  let solutions = [];
  let index = 0;
  let limitReached = false;

  export function cancelSearch() {
    if (!worker) return;
    worker.terminate();
    worker = null;
    status = "";
  }

  // A result belongs to exactly one board. Terminating a search also stops
  // expensive backtracking as soon as the user resets or changes the puzzle.
  export function invalidate(message = "") {
    cancelSearch();
    solutions = [];
    index = 0;
    limitReached = false;
    status = message;
  }

  onDestroy(cancelSearch);

  export function run(kind, minutes = 0) {
    const countOnly = kind === "check";
    const random = kind === "random";
    const findAll = findAllSolutionsEnabled && (countOnly || kind === "solve");
    const labels = {
      random: "Randomizing…",
      check: findAll ? "Counting…" : "Checking…",
      hint: "Solving…",
      solve: "Solving…",
    };
    invalidate(labels[kind]);

    try {
      const job = new Worker(new URL("./solver.worker.js", import.meta.url), { type: "module" });
      worker = job;
      job.onerror = () => {
        if (worker === job) invalidate("Solver failed. Please try again.");
      };
      job.onmessage = ({ data }) => {
        if (worker !== job) return;
        cancelSearch();
        if (!data.count) {
          status = "Not Solvable";
          return;
        }
        limitReached = data.limitReached;
        status = random ? "Good luck!" : "Solvable";
        if (findAll) {
          status = `${data.count}${limitReached ? "+" : ""} solution${data.count === 1 ? "" : "s"}${countOnly ? "" : " found"}`;
        }
        if (countOnly) return;
        if (kind === "solve") solutions = data.solutions;
        onResult(kind, data.solutions[0], minutes);
      };
      job.postMessage({
        board: random ? emptyBoard() : board,
        options: { edition, excluded, findAll, countOnly },
      });
    } catch {
      invalidate("Could not start the solver. Please try again.");
    }
  }

  function navigate(step) {
    index = (index + step + solutions.length) % solutions.length;
    onResult("solve", solutions[index]);
  }
</script>

<div class="solve">
  <div class="button-container">
    <div class="button-row">
      <button on:click={() => run("check")} class="solvable-btn">
        {findAllSolutionsEnabled ? "Count" : "Solvable?"}
      </button>
      <button on:click={() => run("hint")}>Hint</button>
      <button on:click={() => run("solve")}>Solve</button>
    </div>
    <div class="button-row">
      <button on:click={() => run("random")}>Random Game</button>
      <button on:click={onReset}>Reset</button>
    </div>
  </div>
  {#if solutions.length > 1}
    <div class="solution-nav">
      <button aria-label="Previous solution" on:click={() => navigate(-1)}>◀</button>
      <span>{index + 1} / {solutions.length}{limitReached ? "+" : ""}</span>
      <button aria-label="Next solution" on:click={() => navigate(1)}>▶</button>
    </div>
  {/if}
  <h2 role="status">{status}</h2>
</div>

<style>
  .solve,
  .button-container,
  .button-row,
  .solution-nav {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
  }
  .solve,
  .button-container {
    flex-direction: column;
    width: 100%;
  }
  .solve {
    padding-top: 20px;
  }
  .button-row {
    flex-wrap: wrap;
  }
  button {
    touch-action: manipulation;
  }
  .solvable-btn {
    min-width: 7em;
  }
  h2 {
    margin: 0;
    text-align: center;
  }
  .solution-nav {
    gap: 12px;
    padding: 8px 16px;
    border-radius: 8px;
    background: var(--button-bg-color);
    border: 1px solid var(--control-border, var(--text-color));
    font-weight: bold;
  }
  .solution-nav button {
    padding: 6px 12px;
    font-size: 14px;
  }
  @media (min-width: 768px) {
    .button-container {
      flex-direction: row;
    }
  }
  @media (min-width: 769px) and (max-height: 760px) {
    .solve {
      flex-flow: row wrap;
      padding-top: 0;
    }
    .solution-nav {
      padding: 4px 8px;
    }
    h2 {
      font-size: 1rem;
    }
  }
  @media (max-width: 480px) {
    h2 {
      font-size: 1rem;
    }
  }
</style>
