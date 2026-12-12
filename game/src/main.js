// main.js — EMBERWICK's conductor: loads depths, runs the loop, wires input to the
// lantern-bearer, resolves pickups, gates, braziers and the dawn door, tracks the
// explored map, and remembers best times between visits.

import { LEVELS, CELL, starRating } from './levels.js';
import { generateMaze, placeFeatures, findPath, cellIndex } from './maze.js';
import { Player } from './player.js';
import { Renderer, VIEW } from './render.js';
import { Input } from './input.js';
import { LanternAudio } from './audio.js';
import { drawHud, drawMinimap, drawToasts, drawHint, HUD_BUTTONS } from './hud.js';
import { drawTitle, drawPause, drawWin, drawComplete } from './screens.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'emberwick-save-v1';

class Game {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.renderer = new Renderer(this.canvas);
    this.input = new Input(this.canvas, VIEW);
    this.audio = new LanternAudio();
    this.state = 'title';
    this.time = 0;
    this.runTime = 0;
    this.levelIndex = 0;
    this.level = LEVELS[0];
    this.camera = { x: 0, y: 0 };
    this.shake = 0;
    this.toasts = [];
    this.waymarks = [];
    this.muted = false;
    this.best = LEVELS.map(() => null);
    this.unlocked = 1;
    this.winAt = 0;
    this.winStars = 0;
    this.newBest = false;
    this.shardCombo = 0;
    this.shardComboAt = -10;
    this.gateToastAt = -10;
    this.brazierPromptAt = -10;
    this.loadSave();
    this.fitCanvas();
    window.addEventListener('resize', () => this.fitCanvas());
    // A living backdrop behind the title: Depth II, half-charted, camera drifting.
    this.loadLevel(1, { backdrop: true });
    this.state = 'title';
    stageShot(this);
    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  fitCanvas() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    this.canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    this.canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }

  loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const save = JSON.parse(raw);
      if (Array.isArray(save.best)) this.best = LEVELS.map((_, i) => save.best[i] || null);
      if (Number.isInteger(save.unlocked)) this.unlocked = Math.max(1, Math.min(LEVELS.length, save.unlocked));
      this.muted = Boolean(save.muted);
      this.audio.setMuted(this.muted);
    } catch {
      // Private mode or a hosted sandbox: play without memory.
    }
  }

  storeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ best: this.best, unlocked: this.unlocked, muted: this.muted }));
    } catch {
      // Saving is a courtesy, never a requirement.
    }
  }

  loadLevel(index, options = {}) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.maze = generateMaze(this.level.cols, this.level.rows, this.level.seed, this.level.braid);
    this.features = placeFeatures(this.maze, this.level);
    for (const gate of this.features.gates) gate.openT = 0;
    this.player = new Player(this.features.start);
    this.player.oil = this.level.startOil;
    this.explored = new Uint8Array(this.maze.cols * this.maze.rows);
    this.seenExit = false;
    this.waymarks = [];
    this.runTime = 0;
    this.shardCombo = 0;
    this.toasts = [];
    this.markExplored(this.player.cell, 3);
    this.snapCamera();
    if (options.backdrop) {
      // Pre-chart the first stretch of the solution so the title has a lit maze
      // behind it, and stand the bearer mid-route.
      const path = this.features.solution;
      const upto = Math.floor(path.length * 0.55);
      for (let i = 0; i <= upto; i++) this.markExplored(path[i], 2.6);
      const stand = path[Math.floor(path.length * 0.34)];
      this.player.x = (stand.x + 0.5) * CELL;
      this.player.y = (stand.y + 0.5) * CELL;
      this.player.cellX = stand.x;
      this.player.cellY = stand.y;
      this.player.moves = 87;
      this.player.shards = 3;
      this.player.oil = 71;
      this.runTime = 64.2;
      this.seenExit = true;
      this.backdropPath = path;
      this.snapCamera();
    } else {
      this.toast(this.level.name, '#ffd76a', 2.6);
      this.toast(this.level.blurb, '#e8dcc0', 3.4);
    }
  }

  startLevel(index) {
    this.audio.wake();
    this.loadLevel(index);
    this.state = 'play';
  }

  toast(text, color = '#f3e5c8', ttl = 2.8) {
    this.toasts.push({ text, color, t: 0, ttl });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  markExplored(cell, radius) {
    const r = Math.ceil(radius);
    for (let y = cell.y - r; y <= cell.y + r; y++) {
      for (let x = cell.x - r; x <= cell.x + r; x++) {
        if (x < 0 || y < 0 || x >= this.maze.cols || y >= this.maze.rows) continue;
        if (Math.hypot(x - cell.x, y - cell.y) <= radius) {
          this.explored[cellIndex(this.maze, x, y)] = 1;
        }
      }
    }
    const e = this.features.exit;
    if (this.explored[cellIndex(this.maze, e.x, e.y)]) this.seenExit = true;
  }

  shutGateEdges() {
    return new Set(this.features.gates.filter((g) => !g.open).map((g) => g.edge));
  }

  snapCamera() {
    const target = this.cameraTarget();
    this.camera.x = target.x;
    this.camera.y = target.y;
  }

  cameraTarget() {
    const mazeW = this.maze.cols * CELL;
    const mazeH = this.maze.rows * CELL;
    const lookX = Math.cos(this.player.facing) * 42;
    const lookY = Math.sin(this.player.facing) * 42;
    let tx = this.player.x + lookX - VIEW.width / 2;
    let ty = this.player.y + lookY - VIEW.height / 2;
    const margin = 130;
    tx = mazeW + margin * 2 <= VIEW.width
      ? (mazeW - VIEW.width) / 2
      : Math.max(-margin, Math.min(mazeW + margin - VIEW.width, tx));
    ty = mazeH + margin * 2 <= VIEW.height
      ? (mazeH - VIEW.height) / 2
      : Math.max(-margin, Math.min(mazeH + margin - VIEW.height, ty));
    return { x: tx, y: ty };
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.time += dt;
    this.update(dt);
    this.draw(dt);
    requestAnimationFrame((t) => this.frame(t));
  }

  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 2.6);
    for (const toast of this.toasts) toast.t += dt;
    this.toasts = this.toasts.filter((t) => t.t < t.ttl);
    for (const gate of this.features.gates) {
      if (gate.open && gate.openT < 1) gate.openT = Math.min(1, gate.openT + dt * 1.3);
    }
    this.renderer.updateParticles(dt);
    this.handleActions();
    this.handleClicks();

    if (this.state === 'title' && this.backdropPath) {
      // Slow drift along the solution route behind the title.
      const path = this.backdropPath;
      const span = path.length - 1;
      const phase = (Math.sin(this.time * 0.045) * 0.5 + 0.5) * span;
      const i = Math.min(span - 1, Math.floor(phase));
      const frac = phase - i;
      const a = path[i];
      const b = path[i + 1] || a;
      const wx = ((a.x + (b.x - a.x) * frac) + 0.5) * CELL;
      const wy = ((a.y + (b.y - a.y) * frac) + 0.5) * CELL;
      this.camera.x += (wx - VIEW.width / 2 - this.camera.x) * Math.min(1, dt * 1.6);
      this.camera.y += (wy - VIEW.height / 2 - this.camera.y) * Math.min(1, dt * 1.6);
      const cell = { x: Math.floor(wx / CELL), y: Math.floor(wy / CELL) };
      this.markExplored(cell, 2.6);
      return;
    }
    if (this.state !== 'play') return;

    this.runTime += dt;
    const walk = this.input.walkVector();
    this.player.update(dt, walk, {
      maze: this.maze,
      shutGates: this.shutGateEdges(),
      onStep: (sprinting) => this.audio.step(sprinting),
      onBump: () => {
        this.audio.bump();
        this.shake = Math.max(this.shake, 0.32);
      },
      onCell: (cell) => this.markExplored(cell, 3),
      onLowOil: () => {
        this.audio.lowOil();
        this.toast('The lantern gutters — find oil, or hurry', '#ff9a7a', 3);
      },
    });
    this.markExplored(this.player.cell, 3);

    const target = this.cameraTarget();
    const ease = Math.min(1, dt * 5.2);
    this.camera.x += (target.x - this.camera.x) * ease;
    this.camera.y += (target.y - this.camera.y) * ease;

    this.resolvePickups();
    this.resolveGates();
    this.resolveBraziers();
    this.resolveExit();
  }

  distanceToCell(cell) {
    return Math.hypot(this.player.x - (cell.x + 0.5) * CELL, this.player.y - (cell.y + 0.5) * CELL);
  }

  resolvePickups() {
    for (const shard of this.features.shards) {
      if (shard.taken || this.distanceToCell(shard) > 32) continue;
      shard.taken = true;
      this.player.shards++;
      this.shardCombo = this.time - this.shardComboAt < 4 ? this.shardCombo + 1 : 0;
      this.shardComboAt = this.time;
      this.audio.shard(this.shardCombo);
      this.renderer.burst((shard.x + 0.5) * CELL, (shard.y + 0.5) * CELL, '#ff9a3c', 18, 150);
      if (this.player.shards === this.features.shards.length) {
        this.toast('Every ember shard gathered', '#ffb35c', 3);
      }
    }
    for (const oil of this.features.oils) {
      if (oil.taken || this.distanceToCell(oil) > 32) continue;
      oil.taken = true;
      this.player.oil = Math.min(100, this.player.oil + 36);
      this.audio.oil();
      this.renderer.burst((oil.x + 0.5) * CELL, (oil.y + 0.5) * CELL, '#5eead4', 16, 120);
      this.toast('Lantern oil +36 — the light steadies', '#8ef0dd', 2.6);
    }
    for (const key of this.features.keys) {
      if (key.taken || this.distanceToCell(key) > 34) continue;
      key.taken = true;
      this.player.keys++;
      this.audio.key();
      this.renderer.burst((key.x + 0.5) * CELL, (key.y + 0.5) * CELL, '#ffd76a', 22, 160);
      this.toast('Bronze key taken — a gate somewhere will open', '#ffd76a', 3.2);
    }
  }

  resolveGates() {
    for (const gate of this.features.gates) {
      if (gate.open) continue;
      const mx = ((gate.ax + gate.bx) / 2 + 0.5) * CELL;
      const my = ((gate.ay + gate.by) / 2 + 0.5) * CELL;
      if (Math.hypot(this.player.x - mx, this.player.y - my) > 52) continue;
      if (this.player.keys > 0) {
        this.player.keys--;
        gate.open = true;
        this.audio.gateOpen();
        this.shake = Math.max(this.shake, 0.4);
        this.renderer.burst(mx, my, '#c98d4b', 26, 170);
        this.toast('The bronze gate grinds open', '#ffd76a', 3);
      } else if (this.time - this.gateToastAt > 3.4) {
        this.gateToastAt = this.time;
        this.audio.gateLocked();
        this.toast('Locked. A bronze key hides in a side branch of this depth', '#e8c9a0', 3.2);
      }
    }
  }

  nearestUnlitBrazier() {
    let best = null;
    let bestDist = 58;
    for (const brazier of this.features.braziers) {
      if (brazier.lit) continue;
      const d = this.distanceToCell(brazier);
      if (d < bestDist) {
        best = brazier;
        bestDist = d;
      }
    }
    return best;
  }

  resolveBraziers() {
    const near = this.nearestUnlitBrazier();
    if (near && this.time - this.brazierPromptAt > 5) {
      this.brazierPromptAt = this.time;
      this.toast('Press E to light the brazier', '#ffc98a', 2.4);
    }
  }

  lightBrazier(brazier) {
    brazier.lit = true;
    this.player.oil = Math.min(100, this.player.oil + 12);
    this.audio.brazier();
    this.markExplored(brazier, 3.4);
    this.renderer.burst((brazier.x + 0.5) * CELL, (brazier.y + 0.5) * CELL - 14, '#ffb35c', 30, 190);
    this.toast('Brazier lit — a landmark against the dark (+12 oil)', '#ffc98a', 3);
  }

  resolveExit() {
    if (this.distanceToCell(this.features.exit) > 36) return;
    this.state = 'win';
    this.winAt = this.time;
    this.winStars = starRating(this.level, this.runTime, this.player.moves, this.player.shards, this.features.shards.length);
    const prev = this.best[this.levelIndex];
    this.newBest = !prev || this.runTime < prev.time;
    if (!prev || this.runTime < prev.time || this.winStars > prev.stars) {
      this.best[this.levelIndex] = {
        time: prev ? Math.min(prev.time, this.runTime) : this.runTime,
        moves: prev && prev.time <= this.runTime ? prev.moves : this.player.moves,
        stars: Math.max(prev ? prev.stars : 0, this.winStars),
      };
    }
    this.unlocked = Math.max(this.unlocked, Math.min(LEVELS.length, this.levelIndex + 2));
    this.storeSave();
    this.audio.win();
    const e = this.features.exit;
    for (let i = 0; i < 4; i++) {
      setTimeout(() => this.renderer.burst((e.x + 0.5) * CELL, (e.y + 0.5) * CELL - 10, i % 2 ? '#ffd76a' : '#ff9a3c', 34, 240), i * 160);
    }
  }

  dropWaymark() {
    const cell = this.player.cell;
    if (this.waymarks.some((m) => m.x === cell.x && m.y === cell.y)) {
      this.toast('A waymark already burns here', '#e8c9a0', 2);
      return;
    }
    if (this.player.waymarks <= 0) {
      this.toast('No waymarks left — trust the map', '#e8c9a0', 2.4);
      return;
    }
    this.player.waymarks--;
    this.waymarks.push({ x: cell.x, y: cell.y });
    this.audio.waymark();
    this.renderer.burst((cell.x + 0.5) * CELL, (cell.y + 0.5) * CELL, '#ffb75c', 12, 90);
  }

  handleActions() {
    for (const action of this.input.takeActions()) {
      if (action === 'mute') {
        this.muted = !this.muted;
        this.audio.wake();
        this.audio.setMuted(this.muted);
        this.storeSave();
        continue;
      }
      if (this.state === 'title') {
        if (action === 'confirm') this.startLevel(Math.min(this.unlocked - 1, LEVELS.length - 1));
        const m = /^level([1-5])$/.exec(action);
        if (m && this.unlocked >= Number(m[1])) this.startLevel(Number(m[1]) - 1);
      } else if (this.state === 'play') {
        if (action === 'pause') this.state = 'pause';
        if (action === 'waymark') this.dropWaymark();
        if (action === 'interact') {
          const brazier = this.nearestUnlitBrazier();
          if (brazier) this.lightBrazier(brazier);
        }
        if (action === 'restart') this.startLevel(this.levelIndex);
      } else if (this.state === 'pause') {
        if (action === 'pause' || action === 'confirm') this.state = 'play';
        if (action === 'restart') this.startLevel(this.levelIndex);
      } else if (this.state === 'win') {
        if (action === 'confirm') {
          if (this.levelIndex >= LEVELS.length - 1) this.state = 'complete';
          else this.startLevel(this.levelIndex + 1);
        }
        if (action === 'restart') this.startLevel(this.levelIndex);
      }
    }
  }

  handleClicks() {
    for (const click of this.input.takeClicks()) {
      this.audio.wake();
      if (this.state === 'play') {
        const hudBtn = HUD_BUTTONS.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
        if (hudBtn) {
          this.audio.uiClick();
          if (hudBtn.id === 'pause') this.state = 'pause';
          if (hudBtn.id === 'mute') {
            this.muted = !this.muted;
            this.audio.setMuted(this.muted);
            this.storeSave();
          }
          continue;
        }
        this.clickToWalk(click);
        continue;
      }
      const btn = (this.buttons || []).find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
      if (!btn) continue;
      this.audio.uiClick();
      if (btn.id === 'descend') this.startLevel(Math.min(this.unlocked - 1, LEVELS.length - 1));
      else if (/^level\d$/.test(btn.id)) this.startLevel(Number(btn.id.slice(5)));
      else if (btn.id === 'resume') this.state = 'play';
      else if (btn.id === 'restart') this.startLevel(this.levelIndex);
      else if (btn.id === 'next') this.startLevel(this.levelIndex + 1);
      else if (btn.id === 'complete') this.state = 'complete';
      else if (btn.id === 'mute') {
        this.muted = !this.muted;
        this.audio.setMuted(this.muted);
        this.storeSave();
      } else if (btn.id === 'title') {
        this.loadLevel(1, { backdrop: true });
        this.state = 'title';
      }
    }
  }

  clickToWalk(click) {
    const wx = click.x + this.camera.x;
    const wy = click.y + this.camera.y;
    const cell = { x: Math.floor(wx / CELL), y: Math.floor(wy / CELL) };
    if (cell.x < 0 || cell.y < 0 || cell.x >= this.maze.cols || cell.y >= this.maze.rows) return;
    // Clicking a brazier lights it; clicking the dark is refused honestly.
    const brazier = this.features.braziers.find((b) => !b.lit && b.x === cell.x && b.y === cell.y);
    if (brazier && this.distanceToCell(brazier) < 120) {
      this.lightBrazier(brazier);
      return;
    }
    if (!this.explored[cellIndex(this.maze, cell.x, cell.y)]) {
      this.toast('You cannot chart a path through the dark', '#e8c9a0', 2.4);
      return;
    }
    const path = findPath(this.maze, this.player.cell, cell, this.shutGateEdges());
    if (!path || path.length < 2) {
      if (path === null) this.toast('No open way there — a bronze gate bars it', '#e8c9a0', 2.6);
      return;
    }
    this.player.setPath(path);
    this.renderer.burst((cell.x + 0.5) * CELL, (cell.y + 0.5) * CELL, '#ffd76a', 10, 80);
  }

  draw(dt) {
    const { ctx } = this;
    this.renderer.drawWorld(this, dt);
    this.buttons = [];
    if (this.state === 'play' || this.state === 'pause') {
      drawHud(ctx, this, this.input.mouse);
      drawMinimap(ctx, this);
      drawToasts(ctx, this);
      drawHint(ctx, this);
      if (this.state === 'pause') this.buttons = drawPause(ctx, this, this.input.mouse);
    } else if (this.state === 'title') {
      this.buttons = drawTitle(ctx, this, this.input.mouse);
    } else if (this.state === 'win') {
      drawHud(ctx, this, this.input.mouse);
      drawMinimap(ctx, this);
      this.buttons = drawWin(ctx, this, this.input.mouse);
    } else if (this.state === 'complete') {
      this.buttons = drawComplete(ctx, this, this.input.mouse);
    }
  }
}

const game = new Game();
window.__emberwick = game;
