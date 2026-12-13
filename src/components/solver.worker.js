import { solve } from "./NoodleSolver.js";

self.onmessage = ({ data: { board, options } }) => {
  self.postMessage(solve(board, options));
};
