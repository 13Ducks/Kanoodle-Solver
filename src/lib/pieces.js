export const ROWS = 5;
export const COLS = 11;

// Both the tray and solver use these same footprints. Never mutate a shape.
function piece(color, ...rows) {
  const shape = rows.map((row) => Array.from(row, Number));
  return { color, shape, orientations: orientations(shape) };
}

const classicPieces = {
  l: piece("#FA430A", "111", "100"),
  L: piece("#033699", "1111", "0001"),
  S: piece("#72E946", "11", "11"),
  i: piece("#A3987F", "11", "10"),
  N: piece("#10783A", "1100", "0111"),
  V: piece("#A2DDD7", "100", "100", "111"),
  P: piece("#B90006", "11", "11", "10"),
  U: piece("#FEE01F", "11", "10", "11"),
  W: piece("#F13679", "100", "110", "011"),
  X: piece("#7A8184", "010", "111", "010"),
  Y: piece("#FDD7CB", "01", "11", "01", "01"),
  I: piece("#612690", "1", "1", "1", "1"),
};

export const pieces = {
  ...classicPieces,
  m: piece("#000000", "010", "111"),
  M: piece("#1a1a1a", "001", "111", "100"),
  F: piece("#000000", "010", "111", "100"),
  Z: piece("#1a1a1a", "110", "011"),
};

export const editions = {
  classic: { label: "Classic", bonus: [] },
  fan: { label: "Fan Edition", bonus: ["m", "M"] },
  magenta: { label: "Magenta Fan Edition", bonus: ["F", "Z"] },
  combined: { label: "Both Fan Editions", bonus: ["m", "M", "F", "Z"] },
};

export function pieceNames(edition = "classic", excluded = []) {
  const names = [...Object.keys(classicPieces), ...editions[edition].bonus];
  return excluded.length ? names.filter((name) => !excluded.includes(name)) : names;
}

// Even with enough pieces, their sizes may not add up to exactly the space left.
export function canCoverArea(names, area = ROWS * COLS) {
  const totals = new Set([0]);
  for (const name of names) {
    const size = pieces[name].shape.flat().filter(Boolean).length;
    for (const total of [...totals]) totals.add(total + size);
  }
  return totals.has(area);
}

export function rotate(shape) {
  return shape[0].map((_, col) => shape.map((row) => row[col]).reverse());
}

export function flip(shape) {
  return shape.map((row) => [...row].reverse());
}

function orientations(shape) {
  const unique = new Map();
  for (let current of [shape, flip(shape)]) {
    for (let i = 0; i < 4; i++) {
      unique.set(JSON.stringify(current), current);
      current = rotate(current);
    }
  }
  return [...unique.values()];
}

export function cycle(name, shape) {
  const options = pieces[name].orientations;
  const index = orientationIndex(name, shape);
  return options[(index + 1) % options.length];
}

export function orientationIndex(name, shape) {
  const key = JSON.stringify(shape);
  return pieces[name].orientations.findIndex((option) => JSON.stringify(option) === key);
}

export function initialShapes() {
  return Object.fromEntries(Object.entries(pieces).map(([name, piece]) => [name, piece.shape]));
}

// The top-left of a piece's bounding box can itself be empty.
export function originOf(board, name) {
  const row = board.findIndex((line) => line.includes(name));
  if (row < 0) return null;
  const col = Math.min(...board.map((line) => (line.includes(name) ? line.indexOf(name) : COLS)));
  return { row, col };
}

// Generated puzzles and hints can place a piece in a different orientation than the tray.
export function alignedShapes(board, shapes) {
  const result = { ...shapes };
  for (const name of new Set(board.flat().filter(Boolean))) {
    const { row, col } = originOf(board, name);
    result[name] = pieces[name].orientations.find((shape) =>
      shape.every((line, r) =>
        line.every((filled, c) => !filled || board[row + r]?.[col + c] === name),
      ),
    );
  }
  return result;
}

export function emptyBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

export function withoutPiece(board, name) {
  return board.map((row) => row.map((cell) => (cell === name ? null : cell)));
}

export function fits(board, name, shape, row, col) {
  return shape.every((line, r) =>
    line.every((filled, c) => {
      const cell = board[row + r]?.[col + c];
      return !filled || cell === null || cell === name;
    }),
  );
}

export function place(board, name, shape, row, col) {
  if (!fits(board, name, shape, row, col)) return null;
  const result = withoutPiece(board, name);
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      result[row + r][col + c] = name;
    }
  }
  return result;
}

export function shuffled(values) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
