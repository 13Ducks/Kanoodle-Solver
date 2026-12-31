// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tick } from "svelte";
import App from "../src/components/App.svelte";
import { solve } from "../src/components/NoodleSolver.js";
import { parsePuzzle } from "../src/lib/progress.js";

const get = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const button = (label) => all("button").find((el) => el.textContent.trim() === label);
const cell = (row, col) => get(`[data-row="${row}"][data-col="${col}"]`);
let app;
let job;
let capture;

function mount() {
  const replaceUrl = (hash) => history.replaceState(history.state, "", hash);
  app = new App({ target: document.body, props: { replaceUrl } });
}

// jsdom does not implement layout, pointer capture, or browser workers.
// Keep the actual Svelte event handlers, board rendering and solver in the test.
class TestWorker {
  terminate = vi.fn();
  postMessage(request) {
    this.request = request;
    job = this;
  }
  async respond() {
    const { board, options } = this.request;
    this.onmessage({ data: solve(board, { ...options, limit: 3 }) });
    await tick();
  }
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", TestWorker);
  history.replaceState(null, "", "/solver/?test=1");
  localStorage.clear();
  localStorage.setItem(
    "kanoodle-settings",
    JSON.stringify({
      isLightMode: false,
      sidebarOpen: false,
      timerEnabled: true,
    }),
  );
  capture = null;
  Object.assign(HTMLElement.prototype, {
    setPointerCapture() {
      capture = this;
    },
    hasPointerCapture() {
      return capture === this;
    },
    releasePointerCapture() {
      capture = null;
    },
  });
  Object.assign(HTMLDialogElement.prototype, {
    showModal() {
      this.open = true;
    },
    close() {
      this.open = false;
    },
  });
  mount();
});

afterEach(() => {
  app?.$destroy();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function pointer(type, target, pointerType = "touch", x = 30) {
  document.elementFromPoint = () => target;
  const event = new MouseEvent(type, { bubbles: true, clientX: type === "pointerdown" ? 0 : x });
  Object.assign(event, { pointerId: 1, isPrimary: true, pointerType });
  (capture ?? target).dispatchEvent(event);
  await tick();
}

async function click(el) {
  el.click();
  await tick();
}

async function chooseEdition(edition) {
  const select = get("#edition");
  select.value = edition;
  select.dispatchEvent(new Event("change"));
  await tick();
}

test("the header opens instructions and focus returns when the panel closes", async () => {
  const opener = get('header [aria-label="Open instructions"]');
  expect(get("#instructions h1").textContent).toBe("Kanoodle Solver");
  expect(get("#instructions").inert).toBe(true);
  await click(opener);
  expect(get("#instructions").inert).toBe(false);
  const close = get('.sidebar [aria-label="Close instructions"]');
  expect(document.activeElement).toBe(close);
  await click(close);
  expect(document.activeElement).toBe(opener);
  expect(opener.getAttribute("aria-expanded")).toBe("false");
  await click(opener);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  await tick();
  expect(get(".sidebar.open")).toBeNull();
  expect(get("#instructions").inert).toBe(true);
  expect(document.activeElement).toBe(opener);
});

test("FAQ examples load complete boards and Undo restores the original puzzle", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  await click(get(".piece-S"));
  await click(cell(0, 0));
  const original = location.hash;
  const faq = get("#instructions #faq");
  expect(faq.open).toBe(false);
  const examples = all("#faq .examples button");
  expect(examples).toHaveLength(3);
  for (const [index, edition] of ["classic", "fan", "magenta"].entries()) {
    await click(get('[aria-label="Open instructions"]'));
    if (!faq.open) await click(faq.querySelector("summary"));
    const answers = examples[index].closest("details");
    if (!answers.open) await click(answers.querySelector("summary"));
    await click(examples[index]);
    expect(get("#instructions").inert).toBe(true);
    const puzzle = parsePuzzle(location.hash);
    expect(puzzle.edition).toBe(edition);
    expect(puzzle.board.flat()).not.toContain(null);
    await click(get('[aria-label="Undo"]'));
    expect(location.hash).toBe(original);
  }
});

test("a drag moves the grabbed board cell; invalid moves leave history and links alone", async () => {
  await click(get(".piece-S"));
  await click(cell(0, 0));
  const initial = location.hash;
  const writes = vi.spyOn(Storage.prototype, "setItem");
  await pointer("pointerdown", cell(1, 1));
  await pointer("pointermove", cell(0, 0));
  vi.advanceTimersToNextFrame();
  await tick();
  expect(get(".board.invalid")).not.toBeNull();
  await pointer("pointerup", cell(0, 0));
  expect(location.hash).toBe(initial);
  await pointer("pointerdown", cell(1, 1));
  await pointer("pointermove", cell(4, 10));
  vi.advanceTimersToNextFrame();
  await tick();
  expect(get(".board.invalid")).toBeNull();
  expect(all(".hovered")).toEqual([cell(3, 9), cell(3, 10), cell(4, 9), cell(4, 10)]);
  expect(writes).not.toHaveBeenCalled();
  await pointer("pointerup", cell(4, 10));
  expect(cell(3, 9).dataset.piece).toBe("S");
  expect(location.hash).not.toBe(initial);
  await click(get('[aria-label="Undo"]'));
  expect(location.hash).toBe(initial);
  await click(get('[aria-label="Undo"]'));
  expect(cell(0, 0).dataset.piece).toBe("");
});

test("drag rotations commit with the drop as one edit; cancelled rotations are transient", async () => {
  const empty = location.hash;
  await pointer("pointerdown", get(".piece-I"));
  await pointer("pointermove", cell(0, 3));
  await pointer("pointermove", get('[data-action="rotate"]'));
  await pointer("pointercancel", cell(0, 3));
  expect(all(".piece-I .piece-row")).toHaveLength(4);
  expect(get('[aria-label="Undo"]').disabled).toBe(true);
  await pointer("pointerdown", get(".piece-I"));
  await pointer("pointermove", cell(0, 3));
  await pointer("pointermove", get('[data-action="rotate"]'));
  expect(location.hash).toBe(empty);
  await pointer("pointerup", cell(0, 3));
  expect(cell(0, 0).dataset.piece).toBe("I");
  const placed = location.hash;
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "z", metaKey: true }));
  await tick();
  expect(location.hash).toBe(empty);
  expect(all(".piece-I .piece-row")).toHaveLength(4);
  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Z", ctrlKey: true, shiftKey: true }));
  await tick();
  expect(location.hash).toBe(placed);
  await click(get('[aria-label="Undo"]'));
  await click(get(".piece-S"));
  await click(cell(1, 2));
  expect(get('[aria-label="Redo"]').disabled).toBe(true);
});

test("links follow solver results and reset; undo cancels stale work", async () => {
  const length = history.length;
  const initial = location.hash;
  await click(button("Hint"));
  await job.respond();
  const hint = location.hash;
  expect(hint).not.toBe(initial);
  await click(button("Solve"));
  await job.respond();
  const solution = location.hash;
  expect(parsePuzzle(solution).board.flat()).toEqual(all(".circle").map((el) => el.dataset.piece));
  await click(button("Reset"));
  expect(location.hash).toBe(initial);
  await click(button("Solve"));
  const stale = job;
  await click(get('[aria-label="Undo"]'));
  expect(stale.terminate).toHaveBeenCalledOnce();
  expect(location.hash).toBe(solution);
  await click(get('[aria-label="Undo"]'));
  expect(location.hash).toBe(hint);
  expect(history.length).toBe(length);
});

test("copy preserves the host path and query; a shared board overrides local progress", async () => {
  const writeText = vi.fn();
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await click(get(".gear-btn"));
  await chooseEdition("magenta");
  await click(get(".close-btn"));
  await click(get(".piece-F"));
  await click(cell(0, 0));
  const shared = location.href;
  await click(get(".piece-I"));
  await click(get(".piece-I"));
  expect(location.href).toBe(shared);
  await click(button("Copy link"));
  expect(writeText).toHaveBeenCalledWith(shared);
  expect(shared).toContain("/solver/?test=1#p=1.magenta.F000");
  await click(button("Reset"));
  const blank = location.hash;
  app.$destroy();
  history.replaceState(null, "", shared);
  mount();
  expect(cell(0, 1).dataset.piece).toBe("F");
  expect(all(".piece-I .piece-row")).toHaveLength(4);
  history.replaceState(null, "", blank);
  window.dispatchEvent(new Event("hashchange"));
  await tick();
  expect(cell(0, 1).dataset.piece).toBe("");
  expect(get('[aria-label="Undo"]').disabled).toBe(true);
});

test("tray rotations survive refresh without changing the URL until placement", async () => {
  const empty = location.hash;
  const replace = vi.spyOn(history, "replaceState");
  await click(get(".piece-I"));
  await click(get(".piece-I"));
  expect(replace).not.toHaveBeenCalled();
  app.$destroy();
  mount();
  expect(location.hash).toBe(empty);
  expect(all(".piece-I .piece-row")).toHaveLength(1);
  await click(get(".piece-I"));
  await click(cell(1, 2));
  expect(location.hash).toBe(`${empty}.I112`);
  await pointer("pointerdown", cell(1, 2));
  await pointer("pointermove", get(".pieces"));
  await pointer("pointerup", get(".pieces"));
  expect(location.hash).toBe(empty);
  app.$destroy();
  mount();
  expect(all(".piece-I .piece-row")).toHaveLength(1);
});

test("legacy links import tray rotations locally and keep only placements in the URL", () => {
  app.$destroy();
  history.replaceState(null, "", "#p=1.classic.V1.P2.I00a");
  mount();
  expect(location.hash).toBe("#p=1.classic.I00a");
  expect(cell(0, 10).dataset.piece).toBe("I");
  const topLeft = ".piece-row:first-child .piece-cell:first-child";
  expect(get(`.piece-P ${topLeft}`).style.backgroundColor).toBe("transparent");
  app.$destroy();
  mount();
  expect(get(`.piece-P ${topLeft}`).style.backgroundColor).toBe("transparent");
});

test("a bare URL restores progress, tray orientations and the clock; bad links cannot erase it", async () => {
  await click(get(".piece-S"));
  await click(cell(2, 1));
  await click(get(".piece-I"));
  await click(get(".piece-I"));
  const saved = location.hash;
  app.$destroy();
  vi.advanceTimersByTime(8000);
  history.replaceState(null, "", "/");
  mount();
  expect(location.hash).toBe(saved);
  expect(get(".timer").textContent.trim()).toBe("00:08");
  expect(all(".piece-I .piece-row")).toHaveLength(1);
  app.$destroy();
  history.replaceState(null, "", "#p=1.classic.S04a");
  mount();
  expect(cell(2, 1).dataset.piece).toBe("S");
  expect(location.hash).toBe(saved);
});

test("the challenge clock survives refresh but the shared link contains only visible pieces", async () => {
  await click(get(".gear-btn"));
  await click(get(".primary-btn"));
  await job.respond();
  expect(all(".examples button:disabled")).toHaveLength(3);
  const shared = location.hash;
  expect(new Set(parsePuzzle(shared).board.flat().filter(Boolean)).size).toBe(2);
  app.$destroy();
  vi.advanceTimersByTime(9000);
  mount();
  expect(get(".timer").textContent.trim()).toBe("01:51");
  app.$destroy();
  localStorage.removeItem("kanoodle-progress");
  mount();
  expect(get('[aria-label="Cancel challenge"]')).toBeNull();
  expect(location.hash).toBe(shared);
});

test("fast mouse drag paints the latest position once per frame and only changes affected cells", async () => {
  await pointer("pointerdown", get(".piece-I"), "mouse");
  await pointer("pointermove", cell(0, 0), "mouse");
  vi.advanceTimersToNextFrame();
  await tick();
  const preview = get(".drag-preview");
  const styles = vi.spyOn(preview.style, "setProperty");
  const classes = vi.spyOn(DOMTokenList.prototype, "toggle");
  // 100 cell crossings over 25 frames, with a four-cell piece.
  for (let i = 0; i < 100; i++) {
    const col = (i + 1) % 11;
    await pointer("pointermove", cell(0, col), "mouse", 40 + i);
    if ((i + 1) % 4 !== 0) continue;
    vi.advanceTimersToNextFrame();
    await tick();
    expect(preview.style.transform).toContain(`${40 + i}px`);
    expect(all(".circle.hovered").map((el) => Number(el.dataset.col))).toEqual([
      col,
      col,
      col,
      col,
    ]);
  }
  expect(styles.mock.calls.filter(([key]) => key === "transform")).toHaveLength(25);
  expect(classes.mock.calls.filter(([key]) => key === "hovered").length).toBeLessThanOrEqual(200);
  await pointer("pointerup", cell(0, 2), "mouse");
  expect(get(".hovered")).toBeNull();
});

test("stationary keyboard rotation updates the highlight and cancellation discards queued work", async () => {
  await pointer("pointerdown", get(".piece-I"), "mouse");
  await pointer("pointermove", cell(0, 3), "mouse");
  vi.advanceTimersToNextFrame();
  await tick();
  expect(cell(3, 3).classList.contains("hovered")).toBe(true);
  window.dispatchEvent(new KeyboardEvent("keyup", { key: "r" }));
  await tick();
  expect(cell(3, 3).classList.contains("hovered")).toBe(false);
  expect(cell(0, 0).classList.contains("hovered")).toBe(true);
  expect(cell(0, 3).classList.contains("hovered")).toBe(true);
  await pointer("pointermove", cell(1, 1), "mouse");
  await pointer("pointercancel", cell(1, 1), "mouse");
  vi.advanceTimersToNextFrame();
  await tick();
  expect(get(".hovered")).toBeNull();
  expect(get(".drag-preview")).toBeNull();
});

test.each(["touch", "mouse", "pen"])(
  "rotation keeps %s capture when the original cell disappears",
  async (type) => {
    const piece = get(".piece-I");
    const bottom = piece.querySelectorAll(".piece-cell")[3];
    piece.querySelector(".piece-cell").getBoundingClientRect = () => ({
      left: -10,
      top: -70,
      width: 20,
      height: 20,
    });
    await pointer("pointerdown", bottom, type);
    expect(capture).toBe(piece);
    await pointer("pointermove", cell(0, 0), type);
    await pointer("pointermove", get('[data-action="rotate"]'), type);
    await pointer("pointermove", get('[data-action="rotate"]'), type);
    expect(bottom.isConnected).toBe(false);
    expect(all(".drag-preview .piece-row")).toHaveLength(1);
    await pointer("pointerup", cell(1, 0), type);
    expect(all('.row:nth-child(2) [data-piece="I"]')).toHaveLength(4);
    expect(get(".drag-preview")).toBeNull();
    expect(capture).toBeNull();
  },
);

test("invalid drops clear the overlay; a new drag can flip and place immediately", async () => {
  await pointer("pointerdown", get(".piece-S"));
  await pointer("pointermove", cell(4, 10));
  await pointer("pointerup", cell(4, 10));
  expect(get(".drag-actions")).toBeNull();
  expect(get(".hovered")).toBeNull();
  await pointer("pointerdown", get(".piece-i"));
  await pointer("pointermove", cell(0, 0));
  await pointer("pointermove", get('[data-action="flip"]'));
  await pointer("pointerup", cell(0, 1));
  expect(cell(1, 1).dataset.piece).toBe("i");
  expect(cell(1, 0).dataset.piece).toBe("");
});

test("an overlapping move preserves both original pieces and suppresses the drag click", async () => {
  await click(get(".piece-S"));
  await click(cell(0, 0));
  await click(get(".piece-I"));
  await click(cell(0, 3));
  const before = all(".circle").map((el) => el.dataset.piece);
  await pointer("pointerdown", cell(0, 0));
  await pointer("pointermove", cell(0, 2));
  vi.advanceTimersToNextFrame();
  await tick();
  expect(get(".board.invalid")).not.toBeNull();
  await pointer("pointerup", cell(0, 2));
  expect(all(".circle").map((el) => el.dataset.piece)).toEqual(before);
  expect(get(".drag-preview")).toBeNull();
  await pointer("pointerdown", get(".piece-i"));
  await pointer("pointermove", cell(0, 0));
  await pointer("pointerup", cell(0, 0));
  get(".piece-i").dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
  await tick();
  expect(get(".piece.selected")).toBeNull();
});

test.each(["pointercancel", "lostpointercapture", "blur", "visibilitychange"])(
  "%s restores a lifted board piece and allows the next drag",
  async (type) => {
    await click(get(".piece-S"));
    await click(cell(0, 0));
    await pointer("pointerdown", cell(0, 0));
    await pointer("pointermove", cell(2, 1));
    if (type === "blur") window.dispatchEvent(new Event(type));
    else if (type === "visibilitychange") document.dispatchEvent(new Event(type));
    else await pointer(type, cell(2, 1));
    await tick();
    expect(get(".drag-preview")).toBeNull();
    expect(cell(0, 0).dataset.piece).toBe("S");
    await pointer("pointerdown", cell(0, 0));
    await pointer("pointermove", cell(2, 1));
    await pointer("pointerup", cell(2, 1));
    expect(cell(0, 0).dataset.piece).toBe("");
    expect(cell(2, 1).dataset.piece).toBe("S");
  },
);

test("reset rejects late worker results, and editing invalidates navigation", async () => {
  await click(button("Solve"));
  const stale = job;
  await click(button("Reset"));
  expect(stale.terminate).toHaveBeenCalled();
  await stale.respond();
  expect(cell(0, 0).dataset.piece).toBe("");
  await click(get(".gear-btn"));
  await click(get('[aria-label="Find all solutions"]'));
  await click(get(".close-btn"));
  await click(button("Solve"));
  await job.respond();
  await click(get('[aria-label="Next solution"]'));
  expect(get(".solution-nav")).not.toBeNull();
  await pointer("pointerdown", cell(0, 0));
  await pointer("pointermove", get(".pieces"));
  await pointer("pointerup", get(".pieces"));
  expect(get(".solution-nav")).toBeNull();
  expect(cell(0, 0).dataset.piece).toBe("");
});

test("unmount releases capture, cancels the worker, and stops the clock", async () => {
  await click(button("Solve"));
  await pointer("pointerdown", get(".piece-I"));
  app.$destroy();
  app = null;
  expect(capture).toBeNull();
  expect(job.terminate).toHaveBeenCalledOnce();
  // Drain jsdom's pending storage notifications; a leaked interval would recur.
  vi.advanceTimersByTime(2000);
  expect(vi.getTimerCount()).toBe(0);
});

test("invalid custom minutes cannot reuse a previous duration; completion freezes elapsed time", async () => {
  await click(get(".gear-btn"));
  await click(button("Custom"));
  const input = get(".custom-input");
  for (const value of ["", "99", "0", "1.5", "10"]) {
    input.value = value;
    input.dispatchEvent(new Event("input"));
    await tick();
    expect(get(".primary-btn").disabled).toBe(value !== "10");
  }
  await click(get(".primary-btn"));
  await job.respond();
  expect(get(".timer").textContent.trim()).toBe("10:00");
  vi.advanceTimersByTime(7000);
  await click(button("Solve"));
  await job.respond();
  vi.advanceTimersByTime(3000);
  await tick();
  expect(get(".timer").textContent.trim()).toBe("00:07");
});

test("switching editions swaps only the bonus pair and keeps classic placements", async () => {
  await click(get(".piece-S"));
  await click(cell(0, 0));
  await click(get(".gear-btn"));
  expect(get("#edition").value).toBe("classic");
  expect(get(".bonus-preview")).toBeNull();
  expect(get(".exclusions")).toBeNull();
  expect(all(".piece")).toHaveLength(12);
  await chooseEdition("magenta");
  expect(get(".exclusions").open).toBe(false);
  expect(all(".piece:enabled")).toHaveLength(13);
  expect(all(".bonus-preview svg").map((el) => el.childElementCount)).toEqual([5, 4]);
  expect(
    all(".piece")
      .slice(-2)
      .map((el) => el.dataset.piece),
  ).toEqual(["F", "Z"]);
  expect(JSON.parse(localStorage.getItem("kanoodle-settings")).edition).toBe("magenta");
  await click(get(".close-btn"));
  await click(get(".piece-F"));
  await click(cell(0, 3));
  expect(cell(0, 4).dataset.piece).toBe("F");
  await click(button("Solve"));
  expect(job.request.options.edition).toBe("magenta");
  await click(get(".gear-btn"));
  await chooseEdition("fan");
  expect(job.terminate).toHaveBeenCalledOnce();
  expect(all(".bonus-preview svg").map((el) => el.childElementCount)).toEqual([4, 5]);
  expect(
    all(".piece")
      .slice(-2)
      .map((el) => el.dataset.piece),
  ).toEqual(["m", "M"]);
  expect(cell(0, 4).dataset.piece).toBe("");
  expect(cell(0, 0).dataset.piece).toBe("S");
  await chooseEdition("classic");
  expect(get(".bonus-preview")).toBeNull();
  expect(all(".piece")).toHaveLength(12);
});

test("both packs keep shared placements; excluding a placed piece is reversible", async () => {
  await click(get(".gear-btn"));
  await chooseEdition("fan");
  await click(get(".close-btn"));
  await click(get(".piece-m"));
  await click(cell(0, 0));
  await click(get(".gear-btn"));
  await chooseEdition("combined");
  expect(all(".bonus-preview svg")).toHaveLength(4);
  expect(all(".piece")).toHaveLength(16);
  expect(cell(0, 1).dataset.piece).toBe("m");
  await click(get(".close-btn"));
  await click(button("Solve"));
  await click(get(".gear-btn"));
  await click(get(".exclusions summary"));
  await click(get('[aria-label="Exclude piece m"]'));
  expect(job.terminate).toHaveBeenCalledOnce();
  expect(cell(0, 1).dataset.piece).toBe("");
  await click(get(".close-btn"));
  expect(get(".piece-m").disabled).toBe(true);
  await pointer("pointerdown", get(".piece-m"));
  expect(capture).toBeNull();
  await click(get('[aria-label="Undo"]'));
  expect(cell(0, 1).dataset.piece).toBe("m");
  await click(get('[aria-label="Redo"]'));
  expect(location.hash).toBe("#p=1.combined.-m");
  await click(get(".gear-btn"));
  await click(get(".exclusions summary"));
  await click(button("Clear exclusions"));
  expect(get(".piece-m").disabled).toBe(false);
  await click(get('[aria-label="Exclude piece I"]'));
  await chooseEdition("classic");
  expect(location.hash).toBe("#p=1.classic");
  expect(all(".piece:enabled")).toHaveLength(12);
});

test("exclusions survive reload and apply to hints, checks and generated games", async () => {
  await click(get(".gear-btn"));
  await chooseEdition("fan");
  await click(get(".exclusions summary"));
  await click(get('[aria-label="Exclude piece I"]'));
  await click(get('[aria-label="Exclude piece S"]'));
  expect(get(".exclusions [role=alert]")).not.toBeNull();
  await click(get('[aria-label="Exclude piece S"]'));
  expect(get(".exclusions [role=alert]")).toBeNull();
  app.$destroy();
  history.replaceState(null, "", "/");
  mount();
  expect(get(".piece-I").disabled).toBe(true);
  for (const label of ["Solvable?", "Hint", "Random Game", "Solve"]) {
    await click(button(label));
    expect(job.request.options.excluded).toEqual(["I"]);
    await job.respond();
    expect(parsePuzzle(location.hash).board.flat()).not.toContain("I");
  }
  await click(get(".gear-btn"));
  await click(get(".primary-btn"));
  expect(job.request.options.excluded).toEqual(["I"]);
  await job.respond();
  app.$destroy();
  mount();
  vi.setSystemTime(Date.now() + 180000);
  document.dispatchEvent(new Event("visibilitychange"));
  await tick();
  const cells = parsePuzzle(location.hash).board.flat();
  expect(cells).not.toContain(null);
  expect(cells).not.toContain("I");
  expect(get(".piece-I").disabled).toBe(true);
});

test("the old bonus switch migrates to Fan Edition and Magenta survives reload", async () => {
  app.$destroy();
  history.replaceState(null, "", "/");
  localStorage.clear();
  localStorage.setItem(
    "kanoodle-settings",
    JSON.stringify({ fanEditionEnabled: true, isLightMode: false }),
  );
  mount();
  await click(get(".gear-btn"));
  expect(get("#edition").value).toBe("fan");
  await chooseEdition("magenta");
  app.$destroy();
  mount();
  await click(get(".gear-btn"));
  expect(get("#edition").value).toBe("magenta");
  expect(get(".piece-F")).not.toBeNull();
  expect(get(".piece-m")).toBeNull();
});

test.each(["fan", "magenta"])(
  "expiry restores the %s solution and leaves unused pieces available",
  async (edition) => {
    await click(get(".gear-btn"));
    await chooseEdition(edition);
    await click(get(".primary-btn"));
    expect(job.request.options.edition).toBe(edition);
    await job.respond();
    vi.setSystemTime(Date.now() + 180000);
    document.dispatchEvent(new Event("visibilitychange"));
    await tick();
    expect(get('[role="status"]').textContent).toBe("Time's up!");
    expect(get(".timer").textContent.trim()).toBe("02:00");
    const used = new Set(all(".circle").map((el) => el.dataset.piece));
    expect(used.has("")).toBe(false);
    expect(all(".piece")).toHaveLength(14);
    for (const piece of all(".piece")) expect(piece.disabled).toBe(used.has(piece.dataset.piece));
  },
);
