<script>
    import { createEventDispatcher, tick } from "svelte";
    import { canCoverArea, editions, pieceNames } from "../lib/pieces.js";
    import PiecePreview from "./PiecePreview.svelte";

    const dispatch = createEventDispatcher();

    export let isLightMode = false;
    export let timerEnabled = false;
    export let edition = "classic";
    export let excluded = [];
    export let findAllSolutionsEnabled = false;
    export let randomPieceCount = 2;
    export let countdownActive = false;

    let isOpen = false;
    let selectedMinutes = 2;
    let isCustomMinutes = false;
    let customMinutesInput = "";
    let customInputEl;
    let dialog;

    const minuteOptions = [1, 2, 3, 4, 5];
    $: minutes = isCustomMinutes ? Number(customMinutesInput) : selectedMinutes;
    $: validMinutes =
        Number.isInteger(minutes) && minutes >= 1 && minutes <= 60;

    async function open() {
        isOpen = true;
        await tick();
        dialog?.showModal();
    }

    function close() {
        dialog?.close();
        isOpen = false;
        isCustomMinutes = false;
        customMinutesInput = "";
    }

    function toggleTheme() {
        isLightMode = !isLightMode;
    }

    function toggleTimer() {
        timerEnabled = !timerEnabled;
    }

    function toggleFindAll() {
        findAllSolutionsEnabled = !findAllSolutionsEnabled;
        dispatch("toggleFindAll");
    }

    function toggleExcluded(name) {
        const next = excluded.includes(name)
            ? excluded.filter((piece) => piece !== name)
            : [...excluded, name];
        dispatch("changeExcluded", next);
    }

    function selectMinutes(min) {
        selectedMinutes = min;
        isCustomMinutes = false;
        customMinutesInput = "";
    }

    async function enterCustomMinutes() {
        isCustomMinutes = true;
        customMinutesInput = "";
        await tick();
        customInputEl?.focus();
    }

    function startChallenge() {
        if (!validMinutes) return;
        selectedMinutes = minutes;
        dispatch("startChallenge", { minutes });
        close();
    }

    function handleBackdropClick(event) {
        if (event.target === dialog) {
            close();
        }
    }
</script>

<svelte:window on:click={handleBackdropClick} />

<button
    class="gear-btn"
    on:click={open}
    aria-label="Open settings"
    title="Settings"
>
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
    >
        <circle cx="12" cy="12" r="3"></circle>
        <path
            d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"
        ></path>
    </svg>
</button>

{#if isOpen}
    <dialog
        bind:this={dialog}
        class="backdrop"
        aria-label="Settings"
        on:cancel={close}
    >
        <div class="modal">
            <div class="modal-header">
                <h2>Settings</h2>
                <button
                    class="close-btn"
                    on:click={close}
                    aria-label="Close settings"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                    >
                        <line x1="18" y1="6" x2="6" y2="18"></line>
                        <line x1="6" y1="6" x2="18" y2="18"></line>
                    </svg>
                </button>
            </div>

            <div class="modal-body">
                <section class="settings-section">
                    <h3>Appearance</h3>
                    <div class="setting-row">
                        <span class="setting-label">Theme</span>
                        <button class="toggle-btn" on:click={toggleTheme}>
                            {isLightMode ? "Light" : "Dark"}
                        </button>
                    </div>
                </section>

                <section class="settings-section">
                    <h3>Game</h3>
                    <div class="setting-row">
                        <span class="setting-label">Show timer</span>
                        <button
                            class="switch"
                            class:on={timerEnabled}
                            on:click={toggleTimer}
                            role="switch"
                            aria-label="Show timer"
                            aria-checked={timerEnabled}
                        >
                            <span class="switch-thumb"></span>
                        </button>
                    </div>
                    <div class="setting-row edition-row">
                        <label class="setting-label" for="edition"
                            >Game edition</label
                        >
                        <div class="edition-picker">
                            <select
                                id="edition"
                                value={edition}
                                on:change={(event) =>
                                    dispatch(
                                        "changeEdition",
                                        event.currentTarget.value,
                                    )}
                            >
                                {#each Object.entries(editions) as [key, option] (key)}
                                    <option value={key}>{option.label}</option>
                                {/each}
                            </select>
                            {#if editions[edition].bonus.length}
                                <div class="bonus-preview">
                                    Bonus pieces
                                    {#each editions[edition].bonus as name (name)}
                                        <PiecePreview {name} {isLightMode} />
                                    {/each}
                                </div>
                            {/if}
                        </div>
                    </div>
                    {#if editions[edition].bonus.length}
                        <details class="exclusions">
                            <summary>
                                Exclude pieces
                                {#if excluded.length}({excluded.length}){/if}
                            </summary>
                            <p>
                                Tap a piece to remove it from the board and
                                solutions. Tap again to allow it.
                                {#if countdownActive}
                                    Changing pieces ends your challenge.
                                {/if}
                            </p>
                            <div class="piece-options">
                                {#each pieceNames(edition) as name (name)}
                                    <button
                                        aria-label={`Exclude piece ${name}`}
                                        aria-pressed={excluded.includes(name)}
                                        on:click={() => toggleExcluded(name)}
                                    >
                                        <PiecePreview {name} {isLightMode} />
                                    </button>
                                {/each}
                            </div>
                            {#if excluded.length}
                                {#if !canCoverArea(pieceNames(edition, excluded))}
                                    <p role="alert">
                                        These pieces can’t fill exactly 55
                                        spaces. Allow more pieces to solve.
                                    </p>
                                {/if}
                                <button
                                    class="toggle-btn"
                                    on:click={() =>
                                        dispatch("changeExcluded", [])}
                                >
                                    Clear exclusions
                                </button>
                            {/if}
                        </details>
                    {/if}
                    <div class="setting-row">
                        <span class="setting-label">
                            Find all solutions
                            <small>
                                Counts or lists up to 1,000 distinct solutions
                            </small>
                        </span>
                        <button
                            class="switch"
                            class:on={findAllSolutionsEnabled}
                            on:click={toggleFindAll}
                            role="switch"
                            aria-label="Find all solutions"
                            aria-checked={findAllSolutionsEnabled}
                        >
                            <span class="switch-thumb"></span>
                        </button>
                    </div>
                    <div class="setting-row column">
                        <div class="setting-row-inline">
                            <span class="setting-label"
                                >Random pieces: {randomPieceCount}</span
                            >
                        </div>
                        <input
                            type="range"
                            aria-label="Random pieces"
                            min="1"
                            max="6"
                            bind:value={randomPieceCount}
                            class="slider"
                        />
                    </div>
                </section>

                <section class="settings-section">
                    <h3>Challenge</h3>
                    {#if countdownActive}
                        <p class="active-note">
                            A challenge is in progress. Use the Cancel button
                            next to the timer to end it.
                        </p>
                    {:else}
                        <div class="setting-row column">
                            <span class="setting-label">Duration</span>
                            <div class="minute-chips">
                                {#each minuteOptions as min (min)}
                                    <button
                                        class="chip"
                                        class:selected={selectedMinutes ===
                                            min && !isCustomMinutes}
                                        on:click={() => selectMinutes(min)}
                                    >
                                        {min} min
                                    </button>
                                {/each}
                                {#if isCustomMinutes}
                                    <input
                                        bind:this={customInputEl}
                                        type="number"
                                        inputmode="numeric"
                                        min="1"
                                        max="60"
                                        aria-label="Custom duration in minutes"
                                        aria-invalid={!validMinutes}
                                        class="chip custom-input"
                                        placeholder="1-60"
                                        bind:value={customMinutesInput}
                                    />
                                {:else}
                                    <button
                                        class="chip"
                                        class:selected={!minuteOptions.includes(
                                            selectedMinutes,
                                        )}
                                        on:click={enterCustomMinutes}
                                    >
                                        Custom
                                    </button>
                                {/if}
                            </div>
                        </div>
                        <button
                            class="primary-btn"
                            disabled={!validMinutes}
                            on:click={startChallenge}
                        >
                            {validMinutes
                                ? `Start ${minutes}-min challenge`
                                : "Enter 1–60 whole minutes"}
                        </button>
                    {/if}
                </section>
            </div>
        </div>
    </dialog>
{/if}

<style>
    .gear-btn {
        background: none;
        border: none;
        cursor: pointer;
        padding: 6px;
        color: var(--text-color);
        display: flex;
        align-items: center;
        justify-content: center;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .gear-btn:hover {
        opacity: 0.8;
    }

    .backdrop {
        border: 0;
        margin: 0;
        padding: 0;
        color: inherit;
        max-width: none;
        max-height: none;
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        height: 100dvh;
        background: rgba(0, 0, 0, 0.5);
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: fade-in 0.15s ease-out;
    }

    .modal {
        background: var(--bg-color);
        color: var(--text-color);
        border-radius: 12px;
        width: min(440px, calc(100vw - 32px));
        max-height: calc(100vh - 32px);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
        border: 1px solid var(--piece-color);
        animation: scale-in 0.15s ease-out;
    }

    .modal-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        border-bottom: 1px solid var(--piece-color);
    }

    .modal-header h2 {
        margin: 0;
        font-size: 1.25rem;
    }

    .close-btn {
        background: none;
        border: none;
        cursor: pointer;
        padding: 4px;
        color: var(--text-color);
        display: flex;
        align-items: center;
        justify-content: center;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .close-btn:hover {
        opacity: 0.8;
    }

    .modal-body {
        padding: 16px 20px 20px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 20px;
    }

    .settings-section h3 {
        margin: 0 0 10px 0;
        font-size: 0.85rem;
        text-transform: uppercase;
        letter-spacing: 0.6px;
        opacity: 0.7;
    }

    .setting-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 8px 0;
    }

    .setting-row.column {
        flex-direction: column;
        align-items: stretch;
        gap: 8px;
    }

    .setting-row-inline {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .setting-label {
        font-size: 0.95rem;
        display: flex;
        flex-direction: column;
        gap: 2px;
    }

    .setting-label small {
        font-size: 0.75rem;
        opacity: 0.65;
    }

    .edition-row {
        align-items: baseline;
        flex-wrap: wrap;
        row-gap: 4px;
    }

    .edition-picker {
        display: grid;
    }

    .edition-picker select {
        grid-area: 1 / 1;
        appearance: none;
        width: 100%;
        padding: 6px 34px 6px 12px;
        border: 1px solid var(--piece-color);
        border-radius: 6px;
        background: var(--button-bg-color);
        color: var(--text-color);
        font: inherit;
    }

    .edition-picker::after {
        content: "";
        grid-area: 1 / 1;
        place-self: center end;
        margin-right: 13px;
        width: 7px;
        height: 7px;
        border: solid currentColor;
        border-width: 0 1.5px 1.5px 0;
        transform: translateY(-2px) rotate(45deg);
        pointer-events: none;
    }

    .bonus-preview {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        margin-top: 6px;
        font-size: 0.8rem;
    }

    .exclusions {
        font-size: 0.85rem;
        padding-block: 6px;
    }

    .exclusions summary {
        cursor: pointer;
    }

    .piece-options {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        margin-bottom: 10px;
    }

    .piece-options button {
        display: grid;
        place-items: center;
        position: relative;
        padding: 4px;
        height: 50px;
        border-color: var(--piece-color);
        touch-action: manipulation;
    }

    .piece-options button:hover {
        border-color: var(--text-color);
    }

    .piece-options [aria-pressed="true"] :global(svg) {
        opacity: 0.35;
    }

    .piece-options [aria-pressed="true"]::after {
        content: "";
        position: absolute;
        width: 48px;
        height: 2px;
        background: var(--text-color);
        transform: rotate(-40deg);
    }

    .toggle-btn {
        padding: 6px 14px;
        font-size: 0.85rem;
        border-radius: 6px;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .switch {
        border: none;
        padding: 0;
        width: 42px;
        height: 24px;
        background: var(--piece-color);
        border-radius: 999px;
        position: relative;
        cursor: pointer;
        transition: background 0.2s ease;
        flex-shrink: 0;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .switch.on {
        background: var(--accent-color, #4a90d9);
    }

    .switch-thumb {
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: white;
        transition: transform 0.2s ease;
    }

    .switch.on .switch-thumb {
        transform: translateX(18px);
    }

    .slider {
        width: 100%;
        accent-color: var(--accent-color, #4a90d9);
    }

    .minute-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
    }

    .chip {
        padding: 6px 12px;
        font-size: 0.85rem;
        border-radius: 6px;
        background: var(--button-bg-color);
        color: var(--button-text-color);
        border: 1px solid transparent;
        cursor: pointer;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .chip.selected {
        background: var(--accent-color, #4a90d9);
        color: white;
    }

    .custom-input {
        width: 70px;
        text-align: center;
        font-size: 16px;
    }

    .primary-btn {
        margin-top: 4px;
        background: linear-gradient(135deg, #e85d04, #dc2f02);
        color: white;
        border: none;
        padding: 10px 16px;
        font-size: 0.95rem;
        font-weight: 600;
        border-radius: 8px;
        cursor: pointer;
        touch-action: manipulation; /* Prevents double-tap zoom on mobile */
    }

    .primary-btn:disabled {
        cursor: not-allowed;
        opacity: 0.65;
    }

    .primary-btn:not(:disabled):hover {
        background: linear-gradient(135deg, #dc2f02, #9d0208);
    }

    .active-note {
        margin: 0;
        font-size: 0.9rem;
        opacity: 0.8;
    }

    :global(.light-mode) .backdrop {
        background: rgb(22 32 47 / 24%);
    }

    :global(.light-mode) .modal {
        background: white;
        border-color: var(--divider-color);
        box-shadow: 0 12px 36px rgb(22 32 47 / 14%);
    }

    :global(.light-mode) .modal-header {
        border-color: var(--divider-color);
    }

    :global(.light-mode) .settings-section h3,
    :global(.light-mode) .setting-label small,
    :global(.light-mode) .bonus-preview {
        color: var(--secondary-text);
        opacity: 1;
    }

    :global(.light-mode) .toggle-btn,
    :global(.light-mode) .chip:not(.selected),
    :global(.light-mode) .edition-picker select {
        color: var(--button-text-color);
        border-color: var(--control-border);
    }

    :global(.light-mode) .switch:not(.on) {
        background: #c7cdd5;
    }

    :global(.light-mode) .primary-btn {
        background: var(--accent-color);
    }

    :global(.light-mode) .primary-btn:not(:disabled):hover {
        background: #0455a7;
    }

    @keyframes fade-in {
        from {
            opacity: 0;
        }
        to {
            opacity: 1;
        }
    }

    @keyframes scale-in {
        from {
            opacity: 0;
            transform: scale(0.95);
        }
        to {
            opacity: 1;
            transform: scale(1);
        }
    }

    @media (max-width: 480px) {
        .modal {
            width: calc(100vw - 16px);
        }

        .modal-header {
            padding: 14px 16px;
        }

        .modal-body {
            padding: 12px 16px 16px;
            gap: 16px;
        }
    }
</style>
