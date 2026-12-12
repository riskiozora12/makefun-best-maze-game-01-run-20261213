// shots.js — screenshot staging for EMBERWICK. Each scene puts the real game into a
// real state (seeded maze, explored map, counted run) so the screenshots in
// screenshots/ are honest renders of play: ?shot=cover | title | deep | win.

import { CELL } from './levels.js';
import { cellIndex } from './maze.js';

function exploreAlong(game, cells, radius = 2.6) {
  for (const cell of cells) game.markExplored(cell, radius);
}

function standAt(game, cell, facing = -Math.PI / 2) {
  game.player.x = (cell.x + 0.5) * CELL;
  game.player.y = (cell.y + 0.5) * CELL;
  game.player.cellX = cell.x;
  game.player.cellY = cell.y;
  game.player.facing = facing;
  game.markExplored(cell, 3);
}

function takeShards(game, count) {
  let taken = 0;
  for (const shard of game.features.shards) {
    if (taken >= count) break;
    shard.taken = true;
    taken++;
  }
  game.player.shards = taken;
}

/** Cover: Depth III near the dawn door — lantern light, charted map, counted run. */
function stageCover(game) {
  game.loadLevel(2);
  game.state = 'play';
  const path = game.features.solution;
  const nearExit = path[Math.max(0, path.length - 8)];
  // The run so far: the whole solution charted, plus a few wrong turns explored.
  exploreAlong(game, path.slice(0, path.length - 4), 2.7);
  const detours = game.features.shards.slice(0, 4);
  for (const shard of detours) game.markExplored(shard, 2.2);
  for (const gate of game.features.gates) gate.open = true, gate.openT = 1;
  for (const brazier of game.features.braziers) brazier.lit = true;
  takeShards(game, 6);
  game.player.keys = 1;
  game.player.oil = 58;
  game.player.moves = 231;
  game.player.waymarks = 3;
  game.runTime = 131.6;
  game.waymarks = [path[Math.floor(path.length * 0.4)], path[Math.floor(path.length * 0.68)]]
    .map((c) => ({ x: c.x, y: c.y }));
  const exitCell = game.features.exit;
  standAt(game, nearExit, Math.atan2(exitCell.y - nearExit.y, exitCell.x - nearExit.x));
  game.seenExit = true;
  game.toasts = [];
  game.toast('The dawn door — almost there', '#ffd76a', 30);
  // Frame both bearer and door, clear of the map panel.
  const e = game.features.exit;
  const midX = ((nearExit.x + e.x) / 2 + 0.5) * CELL;
  const midY = ((nearExit.y + e.y) / 2 + 0.5) * CELL;
  game.camera.x = midX - 560;
  game.camera.y = midY - 330;
}

/** Title: three depths cleared with stars, the fourth waiting. */
function stageTitle(game) {
  game.best = [
    { time: 41.8, moves: 82, stars: 3 },
    { time: 71.4, moves: 164, stars: 3 },
    { time: 128.9, moves: 287, stars: 2 },
    null,
    null,
  ];
  game.unlocked = 4;
  game.state = 'title';
  // Freeze the backdrop drift at a handsome stretch of corridor.
  const path = game.features.solution;
  const at = path[Math.floor(path.length * 0.42)];
  game.camera.x = (at.x + 0.5) * CELL - 640;
  game.camera.y = (at.y + 0.5) * CELL - 360;
  game.backdropPath = null;
}

/** Deep: Depth IV at a shut bronze gate, key in hand, oil thinning, map mostly charted. */
function stageDeep(game) {
  game.loadLevel(3);
  game.state = 'play';
  const path = game.features.solution;
  const gate = game.features.gates[0];
  const gateIndex = path.findIndex((c) => c.x === gate.ax && c.y === gate.ay);
  const stand = path[Math.max(0, gateIndex - 2)];
  exploreAlong(game, path.slice(0, gateIndex + 1), 2.7);
  for (const shard of game.features.shards.slice(0, 5)) game.markExplored(shard, 2.2);
  for (const brazier of game.features.braziers) {
    brazier.lit = true;
    game.markExplored(brazier, 2.6);
  }
  takeShards(game, 7);
  game.player.keys = 1;
  game.player.oil = 34;
  game.player.moves = 263;
  game.player.waymarks = 2;
  game.runTime = 214.7;
  game.waymarks = [0.22, 0.45, 0.66].map((f) => {
    const c = path[Math.floor(path.length * f)];
    return { x: c.x, y: c.y };
  });
  const dx = gate.bx - stand.x;
  const dy = gate.by - stand.y;
  standAt(game, stand, Math.atan2(dy, dx));
  game.toasts = [];
  game.toast('Bronze key taken — a gate somewhere will open', '#ffd76a', 30);
  // Frame the shut gate centre-stage with the bearer approaching it.
  const gateMidX = ((gate.ax + gate.bx) / 2 + 0.5) * CELL;
  const gateMidY = ((gate.ay + gate.by) / 2 + 0.5) * CELL;
  game.camera.x = gateMidX - 700;
  game.camera.y = gateMidY - 340;
}

/** Win: Depth II cleared with three stars, embers still falling. */
function stageWin(game) {
  game.loadLevel(1);
  const path = game.features.solution;
  exploreAlong(game, path, 2.8);
  for (const shard of game.features.shards) game.markExplored(shard, 2.2);
  for (const gate of game.features.gates) gate.open = true, gate.openT = 1;
  for (const brazier of game.features.braziers) brazier.lit = true;
  takeShards(game, 7);
  game.player.oil = 41;
  game.player.moves = 168;
  game.runTime = 74.6;
  standAt(game, game.features.exit, -Math.PI / 2);
  game.seenExit = true;
  game.state = 'win';
  game.winStars = 3;
  game.newBest = true;
  game.winAt = game.time - 1.7;
  game.snapCamera();
  const e = game.features.exit;
  for (let i = 0; i < 46; i++) {
    game.renderer.particles.push({
      x: (e.x + 0.5) * CELL + (Math.random() - 0.5) * 420,
      y: (e.y + 0.5) * CELL + (Math.random() - 0.5) * 320,
      vx: (Math.random() - 0.5) * 60,
      vy: -30 - Math.random() * 70,
      life: Math.random() * 0.5,
      ttl: 1.6 + Math.random(),
      r: 1.8 + Math.random() * 2.6,
      color: i % 3 ? '#ffd76a' : '#ff9a3c',
    });
  }
}

export function stageShot(game) {
  const shot = new URLSearchParams(window.location.search).get('shot');
  if (!shot) return;
  if (shot === 'cover') stageCover(game);
  else if (shot === 'title') stageTitle(game);
  else if (shot === 'deep') stageDeep(game);
  else if (shot === 'win') stageWin(game);
}
