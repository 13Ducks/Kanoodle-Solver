<script>
  import { onMount } from "svelte";
  import confetti from "canvas-confetti";
  import Solver from "./Solver.svelte";
  import Sidebar from "./Sidebar.svelte";
  import SettingsModal from "./SettingsModal.svelte";
  import { attachDrag } from "../lib/drag.js";
  import {
    cycle,
    editions,
    emptyBoard,
    flip,
    pieceNames,
    pieces,
    place,
    rotate,
    shuffled,
    withoutPiece,
  } from "../lib/pieces.js";
  import { formatTime, readTimer, startTimer, stopTimer } from "../lib/timer.js";

  const SETTINGS_KEY = "kanoodle-settings";
  let settingsLoaded = false;
  let isLightMode = false;
  let timerEnabled = false;
  let edition = "classic";
  let findAllSolutionsEnabled = false;
  let randomPieceCount = 2;
  let sidebarOpen = false;

  let root;
  let solver;
  let drag;
  let board = emptyBoard();
  let shapes = Object.fromEntries(
    Object.entries(pieces).map(([name, piece]) => [name, piece.shape]),
  );
  let selectedPiece = null;
  let draggedPiece = null;
  let preview;
  const circles = emptyBoard();
  let highlighted = new Set();
  let hoverRow = null;
  let hoverCol = null;
  let assisted = false;
  let challenge = null;
  let timer = startTimer();
  let time = readTimer(timer);
  let celebration = [];

  $: activePieceKeys = pieceNames(edition);
  $: placed = new Set(board.flat().filter(Boolean));
  $: updateHighlights(shapes[draggedPiece], hoverRow, hoverCol);

  // Only touch the cells entering or leaving the footprint, including on R/F.
  function updateHighlights(shape, row, col) {
    const next = new Set();
    if (shape && row !== null) {
      shape.forEach((line, r) => {
        line.forEach((filled, c) => {
          const circle = circles[row + r]?.[col + c];
          if (filled && circle) next.add(circle);
        });
      });
    }
    for (const circle of highlighted) {
      if (!next.has(circle)) circle.classList.toggle("hovered", false);
    }
    for (const circle of next) {
      if (!highlighted.has(circle)) circle.classList.toggle("hovered", true);
    }
    highlighted = next;
  }

  onMount(() => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
    } catch {
      // Storage can be unavailable in private browsing.
    }
    isLightMode = saved.isLightMode ?? window.matchMedia("(prefers-color-scheme: light)").matches;
    timerEnabled = saved.timerEnabled === true;
    if (Object.hasOwn(editions, saved.edition)) edition = saved.edition;
    else if (saved.fanEditionEnabled === true) edition = "fan";
    findAllSolutionsEnabled = saved.findAllSolutionsEnabled === true;
    if (
      Number.isInteger(saved.randomPieceCount) &&
      saved.randomPieceCount >= 1 &&
      saved.randomPieceCount <= 6
    ) {
      randomPieceCount = saved.randomPieceCount;
    }
    sidebarOpen = saved.sidebarOpen !== false;
    settingsLoaded = true;

    drag = attachDrag(root, {
      start(name) {
        solver.cancelSearch();
        selectedPiece = null;
        draggedPiece = name;
      },
      action(kind) {
        transform(draggedPiece, kind === "rotate" ? rotate : flip);
      },
      move(x, y, cell) {
        preview.style.setProperty("transform", `translate3d(${x}px, ${y}px, 0)`);
        hoverRow = cell?.row ?? null;
        hoverCol = cell?.col ?? null;
      },
      drop(cell) {
        commitMove(draggedPiece, cell);
      },
      end() {
        draggedPiece = null;
        hoverRow = hoverCol = null;
      },
    });
    const interval = setInterval(refreshTime, 1000);
    document.addEventListener("visibilitychange", refreshTime);
    return () => {
      drag.destroy();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshTime);
      celebration.forEach(clearTimeout);
    };
  });

  $: if (settingsLoaded) {
    document.documentElement.classList.toggle("light-mode", isLightMode);
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          isLightMode,
          timerEnabled,
          edition,
          findAllSolutionsEnabled,
          randomPieceCount,
          sidebarOpen,
        }),
      );
    } catch {
      // Keep the current session usable even when storage is full.
    }
  }

  function refreshTime() {
    time = readTimer(timer);
    if (!challenge || !time.expired) return false;
    drag.cancel();
    selectedPiece = null;
    board = challenge.solution;
    assisted = true;
    solver.invalidate("Time's up!");
    finishGame();
    return true;
  }

  function finishGame() {
    challenge = null;
    timer = stopTimer(timer);
    time = readTimer(timer);
  }

  function cancelChallenge() {
    challenge = null;
    timer = startTimer();
    time = readTimer(timer);
  }

  function newGame(solution = null, minutes = 0) {
    drag.cancel();
    selectedPiece = null;
    assisted = false;
    celebration.forEach(clearTimeout);
    const chosen = new Set(
      solution ? shuffled(new Set(solution.flat())).slice(0, randomPieceCount) : [],
    );
    board = solution
      ? solution.map((row) => row.map((name) => (chosen.has(name) ? name : null)))
      : emptyBoard();
    challenge = minutes ? { solution, chosen } : null;
    timer = startTimer(minutes);
    time = readTimer(timer);
    solver.invalidate(solution ? "Good luck!" : "");
  }

  function applyResult(kind, solution, minutes) {
    if (kind === "random") {
      newGame(solution, minutes);
      return;
    }
    if (refreshTime()) return;
    drag.cancel();
    selectedPiece = null;
    assisted = true;
    if (kind === "hint") {
      const hint = activePieceKeys.find(
        (name) => !placed.has(name) && solution.some((row) => row.includes(name)),
      );
      board = board.map((row, r) => row.map((cell, c) => (solution[r][c] === hint ? hint : cell)));
    } else {
      board = solution;
    }
    if (board.every((row) => row.every(Boolean))) finishGame();
  }

  function changeEdition({ detail: nextEdition }) {
    if (edition === nextEdition) return;
    drag.cancel();
    selectedPiece = null;
    solver.invalidate();
    if (challenge) cancelChallenge();
    for (const name of editions[edition].bonus) board = withoutPiece(board, name);
    edition = nextEdition;
  }

  function transform(name, operation) {
    shapes[name] = operation(shapes[name]);
  }

  function select(name) {
    if (selectedPiece === name) shapes[name] = cycle(name, shapes[name]);
    else selectedPiece = name;
  }

  function handleKey(event) {
    if (event.key === "Escape") {
      drag.cancel();
      selectedPiece = null;
      return;
    }
    const name = draggedPiece ?? selectedPiece;
    if (
      !name ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.target instanceof HTMLInputElement
    )
      return;
    if (event.key.toLowerCase() === "r") transform(name, rotate);
    if (event.key.toLowerCase() === "f") transform(name, flip);
  }

  function clearSelection(event) {
    if (!event.target.closest(".piece-container, .circle")) selectedPiece = null;
  }

  function commitMove(name, cell) {
    if (!name || refreshTime()) return;
    if (!cell && !placed.has(name)) return;
    const next = cell
      ? place(board, name, shapes[name], cell.row, cell.col)
      : withoutPiece(board, name);
    if (!next) return;
    board = next;
    selectedPiece = null;
    if (challenge?.chosen.has(name)) {
      cancelChallenge();
      solver.invalidate("Challenge failed: preplaced piece removed");
    } else if (board.every((row) => row.every(Boolean))) {
      finishGame();
      solver.invalidate("Congratulations!");
      if (!assisted) celebrate();
      assisted = true;
    } else {
      solver.invalidate();
    }
  }

  function celebrate() {
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    celebration = Array.from({ length: 5 }, (_, i) =>
      setTimeout(() => {
        confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 } });
        confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 } });
      }, i * 250),
    );
  }
</script>

<svelte:window on:keyup={handleKey} on:click={clearSelection} />

<div class="full-app" bind:this={root}>
  <Sidebar bind:isOpen={sidebarOpen} />
  <div class="controls">
    <div class="timer-container">
      {#if timerEnabled || challenge}
        <div
          class="timer"
          class:countdown-mode={challenge && time.remaining > timer.duration / 2}
          class:countdown-warning={challenge &&
            time.remaining <= timer.duration / 2 &&
            time.remaining > 10}
          class:urgent={challenge && time.remaining <= 10}
        >
          {formatTime(challenge ? time.remaining : time.elapsed)}
        </div>
      {/if}
      {#if challenge}
        <button
          class="cancel-challenge-btn"
          on:click={cancelChallenge}
          title="Cancel Challenge"
          aria-label="Cancel challenge"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      {/if}
      <div class="settings-anchor">
        <SettingsModal
          bind:isLightMode
          bind:timerEnabled
          {edition}
          bind:findAllSolutionsEnabled
          bind:randomPieceCount
          countdownActive={!!challenge}
          on:changeEdition={changeEdition}
          on:toggleFindAll={() => solver.invalidate()}
          on:startChallenge={(e) => solver.run("random", e.detail.minutes)}
        />
      </div>
    </div>
  </div>

  <div class="board">
    {#each board as row, r (r)}
      <div class="row">
        {#each row as cell, c (c)}
          <button
            class="circle"
            bind:this={circles[r][c]}
            style:background-color={cell && cell !== draggedPiece
              ? pieces[cell].color
              : "var(--piece-color)"}
            data-piece={cell ?? ""}
            data-row={r}
            data-col={c}
            tabindex={selectedPiece ? 0 : -1}
            aria-label={`Row ${r + 1}, column ${c + 1}, ${cell ?? "empty"}`}
            on:click={() => commitMove(selectedPiece, { row: r, col: c })}
          ></button>
        {/each}
      </div>
    {/each}
  </div>

  <div class="pieces">
    {#each activePieceKeys as name (name)}
      <div class="piece-container">
        <button
          class="piece piece-{name}"
          class:selected={selectedPiece === name}
          class:dragging={draggedPiece === name}
          disabled={placed.has(name) && draggedPiece !== name}
          data-piece={name}
          aria-label={`Piece ${name}`}
          aria-pressed={selectedPiece === name}
          on:click={() => select(name)}
        >
          {#each shapes[name] as row, r (r)}
            <span class="piece-row">
              {#each row as cell, c (c)}
                <span
                  class="piece-cell"
                  style:background-color={cell ? pieces[name].color : "transparent"}
                ></span>
              {/each}
            </span>
          {/each}
        </button>
        <div class="piece-buttons">
          <button on:click={() => transform(name, rotate)}>Rotate</button>
          <button on:click={() => transform(name, flip)}>Flip</button>
        </div>
      </div>
    {/each}
  </div>

  {#if draggedPiece}
    <div class="drag-preview" bind:this={preview} aria-hidden="true">
      <div class="drag-preview-inner">
        {#each shapes[draggedPiece] as row, r (r)}
          <div class="piece-row">
            {#each row as cell, c (c)}
              <div
                class="piece-cell"
                style:background-color={cell ? pieces[draggedPiece].color : "transparent"}
              ></div>
            {/each}
          </div>
        {/each}
      </div>
    </div>
    <div class="drag-actions" aria-hidden="true">
      <div class="drag-action-btn" data-action="rotate">
        <span class="drag-action-icon">↻</span>
        <span class="drag-action-label">Rotate</span>
      </div>
      <div class="drag-action-btn" data-action="flip">
        <span class="drag-action-icon">⇋</span>
        <span class="drag-action-label">Flip</span>
      </div>
    </div>
  {/if}
  <Solver
    bind:this={solver}
    {board}
    {edition}
    {findAllSolutionsEnabled}
    onResult={applyResult}
    onReset={() => newGame()}
  />
</div>

<style>
  .full-app {
    display: flex;
    flex-direction: column;
    gap: 15px;
    margin: 0 auto;
    padding: 60px 10px 40px;
    max-width: 100%;
    box-sizing: border-box;
  }
  .board,
  .piece-container {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .row,
  .piece-row {
    display: flex;
    justify-content: center;
  }
  .circle {
    width: 30px;
    height: 30px;
    padding: 5px;
    border: none;
    border-radius: 50%;
    box-sizing: content-box;
    background-clip: content-box;
    -webkit-tap-highlight-color: transparent;
  }
  .circle:focus:not(:focus-visible) {
    outline: none;
  }
  .circle:global(.hovered) {
    opacity: 0.2;
  }
  .pieces {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
    gap: 10px;
    padding: 0 10px;
    margin-top: 20px;
  }
  .piece {
    cursor: move;
    margin-bottom: 5px;
    padding: 5px;
    border: 2px solid transparent;
    border-radius: 0;
    background: transparent;
  }
  .piece.selected {
    border-color: var(--button-text-color);
  }
  .piece:disabled {
    cursor: not-allowed;
    opacity: 0.1;
  }
  .piece:not(:disabled),
  .circle:not([data-piece=""]) {
    touch-action: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
  .piece-row,
  .piece-cell {
    pointer-events: none;
  }
  .piece-cell {
    width: 20px;
    height: 20px;
  }
  .piece-buttons {
    display: flex;
    justify-content: center;
    gap: 5px;
  }
  .piece-buttons button {
    padding: 5px 10px;
    font-size: 12px;
    touch-action: manipulation;
  }
  .drag-preview {
    position: fixed;
    top: 0;
    left: 0;
    transform: translate3d(-9999px, -9999px, 0);
    pointer-events: none;
    z-index: 9999;
    will-change: transform;
  }
  .drag-preview-inner {
    transform: translate(-50%, -50%);
    padding: 4px;
    opacity: 0.95;
  }
  .drag-actions {
    position: fixed;
    left: 50%;
    /* Clear both the mobile anchor ad and home indicator. */
    bottom: calc(env(safe-area-inset-bottom, 0px) + 4.5rem);
    transform: translateX(-50%);
    display: flex;
    gap: 10px;
    z-index: 9998;
    padding: 6px;
    border-radius: 12px;
    background: rgba(20, 20, 20, 0.85);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
    animation: drag-actions-in 0.18s ease-out;
  }
  @media (min-width: 1024px) {
    .drag-actions {
      left: auto;
      right: 1.25rem;
      bottom: auto;
      top: 50%;
      transform: translateY(-50%);
      flex-direction: column;
    }
  }
  .drag-action-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 84px;
    min-height: 60px;
    padding: 9px 15px;
    border-radius: 10px;
    background: var(--button-bg-color);
    color: var(--button-text-color);
    border: 2px dashed transparent;
    cursor: grab;
    user-select: none;
    touch-action: none;
    transition:
      transform 0.1s ease,
      border-color 0.1s ease;
  }
  .drag-action-btn:hover,
  .drag-action-btn:active {
    border-color: rgba(255, 255, 255, 0.9);
    transform: translateY(-2px) scale(1.05);
  }
  .drag-action-icon {
    font-size: 21px;
    font-weight: bold;
    line-height: 1;
    pointer-events: none;
  }
  .drag-action-label {
    font-size: 12px;
    margin-top: 3px;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    pointer-events: none;
  }
  @keyframes drag-actions-in {
    from {
      opacity: 0;
    }
    to {
      opacity: 1;
    }
  }
  .controls {
    position: absolute;
    top: 1rem;
    right: 1rem;
    z-index: 2;
  }
  .timer-container {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .cancel-challenge-btn {
    color: var(--text-color);
    padding: 4px 8px;
    border-radius: 6px;
    touch-action: manipulation;
  }
  .cancel-challenge-btn:hover {
    opacity: 0.85;
  }
  .timer {
    font-size: 1rem;
    font-weight: bold;
    padding: 4px 10px;
    border-radius: 6px;
    transition: all 0.3s ease;
  }
  .timer.countdown-mode {
    background: linear-gradient(135deg, #2d7d46, #236b3a);
    color: white;
    animation: pulse-glow 2s ease-in-out infinite;
    --glow: #2d7d46;
  }
  .timer.countdown-warning {
    background: linear-gradient(135deg, #e6a817, #cc8f00);
    color: white;
    animation: pulse-glow 1.5s ease-in-out infinite;
    --glow: #e6a817;
  }
  .timer.urgent {
    background: linear-gradient(135deg, #d94a4a, #bd3535);
    color: white;
    animation: pulse-glow 0.5s ease-in-out infinite;
    --glow: #d94a4a;
  }
  @keyframes pulse-glow {
    50% {
      box-shadow: 0 0 15px var(--glow);
    }
  }
  @media (max-width: 768px) {
    .circle {
      width: min(25px, calc((100vw - 20px) / 11 - 10px));
      height: auto;
      aspect-ratio: 1;
    }
    .piece-cell {
      width: 15px;
      height: 15px;
    }
    .piece-buttons button {
      padding: 3px 6px;
      font-size: 11px;
    }
    .board {
      transform: scale(0.9);
      margin: 0 auto;
    }
    .controls {
      position: static;
      width: 100%;
      order: -1;
    }
    .timer-container {
      justify-content: center;
      position: relative;
      min-height: 34px;
    }
    .settings-anchor {
      position: absolute;
      right: 0.5rem;
      top: 0;
      bottom: 0;
      display: flex;
      align-items: center;
    }
  }
  @media (max-width: 480px) {
    .board {
      transform: scale(0.8);
    }
    .piece-container {
      max-width: 90px;
    }
    .drag-action-btn {
      min-width: 72px;
      min-height: 52px;
      padding: 7px 12px;
    }
    .drag-action-icon {
      font-size: 19px;
    }
    .drag-action-label {
      font-size: 11px;
    }
  }
</style>
