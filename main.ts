// Six-view node-budgeted two-phase Rubik's Cube solver.
//
// The search core (twophase.mjs, cube.mjs) is the kit's house baseline,
// two-phase 1.0.0 (MIT; NOTICE), Herbert Kociemba's two-phase algorithm as
// cubejs implements it. What this entry adds, and where its edge over the
// baseline comes from:
//   - it keeps searching after the first solution, for shorter ones, under a
//     fixed NODE budget (never the wall clock), so two executions write the
//     same bytes;
//   - it solves every cube from six views: three axes (U/D, R/L, F/B as the
//     phase-2 axis) times the cube and its inverse, and keeps the shortest
//     solution any view finds;
//   - a solution of 16 moves or fewer stops the search for that cube early;
//   - if no view finds a solution within the budget, it falls back to the
//     baseline's own first-solution search, so every instance is answered.
//
// Budget: 10,000,000 nodes per view, 6 views, 10 cubes — about 25 seconds on
// one CPU for a whole set, inside the 60-second wall. The repository is far
// under the 1 MiB cap; every table is built at run time from the code.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { makeRotation, rotateString, mapBack, inverseString, invertMoves } from './views.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The three phase-2 axes, as (new U, new F) normals: UD, RL, FB.
const AXES = [
  { U: [0, 1, 0], F: [0, 0, 1] },
  { U: [1, 0, 0], F: [0, 0, 1] },
  { U: [0, 0, 1], F: [0, 1, 0] },
];
const NODES_PER_VIEW = 10_000_000;
const MAX_LEN = 20;
const STOP_LEN = 16;

initTables();

for (const id of readdirSync(I).sort()) {
  const s = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const orig = Cube.fromFacelets(s);
  if (orig === null) throw new Error(`${id}/cube.txt names no cube`);

  let best = null;
  outer: for (const ax of AXES) {
    const rot = makeRotation(ax.U, ax.F);
    const rotated = rotateString(s, rot);
    const variants = [
      { str: rotated, unmap: (m) => mapBack(m, rot) },
      { str: inverseString(rotated, Cube), unmap: (m) => mapBack(invertMoves(m), rot) },
    ];
    for (const v of variants) {
      const c = Cube.fromFacelets(v.str);
      if (c === null) throw new Error(`${id}: rotated cube is not a cube`);
      const { moves } = solve(c, { maxLength: MAX_LEN, nodes: NODES_PER_VIEW, first: false });
      if (moves && (!best || moves.length < best.length)) {
        best = v.unmap(moves);
        if (best.length <= STOP_LEN) break outer;
      }
    }
  }
  if (!best) {
    // Last resort: the baseline's own first solution (at most 22 moves).
    const { moves } = solve(orig, { maxLength: 22, first: true });
    best = moves;
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ?? []).map(moveName).join(' ') + '\n');
}
