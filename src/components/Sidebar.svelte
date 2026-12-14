<script>
    import { tick } from "svelte";

    export let isOpen = false;
    let opener;
    let closeButton;

    // Touch/swipe tracking
    let touchStartX = 0;
    let touchCurrentX = 0;
    let isDragging = false;
    let swipeOffset = 0;

    async function open() {
        isOpen = true;
        await tick();
        closeButton?.focus({ preventScroll: true });
    }

    function close() {
        isOpen = false;
        opener.focus({ preventScroll: true });
    }

    function handleTouchStart(e) {
        if (!isOpen) return;
        touchStartX = e.touches[0].clientX;
        touchCurrentX = touchStartX;
        isDragging = true;
        swipeOffset = 0;
    }

    function handleTouchMove(e) {
        if (!isDragging || !isOpen) return;
        touchCurrentX = e.touches[0].clientX;
        const diff = touchCurrentX - touchStartX;

        // Only allow swiping left (negative direction) to close
        swipeOffset = Math.min(0, diff);
    }

    function handleTouchEnd(event) {
        if (!isDragging) return;
        isDragging = false;

        const swipeThreshold = -80; // px needed to trigger close

        if (event.type === "touchend" && swipeOffset < swipeThreshold) {
            close();
        }

        swipeOffset = 0;
    }
</script>

<svelte:window
    on:keydown={(e) => {
        if (isOpen && e.key === "Escape") close();
    }}
/>

<div class="sidebar-container">
    <button
        bind:this={opener}
        aria-label="Open instructions"
        title="Instructions"
        aria-controls="instructions"
        aria-expanded={isOpen}
        on:click={open}
    >
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 6h18M3 12h18M3 18h18" />
        </svg>
    </button>
    <div
        id="instructions"
        class="sidebar"
        class:open={isOpen}
        class:dragging={isDragging}
        on:touchstart={handleTouchStart}
        on:touchmove={handleTouchMove}
        on:touchend={handleTouchEnd}
        on:touchcancel={handleTouchEnd}
        style={isDragging && swipeOffset < 0
            ? `transform: translateX(${swipeOffset}px)`
            : ""}
    >
        {#if isOpen}
            <div class="sidebar-header">
                <h2>Kanoodle</h2>
                <button
                    bind:this={closeButton}
                    aria-label="Close instructions"
                    on:click={close}
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                </button>
            </div>
            <div class="sidebar-content">
                <p>
                    Drag/click pieces to move them onto the board. You can also
                    drag pieces already on the board. Grab the cell you want to
                    line up. Red means the piece won’t fit.
                </p>
                <p>
                    Use <b>Undo</b> (Ctrl/⌘ Z) or <b>Redo</b> (Ctrl/⌘ Shift Z).
                    Progress saves automatically. <b>Copy link</b> shares the current
                    board and edition without the timer.
                </p>
                <p>
                    You can use the buttons under the pieces to rotate and flip
                    them, click the pieces to cycle through all unique
                    orientations, or press <b>R</b>
                    and <b>F</b>. You can also touch the pieces to the
                    <b>Rotate</b>/<b>Flip</b> buttons while dragging.
                </p>
                <p><b>Solvable?</b> — check if board is solvable</p>
                <p><b>Hint</b> — place one piece for you</p>
                <p><b>Solve</b> — solve the board</p>
                <p><b>Random Game</b> — generate a puzzle</p>
                <p>
                    Open the <b>settings</b> (gear icon, top right) to change
                    theme, toggle the timer, adjust the random-pieces count,
                    enable "find all solutions", start a timed <b>Challenge</b>,
                    or choose <b>Game edition</b> to match the black bonus pieces
                    in your set.
                </p>
                <br />
                <p>
                    <a
                        href="mailto:kanoodle@aaryan.dev?subject=Kanoodle%20Feedback"
                        >Contact</a
                    > me for any feature requests.
                </p>
                <p>
                    Inspired by <a
                        href="https://www.lutanho.net/play/noodle_solver.html"
                        >Noodle Solver</a
                    >
                </p>
            </div>
        {/if}
    </div>
</div>

<style>
    .sidebar-container {
        justify-self: start;
    }

    .sidebar {
        position: fixed;
        top: 0;
        left: 0;
        height: 100dvh;
        width: 350px;
        background-color: var(--piece-color);
        transition: transform 0.3s ease-in-out;
        transform: translateX(-100%);
        z-index: 3;
        display: flex;
        flex-direction: column;
    }

    .sidebar.open {
        transform: translateX(0);
    }

    :global(.light-mode) .sidebar {
        background: white;
    }

    :global(.light-mode) .sidebar.open {
        box-shadow: 4px 0 24px rgb(22 32 47 / 12%);
    }

    :global(.light-mode) .sidebar-header {
        padding-bottom: 12px;
        border-bottom: 1px solid var(--divider-color);
    }

    :global(.light-mode) .sidebar-content {
        color: var(--secondary-text);
    }

    :global(.light-mode) b {
        color: var(--text-color);
    }

    .sidebar.dragging {
        transition: none;
    }

    .sidebar-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 14px 0 20px;
    }

    h2 {
        margin: 0;
    }

    button {
        display: grid;
        place-items: center;
        width: 34px;
        height: 34px;
        padding: 0;
        background: none;
        border: none;
        color: var(--text-color);
        touch-action: manipulation;
    }

    button:hover {
        opacity: 0.8;
    }

    svg {
        width: 22px;
        height: 22px;
        stroke: currentColor;
        stroke-width: 2;
        stroke-linecap: round;
    }

    .sidebar-content {
        padding: 0 20px 20px;
        overflow-y: auto;
        overscroll-behavior: contain;
        flex-grow: 1;
    }

    /* Hide scrollbar when content fits */
    .sidebar-content::-webkit-scrollbar {
        width: 0px;
        background: transparent;
    }

    @supports (overflow: overlay) {
        .sidebar-content {
            overflow-y: overlay;
        }
    }

    /* Mobile styles */
    @media (max-width: 768px) {
        .sidebar {
            width: 100vw;
        }
    }
</style>
