import { expect, test } from "vitest";
import {
  editions,
  emptyBoard,
  initialShapes,
  pieceNames,
  pieces,
  place,
  COLS,
  ROWS,
} from "../src/lib/pieces.js";
import { parsePuzzle, puzzleHash } from "../src/lib/progress.js";

test.each(Object.keys(editions))(
  "every %s piece and orientation round-trips at the far edge",
  (edition) => {
    for (const name of pieceNames(edition)) {
      for (const shape of pieces[name].orientations) {
        const board = place(emptyBoard(), name, shape, ROWS - shape.length, COLS - shape[0].length);
        const shapes = { ...initialShapes(), [name]: shape };
        expect(parsePuzzle(puzzleHash(edition, board, shapes))).toEqual({
          edition,
          board,
          shapes,
          excluded: [],
        });
      }
    }
  },
);

test("shared exclusions use tray order and leave old URLs unchanged when cleared", () => {
  const board = place(emptyBoard(), "m", pieces.m.shape, 0, 0);
  const shapes = initialShapes();
  const hash = puzzleHash("combined", board, shapes, ["Z", "I"]);
  expect(hash).toBe("#p=1.combined.-I.m000.-Z");
  expect(parsePuzzle(hash)).toEqual({ edition: "combined", board, shapes, excluded: ["I", "Z"] });
  expect(puzzleHash("fan", board, shapes, [])).toBe("#p=1.fan.m000");
});

test("links reject bad versions, editions, orientations, overlaps and impossible placements", () => {
  for (const hash of [
    "#p=2.classic",
    "#p=1.toString",
    "#p=1.classic.F000",
    "#p=1.magenta.m000",
    "#p=1.classic.S100",
    "#p=1.classic.S000.S003",
    "#p=1.classic.S000.I001",
    "#p=1.fan.I040",
    "#p=1.magenta.Z00a",
    "#p=1.classic.I0a",
    "#p=1.classic.I000.extra",
    "#p=1.classic.-I",
    "#p=1.fan.-Z",
    "#p=1.combined.-m.-m",
    "#p=1.magenta.-F.F000",
    "#p=1.fan.S000.-S",
  ])
    expect(parsePuzzle(hash)).toBeNull();
});
