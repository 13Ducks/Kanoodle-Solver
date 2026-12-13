<script>
    export let isOpen = false;

    // Touch/swipe tracking
    let touchStartX = 0;
    let touchCurrentX = 0;
    let isDragging = false;
    let swipeOffset = 0;

    function toggleSidebar() {
        isOpen = !isOpen;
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
            isOpen = false;
        }

        swipeOffset = 0;
    }
</script>

<div class="sidebar-container">
    <button
        class="toggle-btn"
        aria-label={isOpen ? "Close instructions" : "Open instructions"}
        aria-expanded={isOpen}
        class:open={isOpen}
        on:click={toggleSidebar}
        style="right:-40px"
    >
        {isOpen ? "Close" : "≡"}
    </button>
    <div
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
            <div class="sidebar-content">
                <h2>Kanoodle</h2>
                <p>
                    Drag/click pieces to move them onto the board. You can also
                    drag pieces already on the board.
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
        position: fixed;
        top: 0;
        left: 0;
        height: 100dvh;
        z-index: 3;
    }

    .sidebar {
        position: absolute;
        top: 0;
        left: 0;
        height: 100%;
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

    .sidebar.dragging {
        transition: none;
    }

    .toggle-btn {
        position: absolute;
        top: 10px;
        padding: 5px 10px;
        font-size: 12px;
        z-index: 4;
        transition: transform 0.3s ease-in-out;
        transform: translateX(0);
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .toggle-btn.open {
        transform: translateX(300px);
    }

    .sidebar-content {
        padding: 20px;
        overflow-y: auto;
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

        .toggle-btn {
            top: 40px;
        }

        .toggle-btn.open {
            transform: translateX(88vw);
        }
    }
</style>
