import {
  alignedShapes,
  editions,
  emptyBoard,
  initialShapes,
  orientationIndex,
  originOf,
  pieceNames,
  pieces,
  place,
} from "./pieces.js";

const STORAGE_KEY = "kanoodle-progress";

// Share placements and optional exclusions (- followed by the piece name).
export function puzzleHash(edition, board, shapes, excluded = []) {
  let hash = `#p=1.${edition}`;
  for (const name of pieceNames(edition)) {
    if (excluded.includes(name)) {
      hash += `.-${name}`;
      continue;
    }
    const origin = originOf(board, name);
    if (!origin) continue;
    const index = orientationIndex(name, shapes[name]);
    hash += `.${name}${index}${origin.row}${origin.col.toString(16)}`;
  }
  return hash;
}

export function parsePuzzle(hash) {
  if (typeof hash !== "string" || hash.length > 100) return null;
  const [version, edition, ...tokens] = hash.split(".");
  if (version !== "#p=1" || !Object.hasOwn(editions, edition)) return null;
  const available = new Set(pieceNames(edition));
  const excluded = [];
  const shapes = initialShapes();
  let board = emptyBoard();
  for (const token of tokens) {
    if (/^-[a-zA-Z]$/.test(token)) {
      if (edition === "classic" || !available.delete(token[1])) return null;
      excluded.push(token[1]);
      continue;
    }
    // Older links and saves also included tray orientations without coordinates.
    if (!/^[a-zA-Z][0-7](?:[0-4][0-9a])?$/.test(token)) return null;
    const [name, index, row, col] = token;
    if (!available.delete(name)) return null;
    const shape = pieces[name].orientations[index];
    if (!shape) return null;
    shapes[name] = shape;
    if (row !== undefined) {
      board = place(board, name, shape, Number(row), parseInt(col, 16));
      if (!board) return null;
    }
  }
  return { edition, board, shapes, excluded };
}

export function saveProgress({ hash, timer, assisted, challenge, edition, shapes, placed }) {
  try {
    const tray = {};
    for (const name of pieceNames(edition)) {
      if (placed.has(name)) continue;
      const index = orientationIndex(name, shapes[name]);
      if (index) tray[name] = index;
    }
    const game = { hash, tray, timer, assisted };
    if (challenge) {
      game.solution = puzzleHash(
        edition,
        challenge.solution,
        alignedShapes(challenge.solution, initialShapes()),
      );
      game.chosen = [...challenge.chosen];
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  } catch {
    // The URL still works when storage is unavailable.
  }
}

export function loadProgress(hash) {
  const shared = parsePuzzle(hash);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!saved || (shared && hash !== saved.hash)) return shared;
    const puzzle = shared ?? parsePuzzle(saved.hash);
    if (!puzzle) return null;
    for (const name of pieceNames(puzzle.edition)) {
      const index = saved.tray?.[name];
      if (!Number.isInteger(index) || originOf(puzzle.board, name)) continue;
      puzzle.shapes[name] = pieces[name].orientations[index] ?? puzzle.shapes[name];
    }
    const { timer } = saved;
    if (
      !Number.isFinite(timer?.start) ||
      !Number.isFinite(timer.duration) ||
      !(timer.stopped === null || Number.isFinite(timer.stopped))
    )
      return puzzle;
    if (timer.duration && timer.stopped === null) {
      const solution = parsePuzzle(saved.solution);
      if (
        solution?.edition !== puzzle.edition ||
        solution.board.flat().includes(null) ||
        puzzle.excluded.some((name) => solution.board.flat().includes(name)) ||
        !Array.isArray(saved.chosen)
      )
        return puzzle;
      puzzle.challenge = { solution: solution.board, chosen: new Set(saved.chosen) };
    }
    return { ...puzzle, timer, assisted: saved.assisted === true };
  } catch {
    return shared;
  }
}
