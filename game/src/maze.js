// maze.js — seeded maze generation, feature placement and pathfinding for EMBERWICK.
// A maze is a grid of cells; each cell is a bitmask of the walls it still has
// (N=1, E=2, S=4, W=8). Everything here is pure and deterministic for a given seed.

export const WALL = { N: 1, E: 2, S: 4, W: 8 };

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, wall: WALL.N, opposite: WALL.S },
  { name: 'E', dx: 1, dy: 0, wall: WALL.E, opposite: WALL.W },
  { name: 'S', dx: 0, dy: 1, wall: WALL.S, opposite: WALL.N },
  { name: 'W', dx: -1, dy: 0, wall: WALL.W, opposite: WALL.E },
];

/** mulberry32: a tiny deterministic PRNG, so every depth is the same maze for everyone. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellIndex(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;
}

/** Canonical key for the edge between a cell and its neighbour in direction `dirName`. */
export function edgeKey(x, y, dirName) {
  if (dirName === 'E') return `${x},${y},E`;
  if (dirName === 'W') return `${x - 1},${y},E`;
  if (dirName === 'S') return `${x},${y},S`;
  return `${x},${y - 1},S`; // 'N'
}

/**
 * Carve a maze with an iterative recursive backtracker, then braid it: knock through
 * a share of dead-end walls so the labyrinth has loops to escape through (and to get
 * lost in). `braid` is 0..1; deeper levels braid less, so wrong turns cost more.
 */
export function generateMaze(cols, rows, seed, braid) {
  const rng = makeRng(seed);
  const cells = new Uint8Array(cols * rows).fill(WALL.N | WALL.E | WALL.S | WALL.W);
  const maze = { cols, rows, cells, seed };
  const visited = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: rows - 1 }];
  visited[cellIndex(maze, 0, rows - 1)] = 1;

  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (inside(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)]) options.push(d);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const d = options[Math.floor(rng() * options.length)];
    const nx = cur.x + d.dx;
    const ny = cur.y + d.dy;
    cells[cellIndex(maze, cur.x, cur.y)] &= ~d.wall;
    cells[cellIndex(maze, nx, ny)] &= ~d.opposite;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }

  // Braid: open some dead ends into loops.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const mask = cells[cellIndex(maze, x, y)];
      const open = DIRS.filter((d) => !(mask & d.wall)).length;
      if (open !== 1 || rng() > braid) continue;
      const knockable = DIRS.filter((d) => {
        const nx = x + d.dx;
        const ny = y + d.dy;
        return (mask & d.wall) && inside(maze, nx, ny);
      });
      if (knockable.length === 0) continue;
      const d = knockable[Math.floor(rng() * knockable.length)];
      cells[cellIndex(maze, x, y)] &= ~d.wall;
      cells[cellIndex(maze, x + d.dx, y + d.dy)] &= ~d.opposite;
    }
  }
  return maze;
}

/** Neighbours reachable from a cell: no wall between, and the edge is not gate-blocked. */
export function openNeighbours(maze, x, y, blockedEdges) {
  const mask = maze.cells[cellIndex(maze, x, y)];
  const out = [];
  for (const d of DIRS) {
    if (mask & d.wall) continue;
    const nx = x + d.dx;
    const ny = y + d.dy;
    if (!inside(maze, nx, ny)) continue;
    if (blockedEdges && blockedEdges.has(edgeKey(x, y, d.name))) continue;
    out.push({ x: nx, y: ny, dir: d.name });
  }
  return out;
}

/** Breadth-first distances from a cell; -1 where unreachable. */
export function distancesFrom(maze, from, blockedEdges) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [from];
  dist[cellIndex(maze, from.x, from.y)] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    const d0 = dist[cellIndex(maze, cur.x, cur.y)];
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const i = cellIndex(maze, n.x, n.y);
      if (dist[i] === -1) {
        dist[i] = d0 + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

/** Shortest path (list of cells, start first) or null. Used for click-to-move and placement. */
export function findPath(maze, from, to, blockedEdges) {
  if (from.x === to.x && from.y === to.y) return [{ ...from }];
  const prev = new Int32Array(maze.cols * maze.rows).fill(-2);
  const queue = [from];
  prev[cellIndex(maze, from.x, from.y)] = -1;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y, blockedEdges)) {
      const i = cellIndex(maze, n.x, n.y);
      if (prev[i] !== -2) continue;
      prev[i] = cellIndex(maze, cur.x, cur.y);
      if (n.x === to.x && n.y === to.y) {
        const path = [];
        let at = i;
        while (at !== -1) {
          path.push({ x: at % maze.cols, y: Math.floor(at / maze.cols) });
          at = prev[at];
        }
        return path.reverse();
      }
      queue.push(n);
    }
  }
  return null;
}

function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const mask = maze.cells[cellIndex(maze, x, y)];
      if (DIRS.filter((d) => !(mask & d.wall)).length === 1) out.push({ x, y });
    }
  }
  return out;
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Dress a carved maze for play: start bottom-left, exit at the farthest reachable cell,
 * bronze gates across the solution path with their keys hidden in reachable side
 * branches, ember shards and oil flasks favouring dead ends, braziers near the route.
 * Returns everything the game needs to run the depth.
 */
export function placeFeatures(maze, options) {
  const rng = makeRng(maze.seed ^ 0x9e3779b9);
  const start = { x: 0, y: maze.rows - 1 };
  const distAll = distancesFrom(maze, start, null);

  // The way out: the cell the longest walk reaches, biased to the far corner.
  let exit = start;
  let bestScore = -1;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const d = distAll[cellIndex(maze, x, y)];
      const score = d + (x - y) * 0.35;
      if (score > bestScore) {
        bestScore = score;
        exit = { x, y };
      }
    }
  }

  const solution = findPath(maze, start, exit, null) || [start, exit];
  const onSolution = new Set(solution.map((c) => cellIndex(maze, c.x, c.y)));
  const taken = new Set([cellIndex(maze, start.x, start.y), cellIndex(maze, exit.x, exit.y)]);

  // Gates sit on the solution path so they cannot be walked around; each key hides in
  // the region reachable while that gate (and any later one) is still shut.
  const gates = [];
  const keys = [];
  const gateCount = Math.min(options.gates, Math.max(0, Math.floor(solution.length / 9)));
  const gateEdges = new Set();
  for (let g = 0; g < gateCount; g++) {
    const at = Math.floor(((g + 1) / (gateCount + 1)) * (solution.length - 1));
    const a = solution[at];
    const b = solution[at + 1];
    if (!a || !b) continue;
    const dirName = b.x > a.x ? 'E' : b.x < a.x ? 'W' : b.y > a.y ? 'S' : 'N';
    const key = edgeKey(a.x, a.y, dirName);
    if (gateEdges.has(key)) continue;
    gateEdges.add(key);
    gates.push({ edge: key, ax: a.x, ay: a.y, bx: b.x, by: b.y, open: false });
  }
  // Place keys from the last gate backwards so each key is reachable in order.
  for (let g = gates.length - 1; g >= 0; g--) {
    const shut = new Set(gates.slice(g).map((gate) => gate.edge));
    const reach = distancesFrom(maze, start, shut);
    const candidates = [];
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        const i = cellIndex(maze, x, y);
        if (reach[i] < 4 || taken.has(i)) continue;
        const mask = maze.cells[i];
        const isDeadEnd = DIRS.filter((d) => !(mask & d.wall)).length === 1;
        // Prefer a real detour: off the solution path, far from the start, dead ends best.
        const score = reach[i] + (onSolution.has(i) ? 0 : 14) + (isDeadEnd ? 10 : 0) + rng() * 6;
        candidates.push({ x, y, score });
      }
    }
    candidates.sort((p, q) => q.score - p.score);
    const spot = candidates[0] || { x: start.x + 1, y: start.y };
    keys.push({ x: spot.x, y: spot.y, taken: false });
    taken.add(cellIndex(maze, spot.x, spot.y));
  }
  keys.reverse();

  // Shards and oil favour dead ends: a wrong turn should cost light but pay embers.
  const ends = shuffled(deadEnds(maze).filter((c) => !taken.has(cellIndex(maze, c.x, c.y))), rng);
  const farCells = shuffled(
    Array.from({ length: maze.cols * maze.rows }, (_, i) => ({ x: i % maze.cols, y: Math.floor(i / maze.cols) }))
      .filter((c) => !taken.has(cellIndex(maze, c.x, c.y)) && distAll[cellIndex(maze, c.x, c.y)] > 5),
    rng,
  );
  const pickSpots = (count) => {
    const spots = [];
    for (const pool of [ends, farCells]) {
      for (const c of pool) {
        if (spots.length >= count) break;
        const i = cellIndex(maze, c.x, c.y);
        if (taken.has(i)) continue;
        if (spots.some((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 3)) continue;
        spots.push(c);
        taken.add(i);
      }
      if (spots.length >= count) break;
    }
    return spots;
  };
  const shards = pickSpots(options.shards).map((c) => ({ ...c, taken: false }));
  const oils = pickSpots(options.oils).map((c) => ({ ...c, taken: false }));

  // Braziers stand near the route at intervals: light one to anchor a lit landmark.
  const braziers = [];
  const stride = Math.max(6, Math.floor(solution.length / (options.braziers + 1)));
  for (let i = stride; i < solution.length - 2 && braziers.length < options.braziers; i += stride) {
    const c = solution[i];
    const idx = cellIndex(maze, c.x, c.y);
    if (taken.has(idx)) continue;
    braziers.push({ x: c.x, y: c.y, lit: false });
    taken.add(idx);
  }

  return { start, exit, solution, gates, keys, shards, oils, braziers };
}
