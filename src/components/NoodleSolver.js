import { COLS, ROWS, canCoverArea, pieceNames, pieces, shuffled } from "../lib/pieces.js";

// Column-first backtracking inspired by Lutz Tautenhahn's Noodle Solver.
// Index each placement by its first occupied square, not its bounding box.
function placementsFor(name) {
  const placements = [];
  for (const shape of pieces[name].orientations) {
    for (let col = 0; col <= COLS - shape[0].length; col++) {
      for (let row = 0; row <= ROWS - shape.length; row++) {
        const cells = [];
        for (let x = 0; x < shape[0].length; x++) {
          for (let y = 0; y < shape.length; y++) {
            if (shape[y][x]) cells.push((col + x) * ROWS + row + y);
          }
        }
        placements.push({ name, cells });
      }
    }
  }
  return placements;
}

const placements = Object.keys(pieces).flatMap(placementsFor);

export function solve(
  board,
  { edition = "classic", excluded = [], findAll = false, countOnly = false, limit = 1000 } = {},
) {
  const available = new Set(pieceNames(edition, excluded));
  const grid = [];
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const name = board[row][col];
      grid.push(name);
      available.delete(name);
    }
  }
  if (
    excluded.length &&
    (excluded.some((name) => grid.includes(name)) ||
      !canCoverArea(available, grid.filter((cell) => !cell).length))
  ) {
    return { solutions: [], count: 0, limitReached: false };
  }

  const choices = grid.map(() => []);
  const reachable = grid.map(Boolean);
  for (const placement of findAll ? placements : shuffled(placements)) {
    const { name, cells } = placement;
    if (!available.has(name) || cells.some((cell) => grid[cell])) continue;
    choices[cells[0]].push(placement);
    for (const cell of cells) reachable[cell] = true;
  }

  const solutions = [];
  const used = {};
  let count = 0;
  function search(first) {
    while (grid[first]) first++;
    if (first === grid.length) {
      count++;
      if (!countOnly) {
        solutions.push(board.map((row, r) => row.map((_, c) => grid[c * ROWS + r])));
      }
      return !findAll || count >= limit;
    }

    candidate: for (const { name, cells } of choices[first]) {
      if (used[name]) continue;
      for (const cell of cells) if (grid[cell]) continue candidate;
      used[name] = true;
      for (const cell of cells) grid[cell] = name;
      if (search(first + 1)) return true;
      for (const cell of cells) grid[cell] = null;
      used[name] = false;
    }
    return false;
  }

  // Reject trapped gaps before searching unrelated parts of the board.
  if (reachable.every(Boolean)) search(0);
  return { solutions, count, limitReached: findAll && count >= limit };
}
