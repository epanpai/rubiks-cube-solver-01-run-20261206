// Whole-cube rotations and the inverse cube, for solving one cube from several
// two-phase views. Written for this entry.
//
// A "view" is the same cube seen with a different face as U (and a different face
// as F): the two-phase search's phase-2 subgroup is <U, D, R2, F2, L2, B2>, so the
// choice of axis changes the search completely, and different views find
// different (often shorter) solutions. The inverse cube is another view: a
// solution of the inverse, inverted, solves the cube.
//
// How a rotation is applied: a rotation is fixed by where it sends the U and F
// face normals. Every facelet has a 3D position (face normal + row/column
// offsets); the rotation moves each facelet to a new facelet position, and its
// colour letter is renamed to the face that colour's centre now occupies. The
// relabelled facelet string is a valid cube string, and a solution S of it maps
// back move by move: a move on face f in the rotated frame is a move on the
// face that f came from, with the same power.

export const FACES = 'URFDLB';

// Per-face basis: normal, "up" (the direction row 0 lies in), "right" (column +).
// Rows read as the face is seen from outside, U up for R, F, L and B, F at the
// bottom of U's picture and at the top of D's (the kit's cube.mjs header).
const BASIS = {
  U: { n: [0, 1, 0], u: [0, 0, -1], r: [1, 0, 0] },
  R: { n: [1, 0, 0], u: [0, 1, 0], r: [0, 0, -1] },
  F: { n: [0, 0, 1], u: [0, 1, 0], r: [1, 0, 0] },
  D: { n: [0, -1, 0], u: [0, 0, 1], r: [1, 0, 0] },
  L: { n: [-1, 0, 0], u: [0, 1, 0], r: [0, 0, 1] },
  B: { n: [0, 0, -1], u: [0, 1, 0], r: [-1, 0, 0] },
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const key = (v) => v.join(',');

/**
 * A rotation from the target U' and F' normals (unit axis vectors, perpendicular).
 * Returns { pi, posMap, backFace }:
 *   pi: old face letter -> new face letter (where that face's centre goes),
 *   posMap: old facelet position (0..53) -> new facelet position,
 *   backFace: new face letter -> old face letter.
 */
export function makeRotation(U2, F2) {
  const R2 = cross(U2, F2);
  // M's columns are the images of e_x = R, e_y = U, e_z = F.
  const M = [
    [R2[0], U2[0], F2[0]],
    [R2[1], U2[1], F2[1]],
    [R2[2], U2[2], F2[2]],
  ];
  const mv = (v) => [dot(M[0], v), dot(M[1], v), dot(M[2], v)];
  const faceByNormal = {};
  for (const f of FACES) faceByNormal[key(BASIS[f].n)] = f;
  const pi = {};
  const posMap = new Array(54);
  for (const f of FACES) {
    const b = BASIS[f];
    pi[f] = faceByNormal[key(mv(b.n))];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const p = [
          b.n[0] + b.u[0] * (1 - r) + b.r[0] * (c - 1),
          b.n[1] + b.u[1] * (1 - r) + b.r[1] * (c - 1),
          b.n[2] + b.u[2] * (1 - r) + b.r[2] * (c - 1),
        ];
        const p2 = mv(p);
        const f2 = faceByNormal[key(mv(b.n))];
        const b2 = BASIS[f2];
        const d = [p2[0] - b2.n[0], p2[1] - b2.n[1], p2[2] - b2.n[2]];
        const r2 = 1 - dot(d, b2.u);
        const c2 = 1 + dot(d, b2.r);
        posMap[9 * FACES.indexOf(f) + r * 3 + c] = 9 * FACES.indexOf(f2) + r2 * 3 + c2;
      }
    }
  }
  const backFace = {};
  for (const f of FACES) backFace[pi[f]] = f;
  return { pi, posMap, backFace };
}

/** The relabelled facelet string of cube string `s` under rotation `rot`. */
export function rotateString(s, rot) {
  const out = new Array(54);
  for (let p = 0; p < 54; p++) out[rot.posMap[p]] = rot.pi[s[p]];
  return out.join('');
}

/** Map a solution (move numbers, in the rotated frame) back to the original frame. */
export function mapBack(moves, rot) {
  return moves.map((m) => FACES.indexOf(rot.backFace[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}

/** The facelet string of the inverse cube of `s`. */
export function inverseString(s, Cube) {
  const c = Cube.fromFacelets(s);
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    const j = c.cp[i];
    inv.cp[j] = i;
    inv.co[j] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const j = c.ep[i];
    inv.ep[j] = i;
    inv.eo[j] = c.eo[i];
  }
  return inv.toFacelets();
}

/** The inverse of a move sequence: reversed, each move inverted (power 0<->2, 1 stays). */
export function invertMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((m) => ((m / 3) | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1));
}
