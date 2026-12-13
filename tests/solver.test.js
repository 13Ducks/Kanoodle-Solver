import { expect, test } from "vitest";
import { solve } from "../src/components/NoodleSolver.js";
import {
  cycle,
  emptyBoard,
  flip,
  pieceNames,
  pieces,
  place,
  rotate,
  withoutPiece,
} from "../src/lib/pieces.js";

test("the tray cycles through each unique orientation exactly once", () => {
  for (const [name, piece] of Object.entries(pieces)) {
    const seen = new Set();
    let shape = piece.shape;
    for (let i = 0; i < piece.orientations.length; i++) {
      seen.add(JSON.stringify(shape));
      shape = cycle(name, shape);
    }
    expect(seen.size).toBe(piece.orientations.length);
    expect(shape).toEqual(piece.shape);
    expect(rotate(rotate(rotate(rotate(shape))))).toEqual(shape);
    expect(flip(flip(shape))).toEqual(shape);
  }
  expect(pieces.M.orientations).toHaveLength(4);
  expect(pieces.F.orientations).toHaveLength(8);
  expect(pieces.Z.orientations).toHaveLength(4);
});

test.each(["classic", "fan", "magenta"])(
  "distinct solutions preserve the clues and use only the %s set",
  (edition) => {
    const board = place(emptyBoard(), "S", pieces.S.shape, 0, 0);
    const result = solve(board, { findAll: true, edition, limit: 20 });
    expect(result.count).toBe(20);
    expect(result.limitReached).toBe(true);
    expect(new Set(result.solutions.map((grid) => JSON.stringify(grid))).size).toBe(20);
    for (const grid of result.solutions) {
      const cells = grid.flat();
      expect(cells).not.toContain(null);
      expect(grid[0][0]).toBe("S");
      expect(grid[1][1]).toBe("S");
      for (const name of new Set(cells)) {
        expect(pieceNames(edition)).toContain(name);
        expect(cells.filter((cell) => cell === name)).toHaveLength(
          pieces[name].shape.flat().filter(Boolean).length,
        );
      }
    }
  },
);

test("a board missing only M has one completion, including in count-only mode", () => {
  const board = ["lllNNNmmmii", "lLLLLNNmUUi", "PPPWLSSMMUV", "PPYWWSSMUUV", "YYYYWWMMVVV"].map(
    (row) => [...row],
  );
  const partial = withoutPiece(board, "M");
  const options = { findAll: true, edition: "fan" };
  expect(solve(partial, options).solutions).toEqual([board]);
  expect(solve(partial, { ...options, countOnly: true })).toEqual({
    count: 1,
    solutions: [],
    limitReached: false,
  });
});

test("only Magenta can fill this gap with its F and Z pieces", () => {
  const board = ["lllNNPPYYYY", "lNNNPPPWYFF", "LLLLUUWWFFV", "SSiLUWWZZFV", "SSiiUUZZVVV"].map(
    (row) => [...row],
  );
  const partial = withoutPiece(withoutPiece(board, "F"), "Z");
  expect(solve(partial, { edition: "magenta", findAll: true }).solutions).toEqual([board]);
  expect(solve(partial, { edition: "fan" }).count).toBe(0);
  expect(solve(partial).count).toBe(0);
});

test("a legal L trapping a three-square straight gap cannot be solved", () => {
  const board = place(emptyBoard(), "L", flip(rotate(pieces.L.shape)), 0, 9);
  expect(board).not.toBeNull();
  expect(solve(board, { edition: "fan" }).count).toBe(0);
});
