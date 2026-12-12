// player.js — the lantern-bearer: smooth movement with wall collision, click-to-move
// path following, and the lantern itself. Oil is the run's quiet clock: it drains as
// you walk (faster sprinting), the light shrinks with it, and a wrong turn is paid
// for in darkness.

import { CELL } from './levels.js';
import { WALL, edgeKey } from './maze.js';

export const WALL_THICK = 16;

const WALK_SPEED = 218;
const SPRINT_SPEED = 332;
const ACCEL = 2400;
const FRICTION = 9; // per-second velocity damping when no input

export class Player {
  constructor(startCell) {
    this.x = (startCell.x + 0.5) * CELL;
    this.y = (startCell.y + 0.5) * CELL;
    this.vx = 0;
    this.vy = 0;
    this.radius = 15;
    this.facing = -Math.PI / 2;
    this.walkCycle = 0; // drives the bob and cloak sway
    this.stepDistance = 0;
    this.cellX = startCell.x;
    this.cellY = startCell.y;
    this.moves = 0;
    this.oil = 100;
    this.keys = 0;
    this.shards = 0;
    this.waymarks = 6;
    this.path = null; // click-to-move cell path
    this.bumpCooldown = 0;
    this.lowOilWarned = false;
  }

  get cell() {
    return { x: Math.floor(this.x / CELL), y: Math.floor(this.y / CELL) };
  }

  /** Lantern light radius in world pixels: generous when full, a candle-end when dry. */
  lightRadius(time) {
    const base = 92 + 218 * Math.pow(Math.max(0, this.oil) / 100, 0.72);
    const flicker = Math.sin(time * 11.3) * 3.2 + Math.sin(time * 23.7 + 1.7) * 2.1;
    return base + flicker;
  }

  setPath(cells) {
    this.path = cells && cells.length > 1 ? cells.slice(1) : null;
  }

  clearPath() {
    this.path = null;
  }

  /**
   * Advance one frame. `input` is {x, y, sprint} from the keyboard; when it is idle
   * and a click-to-move path is set, the bearer walks the path instead. `world` gives
   * the maze, the shut-gate edge set, and event callbacks (onStep, onBump, onCell).
   */
  update(dt, input, world) {
    let ix = input.x;
    let iy = input.y;
    const manual = ix !== 0 || iy !== 0;
    if (manual) this.path = null;

    if (!manual && this.path && this.path.length > 0) {
      const target = this.path[0];
      const tx = (target.x + 0.5) * CELL;
      const ty = (target.y + 0.5) * CELL;
      const dx = tx - this.x;
      const dy = ty - this.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 9) {
        this.path.shift();
        if (this.path.length === 0) this.path = null;
      } else {
        ix = dx / dist;
        iy = dy / dist;
      }
    }

    const sprinting = input.sprint && (ix !== 0 || iy !== 0);
    const maxSpeed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy) || 1;
      this.vx += (ix / len) * ACCEL * dt;
      this.vy += (iy / len) * ACCEL * dt;
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > maxSpeed) {
        this.vx = (this.vx / speed) * maxSpeed;
        this.vy = (this.vy / speed) * maxSpeed;
      }
      const targetFacing = Math.atan2(iy, ix);
      let turn = targetFacing - this.facing;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      this.facing += turn * Math.min(1, dt * 14);
    } else {
      const damp = Math.max(0, 1 - FRICTION * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.hypot(this.vx, this.vy) < 4) {
        this.vx = 0;
        this.vy = 0;
      }
    }

    const beforeX = this.x;
    const beforeY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const impact = this.collide(world);
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    if (impact > 150 && this.bumpCooldown === 0) {
      this.bumpCooldown = 0.28;
      world.onBump?.();
    }

    const travelled = Math.hypot(this.x - beforeX, this.y - beforeY);
    this.walkCycle += travelled * 0.055;
    this.stepDistance += travelled;
    if (this.stepDistance > 48) {
      this.stepDistance = 0;
      world.onStep?.(sprinting);
    }

    // A counted run: every fresh cell entered is a move.
    const cell = this.cell;
    if (cell.x !== this.cellX || cell.y !== this.cellY) {
      this.cellX = cell.x;
      this.cellY = cell.y;
      this.moves++;
      world.onCell?.(cell);
    }

    // Oil: the price of wandering. Sprinting burns brighter and faster.
    const moving = travelled > 0.4;
    const drain = moving ? (sprinting ? 1.15 : 0.62) : 0.18;
    this.oil = Math.max(0, this.oil - drain * dt);
    if (this.oil < 22 && !this.lowOilWarned) {
      this.lowOilWarned = true;
      world.onLowOil?.();
    }
    if (this.oil > 34) this.lowOilWarned = false;
  }

  /** Push the bearer's circle out of every nearby wall and shut gate. Returns impact speed. */
  collide(world) {
    const { maze, shutGates } = world;
    let impact = 0;
    const cell = this.cell;
    for (let pass = 0; pass < 2; pass++) {
      for (let gy = cell.y - 1; gy <= cell.y + 1; gy++) {
        for (let gx = cell.x - 1; gx <= cell.x + 1; gx++) {
          if (gx < 0 || gy < 0 || gx >= maze.cols || gy >= maze.rows) continue;
          const mask = maze.cells[gy * maze.cols + gx];
          // Each wall is a thick box centred on the cell edge.
          if (mask & WALL.N) impact = Math.max(impact, this.pushOut((gx + 0.5) * CELL, gy * CELL, CELL + WALL_THICK, WALL_THICK));
          if (mask & WALL.S) impact = Math.max(impact, this.pushOut((gx + 0.5) * CELL, (gy + 1) * CELL, CELL + WALL_THICK, WALL_THICK));
          if (mask & WALL.W) impact = Math.max(impact, this.pushOut(gx * CELL, (gy + 0.5) * CELL, WALL_THICK, CELL + WALL_THICK));
          if (mask & WALL.E) impact = Math.max(impact, this.pushOut((gx + 1) * CELL, (gy + 0.5) * CELL, WALL_THICK, CELL + WALL_THICK));
          // A shut bronze gate blocks its edge like a wall.
          if (shutGates.has(edgeKey(gx, gy, 'E'))) {
            impact = Math.max(impact, this.pushOut((gx + 1) * CELL, (gy + 0.5) * CELL, WALL_THICK + 6, CELL));
          }
          if (shutGates.has(edgeKey(gx, gy, 'S'))) {
            impact = Math.max(impact, this.pushOut((gx + 0.5) * CELL, (gy + 1) * CELL, CELL, WALL_THICK + 6));
          }
        }
      }
    }
    return impact;
  }

  /** Resolve circle-vs-box overlap; returns the into-wall speed that was cancelled. */
  pushOut(cx, cy, w, h) {
    const nearestX = Math.max(cx - w / 2, Math.min(this.x, cx + w / 2));
    const nearestY = Math.max(cy - h / 2, Math.min(this.y, cy + h / 2));
    let dx = this.x - nearestX;
    let dy = this.y - nearestY;
    const distSq = dx * dx + dy * dy;
    if (distSq >= this.radius * this.radius) return 0;
    if (distSq < 0.0001) {
      // Centre inside the box: leave by the shallowest side.
      const left = this.x - (cx - w / 2);
      const right = cx + w / 2 - this.x;
      const top = this.y - (cy - h / 2);
      const bottom = cy + h / 2 - this.y;
      const shallow = Math.min(left, right, top, bottom);
      if (shallow === left) { this.x = cx - w / 2 - this.radius; dx = -1; dy = 0; }
      else if (shallow === right) { this.x = cx + w / 2 + this.radius; dx = 1; dy = 0; }
      else if (shallow === top) { this.y = cy - h / 2 - this.radius; dx = 0; dy = -1; }
      else { this.y = cy + h / 2 + this.radius; dx = 0; dy = 1; }
    } else {
      const dist = Math.sqrt(distSq);
      dx /= dist;
      dy /= dist;
      this.x = nearestX + dx * this.radius;
      this.y = nearestY + dy * this.radius;
    }
    const into = -(this.vx * dx + this.vy * dy);
    if (into > 0) {
      this.vx += dx * into;
      this.vy += dy * into;
      return into;
    }
    return 0;
  }
}
