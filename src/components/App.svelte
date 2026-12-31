<script>
  import { onMount } from "svelte";
  import confetti from "canvas-confetti";
  import BoardTools from "./BoardTools.svelte";
  import Faq from "./Faq.svelte";
  import Solver from "./Solver.svelte";
  import Sidebar from "./Sidebar.svelte";
  import SettingsModal from "./SettingsModal.svelte";
  import { attachDrag, trayAnchor } from "../lib/drag.js";
  import { loadProgress, parsePuzzle, puzzleHash, saveProgress } from "../lib/progress.js";
  import {
    alignedShapes,
    cycle,
    editions,
    emptyBoard,
    fits,
    flip,
    initialShapes,
    originOf,
    pieceNames,
    pieces,
    place,
    rotate,
    shuffled,
    withoutPiece,
  } from "../lib/pieces.js";
  import { formatTime, readTimer, startTimer, stopTimer } from "../lib/timer.js";

  export let replaceUrl;

  const SETTINGS_KEY = "kanoodle-settings";
  let settingsLoaded = false;
  let isLightMode = false;
  let timerEnabled = false;
  let edition = "classic";
  let excluded = [];
  let findAllSolutionsEnabled = false;
  let randomPieceCount = 2;
  let sidebarOpen = false;

  let root;
  let solver;
  let drag;
  let board = emptyBoard();
  let shapes = initialShapes();
  let past = [];
  let future = [];
  let selectedPiece = null;
  let draggedPiece = null;
  let dragShape;
  let anchor;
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
  $: hash = puzzleHash(edition, board, shapes, excluded);
  $: if (settingsLoaded) {
    if (location.hash !== hash) replaceUrl(hash);
    saveProgress({ hash, timer, assisted, challenge, edition, shapes, placed });
  }
  $: targetRow = hoverRow === null ? null : hoverRow - anchor.row;
  $: targetCol = hoverCol === null ? null : hoverCol - anchor.col;
  $: invalid = targetRow !== null && !fits(board, draggedPiece, dragShape, targetRow, targetCol);
  $: updateHighlights(dragShape, targetRow, targetCol);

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
    drag = attachDrag(root, {
      start(source, cell, x, y) {
        solver.cancelSearch();
        selectedPiece = null;
        draggedPiece = source.dataset.piece;
        dragShape = shapes[draggedPiece];
        if (cell) {
          const origin = originOf(board, draggedPiece);
          anchor = { row: cell.row - origin.row, col: cell.col - origin.col };
        } else {
          anchor = trayAnchor(source, dragShape, x, y);
        }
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
        // Pointerup can arrive before the last animation frame.
        const origin = cell && { row: cell.row - anchor.row, col: cell.col - anchor.col };
        commitMove(draggedPiece, origin, dragShape);
      },
      end() {
        draggedPiece = null;
        dragShape = null;
        hoverRow = hoverCol = null;
      },
    });
    const progress = loadProgress(location.hash);
    if (progress) restore(progress);
    sidebarOpen = !location.hash.startsWith("#p=") && saved.sidebarOpen !== false;
    settingsLoaded = true;
    const interval = setInterval(refreshTime, 1000);
    document.addEventListener("visibilitychange", refreshTime);
    return () => {
      drag.destroy();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshTime);
      celebration.forEach(clearTimeout);
    };
  });

  function openLink() {
    const puzzle = parsePuzzle(location.hash);
    if (!puzzle) {
      replaceUrl(hash);
      return;
    }
    past = future = [];
    sidebarOpen = false;
    restore(puzzle);
  }

  function openExample(puzzle) {
    remember();
    sidebarOpen = false;
    restore({ ...puzzle, assisted: true, timer: stopTimer(startTimer()) });
    window.scrollTo(0, 0);
  }

  // Boards and shapes are replaced, never mutated. History can safely share them.
  function snapshot() {
    return { board, shapes, edition, excluded, assisted, timer, challenge };
  }

  function remember() {
    past = [...past.slice(-99), snapshot()];
    future = [];
  }

  function restore(state) {
    drag.cancel();
    selectedPiece = null;
    solver.invalidate();
    celebration.forEach(clearTimeout);
    board = state.board;
    shapes = state.shapes;
    edition = state.edition;
    excluded = state.excluded;
    assisted = state.assisted ?? false;
    timer = state.timer ?? startTimer();
    challenge = state.challenge ?? null;
    refreshTime();
  }

  function undo() {
    if (!past.length || draggedPiece || refreshTime()) return;
    future = [...future, snapshot()];
    restore(past.at(-1));
    past = past.slice(0, -1);
  }

  function redo() {
    if (!future.length || draggedPiece || refreshTime()) return;
    past = [...past, snapshot()];
    restore(future.at(-1));
    future = future.slice(0, -1);
  }

  function handleShortcut(event) {
    if (
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      draggedPiece ||
      event.target.closest?.("input, textarea, select, [contenteditable]") ||
      document.querySelector("dialog[open]")
    )
      return;
    const key = event.key.toLowerCase();
    if (key !== "z" && key !== "y") return;
    event.preventDefault();
    if (event.shiftKey || key === "y") redo();
    else undo();
  }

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
    shapes = alignedShapes(board, shapes);
    past = future = [];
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
    past = future = [];
    challenge = null;
    timer = startTimer();
    time = readTimer(timer);
  }

  function newGame(solution = null, minutes = 0) {
    drag.cancel();
    if (minutes || challenge) past = future = [];
    else remember();
    selectedPiece = null;
    assisted = false;
    celebration.forEach(clearTimeout);
    const chosen = new Set(
      solution ? shuffled(new Set(solution.flat())).slice(0, randomPieceCount) : [],
    );
    board = solution
      ? solution.map((row) => row.map((name) => (chosen.has(name) ? name : null)))
      : emptyBoard();
    shapes = alignedShapes(board, initialShapes());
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
    remember();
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
    shapes = alignedShapes(board, shapes);
    if (board.every((row) => row.every(Boolean))) finishGame();
  }

  function changePieces(nextEdition, nextExcluded) {
    drag.cancel();
    selectedPiece = null;
    solver.invalidate();
    if (challenge) cancelChallenge();
    remember();
    edition = nextEdition;
    excluded = nextExcluded;
    const allowed = pieceNames(edition, excluded);
    for (const name of placed) {
      if (!allowed.includes(name)) board = withoutPiece(board, name);
    }
  }

  function transform(name, operation) {
    if (draggedPiece) {
      if (name !== draggedPiece) return;
      anchor =
        operation === rotate
          ? { row: anchor.col, col: dragShape.length - 1 - anchor.row }
          : { row: anchor.row, col: dragShape[0].length - 1 - anchor.col };
      dragShape = operation(dragShape);
      return;
    }
    if (placed.has(name)) return;
    const shape = operation(shapes[name]);
    if (JSON.stringify(shape) === JSON.stringify(shapes[name])) return;
    remember();
    shapes = { ...shapes, [name]: shape };
  }

  function select(name) {
    if (selectedPiece === name) transform(name, (shape) => cycle(name, shape));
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

  function commitMove(name, cell, shape = shapes[name]) {
    if (!name || refreshTime()) return;
    if (!cell && !placed.has(name)) return;
    const next = cell ? place(board, name, shape, cell.row, cell.col) : withoutPiece(board, name);
    if (!next || next.every((row, r) => row.every((value, c) => value === board[r][c]))) return;
    remember();
    board = next;
    shapes = { ...shapes, [name]: shape };
    selectedPiece = null;
    if (cell) animatePlacement(cell, shape);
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

  function animatePlacement(cell, shape) {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    shape.forEach((line, r) => {
      line.forEach((filled, c) => {
        if (!filled) return;
        circles[cell.row + r][cell.col + c].animate?.(
          { transform: ["scale(0.9)", "scale(1.05)", "scale(1)"] },
          { duration: 150, easing: "ease-out" },
        );
      });
    });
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

<svelte:window
  on:keydown={handleShortcut}
  on:keyup={handleKey}
  on:click={clearSelection}
  on:hashchange={openLink}
/>

<header class:timed={timerEnabled || challenge}>
  <Sidebar bind:isOpen={sidebarOpen}>
    <Faq {openExample} challengeActive={!!challenge} />
  </Sidebar>
  <BoardTools canUndo={past.length > 0} canRedo={future.length > 0} {undo} {redo} {hash} />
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
    <SettingsModal
      bind:isLightMode
      bind:timerEnabled
      {edition}
      {excluded}
      bind:findAllSolutionsEnabled
      bind:randomPieceCount
      countdownActive={!!challenge}
      on:changeEdition={(e) => changePieces(e.detail, [])}
      on:changeExcluded={(e) => changePieces(edition, e.detail)}
      on:toggleFindAll={() => solver.invalidate()}
      on:startChallenge={(e) => solver.run("random", e.detail.minutes)}
    />
  </div>
</header>

<main class="full-app" bind:this={root}>
  <div class="board" class:invalid style:--ghost={pieces[draggedPiece]?.color}>
    {#each board as row, r (r)}
      <div class="row">
        {#each row as cell, c (c)}
          <button
            class="circle"
            class:bonus={editions[edition].bonus.includes(cell) && cell !== draggedPiece}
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

  <div class="pieces" style:--columns={activePieceKeys.length / 2}>
    {#each activePieceKeys as name (name)}
      {@const shape = pieces[name].shape}
      {@const isExcluded = excluded.includes(name)}
      <div class="piece-container" style:--span={Math.max(shape.length, shape[0].length)}>
        <button
          class="piece piece-{name}"
          class:bonus={editions[edition].bonus.includes(name)}
          class:selected={selectedPiece === name}
          class:dragging={draggedPiece === name}
          disabled={isExcluded || (placed.has(name) && draggedPiece !== name)}
          data-piece={name}
          aria-label={`Piece ${name}${isExcluded ? ", excluded" : ""}`}
          aria-pressed={selectedPiece === name}
          on:click={() => select(name)}
        >
          {#each draggedPiece === name ? dragShape : shapes[name] as row, r (r)}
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
        {#if isExcluded}
          <small>Excluded</small>
        {:else}
          <div class="piece-buttons">
            <button disabled={placed.has(name)} on:click={() => transform(name, rotate)}
              >Rotate</button
            >
            <button disabled={placed.has(name)} on:click={() => transform(name, flip)}>Flip</button>
          </div>
        {/if}
      </div>
    {/each}
  </div>

  {#if draggedPiece}
    <div class="drag-preview" class:invalid bind:this={preview} aria-hidden="true">
      <div
        class="drag-preview-inner"
        class:bonus={editions[edition].bonus.includes(draggedPiece)}
        style:transform={`translate(${(-100 * (anchor.col + 0.5)) / dragShape[0].length}%, ${(-100 * (anchor.row + 0.5)) / dragShape.length}%)`}
      >
        {#each dragShape as row, r (r)}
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
    {excluded}
    {findAllSolutionsEnabled}
    onResult={applyResult}
    onReset={() => newGame()}
  />
</main>

<style>
  .full-app {
    --cell-size: 20px;
    display: flex;
    flex-direction: column;
    gap: 15px;
    margin: 0 auto;
    padding: 15px 10px 40px;
    width: fit-content;
    max-width: 100%;
    box-sizing: border-box;
  }
  .board {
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
  .board:not(.invalid) .circle:global(.hovered) {
    background-color: var(--ghost) !important;
    opacity: 0.5;
  }
  .board.invalid .circle:global(.hovered) {
    box-shadow:
      inset 0 0 0 1px var(--bg-color),
      inset 0 0 0 3px #ff5656;
  }
  :global(html:not(.light-mode)) .piece.bonus,
  :global(html:not(.light-mode)) .drag-preview-inner.bonus {
    filter: drop-shadow(0 0 1px rgb(255 255 255 / 40%));
  }
  :global(html:not(.light-mode)) .circle.bonus:not(:focus-visible) {
    outline: 1px solid #555;
    outline-offset: -5px;
  }
  .pieces {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(100px, 1fr));
    gap: 10px;
    padding: 0 10px;
    margin-top: 10px;
  }
  .piece-container {
    display: grid;
    /* Reserve the tallest orientation plus the button's padding and border. */
    grid-template-rows: minmax(calc(var(--span) * var(--cell-size) + 14px), 1fr) auto;
    place-items: center;
    row-gap: 5px;
  }
  .piece {
    cursor: move;
    padding: 5px;
    border: 2px solid transparent;
    border-radius: 0;
    background: transparent;
  }
  .piece.selected {
    border-color: var(--button-text-color);
  }
  :global(.light-mode) .piece {
    border-radius: 8px;
  }
  :global(.light-mode) .piece:hover {
    border-color: var(--control-border);
  }
  :global(.light-mode) .piece.selected {
    border-color: var(--accent-color);
    background: #e8f2ff;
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
    width: var(--cell-size);
    height: var(--cell-size);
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
  .piece-buttons button:disabled {
    opacity: 0.45;
    cursor: default;
    border-color: transparent;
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
    opacity: 0.95;
  }
  .drag-preview.invalid {
    opacity: 0.25;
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
  @media (min-width: 1024px), (min-width: 769px) and (max-height: 960px) {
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
  :global(.light-mode) .drag-actions {
    background: rgb(255 255 255 / 92%);
    box-shadow:
      0 0 0 1px rgb(22 32 47 / 8%),
      0 6px 20px rgb(22 32 47 / 14%);
  }
  :global(.light-mode) .drag-action-btn {
    background: var(--bg-color);
  }
  :global(.light-mode) .drag-action-btn:is(:hover, :active) {
    border-color: var(--accent-color);
    color: var(--accent-color);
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
  header {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding: 16px 16px 0;
  }
  .timer-container {
    display: flex;
    justify-self: end;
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
    font-variant-numeric: tabular-nums;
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
  /* Use two balanced rows on laptops, without resizing pieces as they rotate. */
  @media (min-width: 769px) and (max-height: 960px) {
    .pieces {
      grid-template-columns: repeat(var(--columns), minmax(0, 120px));
    }
    .full-app {
      padding-bottom: 10px;
    }
  }
  @media (min-width: 769px) and (max-width: 1240px) and (max-height: 960px) {
    .drag-actions {
      /* Keep the drag targets beside the board, clear of the wider tray. */
      top: 160px;
    }
  }
  @media (min-width: 769px) and (max-height: 690px) {
    header {
      padding-top: 8px;
    }
    .full-app {
      --cell-size: clamp(15px, 5vh - 14px, 20px);
      padding-block: 8px;
      gap: 8px;
    }
    .pieces {
      margin-top: 0;
    }
    .circle {
      width: clamp(20px, 10vh - 30px, 30px);
      height: auto;
      aspect-ratio: 1;
    }
  }
  @media (min-width: 769px) and (max-width: 880px) and (max-height: 960px) {
    .piece-buttons button {
      padding-inline: 6px;
    }
  }
  @media (max-width: 768px) {
    header {
      padding: 12px 10px 0;
    }
    .full-app {
      --cell-size: 15px;
      gap: 8px;
      padding-top: 8px;
    }
    .circle {
      width: min(25px, calc((100vw - 20px) / 11 - 10px));
      height: auto;
      aspect-ratio: 1;
    }
    .piece-buttons button {
      padding: 3px 6px;
      font-size: 11px;
    }
    .board {
      margin: 0 auto;
    }
  }
  @media (max-width: 480px) {
    header.timed {
      grid-template-columns: auto 1fr auto;
      justify-items: center;
    }
    .timer-container {
      gap: 4px;
    }
    .timer {
      font-size: 14px;
      padding: 4px 6px;
    }
    .cancel-challenge-btn {
      padding: 6px;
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
