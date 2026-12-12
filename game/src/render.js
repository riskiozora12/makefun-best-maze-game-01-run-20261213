// render.js — drawing EMBERWICK: a slate-stone labyrinth lit by one lantern.
// Explored corridors stay dim in memory, unexplored ones are near-black, and the
// lantern, lit braziers and the golden dawn door punch soft holes in the dark.
// Everything is procedural canvas work; there are no image assets.

import { CELL } from './levels.js';
import { WALL } from './maze.js';
import { WALL_THICK } from './player.js';

export const VIEW = { width: 1280, height: 720 };

const PALETTE = {
  floorA: '#2e3a52',
  floorB: '#28334a',
  floorC: '#333f5c',
  grout: 'rgba(8, 11, 18, 0.55)',
  wallTop: '#57688c',
  wallFace: '#36425e',
  wallEdge: 'rgba(255, 214, 150, 0.34)',
  wallShade: 'rgba(4, 6, 12, 0.5)',
  gold: '#ffd76a',
  ember: '#ff9a3c',
  bronze: '#b07a3f',
  bronzeDark: '#7c5226',
  cloak: '#c05532',
  cloakDark: '#8c3a22',
  teal: '#35a39a',
};

/** Stable per-cell hash so stone speckles never flicker between frames. */
function cellHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    // Darkness is painted at half resolution and scaled up, so fog edges stay soft.
    this.dark = document.createElement('canvas');
    this.dark.width = VIEW.width / 2;
    this.dark.height = VIEW.height / 2;
    this.darkCtx = this.dark.getContext('2d');
    this.particles = [];
    this.motes = [];
    for (let i = 0; i < 70; i++) {
      this.motes.push({
        x: Math.random() * VIEW.width,
        y: Math.random() * VIEW.height,
        r: 0.8 + Math.random() * 1.9,
        drift: 4 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  burst(x, y, color, count = 16, speed = 130) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 36,
        life: 0,
        ttl: 0.55 + Math.random() * 0.7,
        r: 1.6 + Math.random() * 2.6,
        color,
      });
    }
  }

  updateParticles(dt) {
    for (const p of this.particles) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 2.4 * dt;
      p.vy = p.vy * (1 - 2.4 * dt) - 26 * dt; // embers rise
    }
    this.particles = this.particles.filter((p) => p.life < p.ttl);
  }

  /** Draw the whole play scene: floor, features, walls, bearer, darkness, glow. */
  drawWorld(game, dt) {
    const { ctx } = this;
    const cam = game.camera;
    const shakeX = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
    const shakeY = game.shake > 0 ? (Math.random() - 0.5) * game.shake * 14 : 0;
    const ox = -cam.x + shakeX;
    const oy = -cam.y + shakeY;

    ctx.fillStyle = '#0a0e17';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.save();
    ctx.translate(ox, oy);
    this.drawFloor(game, cam);
    for (const mark of game.waymarks) this.drawWaymark(mark, game.time);
    for (const shard of game.features.shards) if (!shard.taken) this.drawShard(shard, game.time);
    for (const oil of game.features.oils) if (!oil.taken) this.drawOilFlask(oil, game.time);
    for (const key of game.features.keys) if (!key.taken) this.drawKey(key, game.time);
    for (const brazier of game.features.braziers) this.drawBrazier(brazier, game.time);
    this.drawWalls(game, cam);
    for (const gate of game.features.gates) this.drawGate(gate, game.time);
    this.drawExitDoor(game);
    this.drawPlayer(game);
    this.drawParticles();
    ctx.restore();

    this.drawDarkness(game, ox, oy);
    this.drawLightTint(game, ox, oy);
    this.drawMotes(game.time, dt);
    this.drawVignette();
  }

  visibleCells(game, cam) {
    const maze = game.maze;
    return {
      x0: Math.max(0, Math.floor(cam.x / CELL) - 1),
      y0: Math.max(0, Math.floor(cam.y / CELL) - 1),
      x1: Math.min(maze.cols - 1, Math.floor((cam.x + VIEW.width) / CELL) + 1),
      y1: Math.min(maze.rows - 1, Math.floor((cam.y + VIEW.height) / CELL) + 1),
    };
  }

  drawFloor(game, cam) {
    const { ctx } = this;
    const vis = this.visibleCells(game, cam);
    for (let y = vis.y0; y <= vis.y1; y++) {
      for (let x = vis.x0; x <= vis.x1; x++) {
        const px = x * CELL;
        const py = y * CELL;
        const h = cellHash(x, y, game.levelIndex);
        ctx.fillStyle = h < 0.42 ? PALETTE.floorA : h < 0.78 ? PALETTE.floorB : PALETTE.floorC;
        ctx.fillRect(px, py, CELL, CELL);
        // Flagstone seams: each cell is two slabs, split by hash.
        ctx.strokeStyle = PALETTE.grout;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 1, py + 1, CELL - 2, CELL - 2);
        ctx.beginPath();
        if (h < 0.5) {
          ctx.moveTo(px + CELL / 2, py + 3);
          ctx.lineTo(px + CELL / 2 + (h - 0.25) * 18, py + CELL - 3);
        } else {
          ctx.moveTo(px + 3, py + CELL / 2);
          ctx.lineTo(px + CELL - 3, py + CELL / 2 + (h - 0.75) * 18);
        }
        ctx.stroke();
        // Speckles and the odd crack or moss stain.
        ctx.fillStyle = 'rgba(190, 205, 230, 0.07)';
        for (let s = 0; s < 4; s++) {
          const sx = px + 6 + cellHash(x, y, 10 + s) * (CELL - 12);
          const sy = py + 6 + cellHash(x, y, 20 + s) * (CELL - 12);
          ctx.fillRect(sx, sy, 2.4, 2.4);
        }
        if (cellHash(x, y, 31) > 0.86) {
          ctx.strokeStyle = 'rgba(6, 9, 15, 0.5)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          let cx = px + 10 + cellHash(x, y, 32) * 20;
          let cy = py + 8;
          ctx.moveTo(cx, cy);
          for (let s = 0; s < 4; s++) {
            cx += (cellHash(x, y, 33 + s) - 0.4) * 22;
            cy += 11 + cellHash(x, y, 40 + s) * 8;
            ctx.lineTo(cx, cy);
          }
          ctx.stroke();
        }
        if (cellHash(x, y, 51) > 0.9) {
          ctx.fillStyle = 'rgba(46, 110, 96, 0.13)';
          ctx.beginPath();
          ctx.ellipse(px + CELL * cellHash(x, y, 52), py + CELL * cellHash(x, y, 53), 17, 11, h * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The start cell keeps a worn welcome mat of pale stone.
    const s = game.features.start;
    ctx.fillStyle = 'rgba(232, 210, 170, 0.10)';
    ctx.fillRect(s.x * CELL + 7, s.y * CELL + 7, CELL - 14, CELL - 14);
    ctx.strokeStyle = 'rgba(232, 210, 170, 0.22)';
    ctx.strokeRect(s.x * CELL + 7.5, s.y * CELL + 7.5, CELL - 15, CELL - 15);
  }

  drawWalls(game, cam) {
    const { ctx } = this;
    const maze = game.maze;
    const vis = this.visibleCells(game, cam);
    const segments = []; // {x, y, w, h} wall boxes, deduplicated by construction
    for (let y = vis.y0; y <= vis.y1; y++) {
      for (let x = vis.x0; x <= vis.x1; x++) {
        const mask = maze.cells[y * maze.cols + x];
        if (mask & WALL.N) segments.push({ x: x * CELL - WALL_THICK / 2, y: y * CELL - WALL_THICK / 2, w: CELL + WALL_THICK, h: WALL_THICK });
        if (mask & WALL.W) segments.push({ x: x * CELL - WALL_THICK / 2, y: y * CELL - WALL_THICK / 2, w: WALL_THICK, h: CELL + WALL_THICK });
        if (x === maze.cols - 1 && (mask & WALL.E)) segments.push({ x: (x + 1) * CELL - WALL_THICK / 2, y: y * CELL - WALL_THICK / 2, w: WALL_THICK, h: CELL + WALL_THICK });
        if (y === maze.rows - 1 && (mask & WALL.S)) segments.push({ x: x * CELL - WALL_THICK / 2, y: (y + 1) * CELL - WALL_THICK / 2, w: CELL + WALL_THICK, h: WALL_THICK });
      }
    }
    // Cast shadow first, so walls stand up from the floor.
    ctx.fillStyle = PALETTE.wallShade;
    for (const s of segments) ctx.fillRect(s.x + 5, s.y + 9, s.w, s.h);
    // Stone body with a lit top bevel and a dark foot.
    for (const s of segments) {
      const horizontal = s.w > s.h;
      const grad = horizontal
        ? ctx.createLinearGradient(0, s.y, 0, s.y + s.h)
        : ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
      grad.addColorStop(0, PALETTE.wallTop);
      grad.addColorStop(0.45, '#3d4a66');
      grad.addColorStop(1, PALETTE.wallFace);
      ctx.fillStyle = grad;
      ctx.fillRect(s.x, s.y, s.w, s.h);
      ctx.fillStyle = PALETTE.wallEdge;
      if (horizontal) ctx.fillRect(s.x, s.y, s.w, 2.4);
      else ctx.fillRect(s.x, s.y, 2.4, s.h);
      ctx.fillStyle = 'rgba(5, 8, 14, 0.55)';
      if (horizontal) ctx.fillRect(s.x, s.y + s.h - 3, s.w, 3);
      else ctx.fillRect(s.x + s.w - 3, s.y, 3, s.h);
      // Block joints along the run.
      ctx.fillStyle = 'rgba(10, 14, 24, 0.4)';
      const joints = Math.floor((horizontal ? s.w : s.h) / 32);
      for (let j = 1; j <= joints; j++) {
        if (horizontal) ctx.fillRect(s.x + j * 32, s.y + 2, 1.8, s.h - 4);
        else ctx.fillRect(s.x + 2, s.y + j * 32, s.w - 4, 1.8);
      }
    }
    // Corner pillars where wall runs meet.
    for (let gy = vis.y0; gy <= vis.y1 + 1; gy++) {
      for (let gx = vis.x0; gx <= vis.x1 + 1; gx++) {
        if (!this.pillarAt(game, gx, gy)) continue;
        const px = gx * CELL;
        const py = gy * CELL;
        const r = WALL_THICK * 0.72;
        ctx.fillStyle = PALETTE.wallShade;
        ctx.fillRect(px - r + 4, py - r + 7, r * 2, r * 2);
        ctx.fillStyle = '#54658a';
        ctx.fillRect(px - r, py - r, r * 2, r * 2);
        ctx.fillStyle = 'rgba(255, 222, 168, 0.35)';
        ctx.fillRect(px - r, py - r, r * 2, 2.6);
        ctx.fillRect(px - r, py - r, 2.6, r * 2);
        ctx.fillStyle = 'rgba(8, 11, 18, 0.5)';
        ctx.fillRect(px - r, py + r - 3, r * 2, 3);
      }
    }
  }

  pillarAt(game, gx, gy) {
    const maze = game.maze;
    const cellMask = (x, y) => (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows ? 15 : maze.cells[y * maze.cols + x]);
    // A pillar stands where a horizontal and a vertical run cross or turn.
    const horiz = (cellMask(gx - 1, gy) & WALL.N) || (cellMask(gx, gy) & WALL.N) ||
      (cellMask(gx - 1, gy - 1) & WALL.S) || (cellMask(gx, gy - 1) & WALL.S);
    const vert = (cellMask(gx, gy - 1) & WALL.W) || (cellMask(gx, gy) & WALL.W) ||
      (cellMask(gx - 1, gy - 1) & WALL.E) || (cellMask(gx - 1, gy) & WALL.E);
    return Boolean(horiz && vert);
  }

  drawExitDoor(game) {
    const { ctx } = this;
    const e = game.features.exit;
    const cx = (e.x + 0.5) * CELL;
    const cy = (e.y + 0.5) * CELL;
    const pulse = 0.5 + 0.5 * Math.sin(game.time * 2.1);
    // Light spilling across the floor.
    const spill = ctx.createRadialGradient(cx, cy, 4, cx, cy, CELL * 1.5);
    spill.addColorStop(0, `rgba(255, 205, 92, ${0.5 + pulse * 0.14})`);
    spill.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = spill;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 1.5, 0, Math.PI * 2);
    ctx.fill();
    // Stone arch: two pillars and a lintel, the doorway full of dawn.
    ctx.fillStyle = '#5a6a8c';
    ctx.fillRect(cx - 27, cy - 26, 11, 52);
    ctx.fillRect(cx + 16, cy - 26, 11, 52);
    ctx.fillStyle = '#6b7ea6';
    ctx.fillRect(cx - 31, cy - 34, 62, 13);
    ctx.fillStyle = 'rgba(255, 226, 168, 0.5)';
    ctx.fillRect(cx - 31, cy - 34, 62, 2.6);
    const door = ctx.createLinearGradient(0, cy - 24, 0, cy + 26);
    door.addColorStop(0, '#fff3c4');
    door.addColorStop(0.55, PALETTE.gold);
    door.addColorStop(1, '#ff9a3c');
    ctx.fillStyle = door;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy + 26);
    ctx.lineTo(cx - 16, cy - 8);
    ctx.quadraticCurveTo(cx, cy - 30, cx + 16, cy - 8);
    ctx.lineTo(cx + 16, cy + 26);
    ctx.closePath();
    ctx.fill();
    // Sun disc carved over the door, and the word every runner looks for.
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(cx, cy - 27.5, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '700 13px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(46, 30, 8, 0.85)';
    ctx.fillText('E X I T', cx, cy + 40);
    // Rising sparks from the threshold.
    if (Math.random() < 0.5) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 30,
        y: cy + 22,
        vx: (Math.random() - 0.5) * 16,
        vy: -34 - Math.random() * 40,
        life: 0, ttl: 1.1 + Math.random() * 0.8,
        r: 1.4 + Math.random() * 1.8,
        color: '#ffd76a',
      });
    }
  }

  drawGate(gate, time) {
    const { ctx } = this;
    const openT = gate.openT || 0;
    if (openT >= 1) return;
    const ax = (gate.ax + 0.5) * CELL;
    const ay = (gate.ay + 0.5) * CELL;
    const bx = (gate.bx + 0.5) * CELL;
    const by = (gate.by + 0.5) * CELL;
    const mx = (ax + bx) / 2;
    const my = (ay + by) / 2;
    const vertical = gate.ax !== gate.bx; // gate spans a vertical edge
    const half = CELL / 2 - 2;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    // Frame posts.
    ctx.fillStyle = '#54432c';
    ctx.fillRect(-7, -half - 4, 14, 10);
    ctx.fillRect(-7, half - 6, 14, 10);
    // Bronze bars, sinking into the floor as the gate opens.
    const sink = openT * (CELL - 8);
    ctx.fillStyle = PALETTE.bronze;
    for (let i = -2; i <= 2; i++) {
      const bxOff = i * 6.4;
      ctx.fillRect(bxOff - 2.1, -half + sink * 0.12, 4.2, CELL - 4 - sink);
      ctx.fillStyle = 'rgba(255, 226, 168, 0.35)';
      ctx.fillRect(bxOff - 2.1, -half + sink * 0.12, 1.4, CELL - 4 - sink);
      ctx.fillStyle = PALETTE.bronze;
    }
    // Crossbars and the lock plate.
    ctx.fillStyle = PALETTE.bronzeDark;
    ctx.fillRect(-15, -half + 9 + sink * 0.4, 30, 6);
    ctx.fillRect(-15, half - 15 - sink * 0.4, 30, 6);
    const glow = 0.5 + 0.5 * Math.sin(time * 2.6);
    ctx.fillStyle = '#6e4d22';
    ctx.beginPath();
    ctx.arc(0, sink * 0.3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 205, 92, ${0.45 + glow * 0.4})`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#2c1e0c';
    ctx.beginPath();
    ctx.arc(0, sink * 0.3 - 2, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-1.6, sink * 0.3 - 1, 3.2, 6.4);
    ctx.restore();
  }

  drawBrazier(brazier, time) {
    const { ctx } = this;
    const cx = (brazier.x + 0.5) * CELL;
    const cy = (brazier.y + 0.5) * CELL;
    ctx.fillStyle = 'rgba(4, 6, 12, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 15, 17, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Pedestal and bowl.
    ctx.fillStyle = '#3d4a66';
    ctx.fillRect(cx - 5, cy + 2, 10, 14);
    ctx.fillRect(cx - 10, cy + 14, 20, 5);
    ctx.fillStyle = '#54658a';
    ctx.beginPath();
    ctx.moveTo(cx - 17, cy - 4);
    ctx.quadraticCurveTo(cx, cy + 9, cx + 17, cy - 4);
    ctx.lineTo(cx + 13, cy - 9);
    ctx.lineTo(cx - 13, cy - 9);
    ctx.closePath();
    ctx.fill();
    if (!brazier.lit) {
      ctx.fillStyle = '#22262e';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 8, 12, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 120, 50, 0.5)';
      const emberPulse = 0.35 + 0.3 * Math.sin(time * 1.8 + brazier.x);
      ctx.globalAlpha = emberPulse;
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 8, 2, 0, Math.PI * 2);
      ctx.arc(cx + 5, cy - 7, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      return;
    }
    // Lit: layered flames leaning with a slow draught.
    const lean = Math.sin(time * 3.1 + brazier.x * 2.3) * 3.4;
    const flame = (w, h, color, sway) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - w, cy - 8);
      ctx.quadraticCurveTo(cx - w * 0.7, cy - 8 - h * 0.55, cx + lean + sway, cy - 8 - h);
      ctx.quadraticCurveTo(cx + w * 0.7, cy - 8 - h * 0.55, cx + w, cy - 8);
      ctx.quadraticCurveTo(cx, cy - 3, cx - w, cy - 8);
      ctx.fill();
    };
    flame(12, 34 + Math.sin(time * 9.2) * 3, 'rgba(255, 110, 32, 0.88)', 0);
    flame(8, 25 + Math.sin(time * 11.7 + 2) * 2.6, 'rgba(255, 170, 52, 0.95)', lean * 0.4);
    flame(4.4, 15 + Math.sin(time * 14.3 + 4) * 2, '#ffe9a8', lean * 0.7);
    if (Math.random() < 0.4) {
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 12, y: cy - 26,
        vx: (Math.random() - 0.5) * 14, vy: -40 - Math.random() * 34,
        life: 0, ttl: 0.8 + Math.random() * 0.6,
        r: 1.3 + Math.random() * 1.7, color: '#ffb35c',
      });
    }
  }

  drawShard(shard, time) {
    const { ctx } = this;
    const cx = (shard.x + 0.5) * CELL;
    const cy = (shard.y + 0.5) * CELL + Math.sin(time * 2.4 + shard.x * 1.7 + shard.y) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 30);
    glow.addColorStop(0, 'rgba(255, 154, 60, 0.5)');
    glow.addColorStop(1, 'rgba(255, 154, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    // A cut ember crystal: tall diamond, bright core, one dark facet.
    ctx.fillStyle = '#ff8a2a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 15);
    ctx.lineTo(cx + 8.5, cy - 2);
    ctx.lineTo(cx, cy + 14);
    ctx.lineTo(cx - 8.5, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 15);
    ctx.lineTo(cx + 8.5, cy - 2);
    ctx.lineTo(cx, cy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fff0c0';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 3.6, cy - 1);
    ctx.lineTo(cx, cy + 6);
    ctx.lineTo(cx - 3.6, cy - 1);
    ctx.closePath();
    ctx.fill();
  }

  drawOilFlask(oil, time) {
    const { ctx } = this;
    const cx = (oil.x + 0.5) * CELL;
    const cy = (oil.y + 0.5) * CELL + Math.sin(time * 2 + oil.x * 2.1) * 2;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 26);
    glow.addColorStop(0, 'rgba(94, 234, 212, 0.34)');
    glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.fill();
    // Round glass flask of lantern oil, corked, glowing teal.
    ctx.fillStyle = 'rgba(4, 6, 12, 0.4)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 13, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d6f66';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#35b8a6';
    ctx.beginPath();
    ctx.arc(cx - 2, cy, 7.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a7f3e8';
    ctx.beginPath();
    ctx.ellipse(cx - 3.6, cy - 2.4, 3, 4.6, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a05e';
    ctx.fillRect(cx - 3, cy - 13, 6, 6);
    ctx.fillStyle = '#a37f42';
    ctx.fillRect(cx - 3, cy - 13, 6, 2.2);
  }

  drawKey(key, time) {
    const { ctx } = this;
    const cx = (key.x + 0.5) * CELL;
    const cy = (key.y + 0.5) * CELL + Math.sin(time * 2.2 + key.y * 1.3) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 32);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.6 + Math.sin(time * 1.6) * 0.08);
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.arc(-9, 0, 6.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(-4, -2.2, 21, 4.4);
    ctx.fillRect(11, 1.6, 4, 7.6);
    ctx.fillRect(4.6, 1.6, 3.6, 5.6);
    ctx.fillStyle = 'rgba(255, 246, 214, 0.9)';
    ctx.fillRect(-4, -2.2, 21, 1.6);
    ctx.restore();
  }

  drawWaymark(mark, time) {
    const { ctx } = this;
    const cx = (mark.x + 0.5) * CELL;
    const cy = (mark.y + 0.5) * CELL;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3 + mark.x);
    // A chalk-and-ember rune ringed on the flagstones.
    ctx.strokeStyle = `rgba(255, 183, 92, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, 13 + pulse * 2.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffb75c';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 8);
    ctx.lineTo(cx + 5, cy + 5);
    ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath();
    ctx.fill();
  }

  drawPlayer(game) {
    const { ctx } = this;
    const p = game.player;
    const speed = Math.hypot(p.vx, p.vy);
    const bob = Math.sin(p.walkCycle * 2) * Math.min(1, speed / 200) * 2.2;
    // Soft shadow.
    ctx.fillStyle = 'rgba(3, 5, 10, 0.5)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 15, 16, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.4);
    ctx.rotate(p.facing + Math.PI / 2); // sprite is drawn facing up
    ctx.scale(1.34, 1.34);
    const sway = Math.sin(p.walkCycle) * Math.min(1, speed / 220) * 3;
    // Cloak: a rust-red bell that sways against the stride.
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.moveTo(-13, 16 + sway * 0.4);
    ctx.quadraticCurveTo(-16, -4, -8, -13);
    ctx.quadraticCurveTo(0, -18, 8, -13);
    ctx.quadraticCurveTo(16, -4, 13, 16 - sway * 0.4);
    ctx.quadraticCurveTo(0, 20, -13, 16 + sway * 0.4);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(-11, 14 + sway * 0.4);
    ctx.quadraticCurveTo(-13.4, -4, -6.4, -12);
    ctx.quadraticCurveTo(0, -15.6, 6.4, -12);
    ctx.quadraticCurveTo(13.4, -4, 11, 14 - sway * 0.4);
    ctx.quadraticCurveTo(0, 17.4, -11, 14 + sway * 0.4);
    ctx.fill();
    // Teal scarf trailing behind.
    ctx.fillStyle = PALETTE.teal;
    ctx.beginPath();
    ctx.moveTo(-5, -8);
    ctx.quadraticCurveTo(-9 - sway, 6, -6 - sway * 1.6, 17);
    ctx.quadraticCurveTo(-1, 12, 1, -6);
    ctx.closePath();
    ctx.fill();
    // Hood and shadowed face.
    ctx.fillStyle = '#8c3a22';
    ctx.beginPath();
    ctx.arc(0, -10, 9.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2a1a12';
    ctx.beginPath();
    ctx.ellipse(0, -12.4, 5.6, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 150, 0.85)';
    ctx.beginPath();
    ctx.arc(-2, -13, 1.15, 0, Math.PI * 2);
    ctx.arc(2, -13, 1.15, 0, Math.PI * 2);
    ctx.fill();
    // Arm reaching to the lantern, held out to the right.
    ctx.strokeStyle = PALETTE.cloakDark;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(16, -8, 19, -14 + bob * 0.5);
    ctx.stroke();
    ctx.restore();

    // The lantern itself, swinging gently at the bearer's side.
    const swing = Math.sin(p.walkCycle * 1.4) * Math.min(1, speed / 220) * 3;
    const lx = p.x + Math.cos(p.facing + 0.85) * 27;
    const ly = p.y + Math.sin(p.facing + 0.85) * 27 + bob * 0.5 + swing * 0.3;
    const flameGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 44);
    flameGlow.addColorStop(0, 'rgba(255, 196, 92, 0.8)');
    flameGlow.addColorStop(1, 'rgba(255, 160, 60, 0)');
    ctx.fillStyle = flameGlow;
    ctx.beginPath();
    ctx.arc(lx, ly, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6e5226';
    ctx.fillRect(lx - 7.5, ly - 11, 15, 18);
    ctx.fillStyle = '#ffe2a0';
    ctx.fillRect(lx - 5, ly - 7.8, 10, 11.6);
    ctx.fillStyle = '#fff6da';
    ctx.beginPath();
    ctx.ellipse(lx, ly - 1.6, 3.1, 5.2 + Math.sin(game.time * 13) * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4c3818';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx - 7.5, ly - 11, 15, 18);
    ctx.beginPath();
    ctx.arc(lx, ly - 13.4, 5.4, Math.PI, 0);
    ctx.stroke();
  }

  drawParticles() {
    const { ctx } = this;
    for (const p of this.particles) {
      const fade = 1 - p.life / p.ttl;
      ctx.globalAlpha = Math.max(0, fade);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.5 + fade * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Fog of war: explored cells dim to memory, unexplored to near-black, then the
   * lantern and every other flame punch soft radial holes. Painted at half size
   * and scaled up so the dark has no hard cell edges.
   */
  drawDarkness(game, ox, oy) {
    const d = this.darkCtx;
    const S = 0.5;
    d.clearRect(0, 0, this.dark.width, this.dark.height);
    d.globalCompositeOperation = 'source-over';
    d.fillStyle = 'rgba(5, 8, 15, 0.47)';
    d.fillRect(0, 0, this.dark.width, this.dark.height);
    const vis = this.visibleCells(game, game.camera);
    d.fillStyle = 'rgba(3, 5, 10, 0.74)';
    for (let y = vis.y0; y <= vis.y1; y++) {
      for (let x = vis.x0; x <= vis.x1; x++) {
        if (game.explored[y * game.maze.cols + x]) continue;
        d.fillRect((x * CELL + ox) * S - 2, (y * CELL + oy) * S - 2, CELL * S + 4, CELL * S + 4);
      }
    }
    // Punch the lights.
    d.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, radius, strength = 1) => {
      const sx = (wx + ox) * S;
      const sy = (wy + oy) * S;
      const r = radius * S;
      if (sx < -r || sy < -r || sx > this.dark.width + r || sy > this.dark.height + r) return;
      const grad = d.createRadialGradient(sx, sy, r * 0.08, sx, sy, r);
      grad.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
      grad.addColorStop(0.55, `rgba(0, 0, 0, ${strength * 0.82})`);
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      d.fillStyle = grad;
      d.beginPath();
      d.arc(sx, sy, r, 0, Math.PI * 2);
      d.fill();
    };
    const p = game.player;
    punch(p.x, p.y, p.lightRadius(game.time));
    const e = game.features.exit;
    punch((e.x + 0.5) * CELL, (e.y + 0.5) * CELL, 215 + Math.sin(game.time * 2.1) * 14, 0.96);
    for (const b of game.features.braziers) {
      if (b.lit) punch((b.x + 0.5) * CELL, (b.y + 0.5) * CELL, 196, 0.94);
    }
    for (const s of game.features.shards) {
      if (!s.taken && game.explored[s.y * game.maze.cols + s.x]) punch((s.x + 0.5) * CELL, (s.y + 0.5) * CELL, 52, 0.5);
    }
    for (const k of game.features.keys) {
      if (!k.taken && game.explored[k.y * game.maze.cols + k.x]) punch((k.x + 0.5) * CELL, (k.y + 0.5) * CELL, 64, 0.55);
    }
    for (const mark of game.waymarks) punch((mark.x + 0.5) * CELL, (mark.y + 0.5) * CELL, 46, 0.45);

    const { ctx } = this;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.dark, 0, 0, VIEW.width, VIEW.height);
  }

  /** Warm lantern tint inside the light, so lit stone feels fire-warmed. */
  drawLightTint(game, ox, oy) {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tint = (wx, wy, radius, alpha) => {
      const sx = wx + ox;
      const sy = wy + oy;
      const grad = ctx.createRadialGradient(sx, sy, 6, sx, sy, radius);
      grad.addColorStop(0, `rgba(255, 168, 64, ${alpha})`);
      grad.addColorStop(1, 'rgba(255, 140, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, radius, 0, Math.PI * 2);
      ctx.fill();
    };
    const p = game.player;
    tint(p.x, p.y, p.lightRadius(game.time) * 0.92, 0.2);
    const e = game.features.exit;
    tint((e.x + 0.5) * CELL, (e.y + 0.5) * CELL, 200, 0.13);
    for (const b of game.features.braziers) {
      if (b.lit) tint((b.x + 0.5) * CELL, (b.y + 0.5) * CELL, 180, 0.12);
    }
    ctx.restore();
  }

  /** Ember motes drifting through the whole scene, brighter near the lantern. */
  drawMotes(time, dt) {
    const { ctx } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const mote of this.motes) {
      mote.y -= mote.drift * dt;
      mote.x += Math.sin(time * 0.7 + mote.phase) * 9 * dt;
      if (mote.y < -6) {
        mote.y = VIEW.height + 6;
        mote.x = Math.random() * VIEW.width;
      }
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + mote.phase));
      ctx.globalAlpha = 0.16 * twinkle;
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  drawVignette() {
    const { ctx } = this;
    const grad = ctx.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.42,
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.95,
    );
    grad.addColorStop(0, 'rgba(2, 3, 7, 0)');
    grad.addColorStop(1, 'rgba(2, 3, 7, 0.52)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}
