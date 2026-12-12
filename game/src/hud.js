// hud.js — the run made visible: a top bar counting time, moves, ember shards, keys
// and waymarks beside the lantern-oil gauge, and the map panel that fills in cell by
// cell as the bearer explores. Toasts announce keys, gates and braziers.

import { VIEW } from './render.js';
import { WALL } from './maze.js';
import { CELL } from './levels.js';

export const HUD_HEIGHT = 58;
export const MAP_PANEL = { x: VIEW.width - 256, y: HUD_HEIGHT + 12, w: 244 };
export const HUD_BUTTONS = [
  { id: 'pause', x: VIEW.width - 104, y: 11, w: 40, h: 36, label: 'Pause' },
  { id: 'mute', x: VIEW.width - 56, y: 11, w: 40, h: 36, label: 'Sound' },
];

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function panel(ctx, x, y, w, h, radius = 10) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = 'rgba(7, 10, 17, 0.84)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 176, 92, 0.4)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
}

function drawFlameIcon(ctx, x, y, scale, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.quadraticCurveTo(7, -2, 5.4, 4);
  ctx.quadraticCurveTo(3.6, 9, 0, 9);
  ctx.quadraticCurveTo(-3.6, 9, -5.4, 4);
  ctx.quadraticCurveTo(-7, -2, 0, -11);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 246, 214, 0.9)';
  ctx.beginPath();
  ctx.ellipse(0, 3.4, 2.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawShardIcon(ctx, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6, -1);
  ctx.lineTo(0, 10);
  ctx.lineTo(-6, -1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(6, -1);
  ctx.lineTo(0, 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawKeyIcon(ctx, x, y, scale, dim) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(-0.6);
  ctx.strokeStyle = dim ? 'rgba(255, 215, 106, 0.35)' : '#ffd76a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(-6, 0, 4.6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = dim ? 'rgba(255, 215, 106, 0.35)' : '#ffd76a';
  ctx.fillRect(-2.4, -1.6, 15, 3.2);
  ctx.fillRect(8.6, 1.2, 3, 5.6);
  ctx.fillRect(3.6, 1.2, 2.8, 4.2);
  ctx.restore();
}

function statBlock(ctx, x, label, value, valueColor = '#f3e5c8') {
  ctx.textAlign = 'left';
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 200, 150, 0.62)';
  ctx.fillText(label, x, 21);
  ctx.font = '700 21px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = valueColor;
  ctx.fillText(value, x, 45);
  return ctx.measureText(value).width;
}

/** The top bar: depth name, the counted run, and the lantern-oil gauge. */
export function drawHud(ctx, game, mouse) {
  const grad = ctx.createLinearGradient(0, 0, 0, HUD_HEIGHT);
  grad.addColorStop(0, 'rgba(10, 14, 24, 0.94)');
  grad.addColorStop(1, 'rgba(7, 10, 17, 0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.fillStyle = 'rgba(232, 176, 92, 0.55)';
  ctx.fillRect(0, HUD_HEIGHT - 1.6, VIEW.width, 1.6);

  // Brand and depth.
  drawFlameIcon(ctx, 30, 29, 1.15, '#ff9a3c');
  ctx.textAlign = 'left';
  ctx.font = '700 19px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('EMBERWICK', 48, 27);
  ctx.font = '600 12.5px Georgia, serif';
  ctx.fillStyle = 'rgba(220, 205, 175, 0.85)';
  ctx.fillText(game.level.name, 48, 46);

  // The counted run: time and moves, always on show.
  let x = 330;
  x += statBlock(ctx, x, 'TIME', formatTime(game.runTime)) + 30;
  x += statBlock(ctx, x, 'MOVES', String(game.player.moves)) + 30;

  drawShardIcon(ctx, x + 9, 32, 1);
  x += 24;
  const shardTotal = game.features.shards.length;
  x += statBlock(ctx, x, 'EMBER SHARDS', `${game.player.shards}/${shardTotal}`, '#ffb35c') + 28;

  drawKeyIcon(ctx, x + 11, 32, 1, game.player.keys === 0);
  x += 28;
  x += statBlock(ctx, x, 'KEYS', String(game.player.keys), game.player.keys > 0 ? '#ffd76a' : 'rgba(243, 229, 200, 0.55)') + 26;

  // Waymarks left.
  ctx.fillStyle = '#ffb75c';
  ctx.beginPath();
  ctx.moveTo(x + 8, 22);
  ctx.lineTo(x + 15, 36);
  ctx.lineTo(x + 1, 36);
  ctx.closePath();
  ctx.fill();
  x += 22;
  x += statBlock(ctx, x, 'WAYMARKS', String(game.player.waymarks)) + 26;

  // Lantern oil gauge.
  const oil = game.player.oil;
  const gaugeX = VIEW.width - 372;
  drawFlameIcon(ctx, gaugeX, 30, 1.05, oil < 22 ? '#ff5a3c' : '#ff9a3c');
  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(232, 200, 150, 0.62)';
  ctx.fillText('LANTERN OIL', gaugeX + 16, 21);
  const barW = 168;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.roundRect(gaugeX + 16, 27, barW, 13, 6.5);
  ctx.fill();
  const oilGrad = ctx.createLinearGradient(gaugeX + 16, 0, gaugeX + 16 + barW, 0);
  if (oil < 22) {
    oilGrad.addColorStop(0, '#ff5a3c');
    oilGrad.addColorStop(1, '#ff8a3c');
  } else {
    oilGrad.addColorStop(0, '#ff8a2a');
    oilGrad.addColorStop(1, '#ffd76a');
  }
  ctx.fillStyle = oilGrad;
  if (oil > 0.5) {
    ctx.beginPath();
    ctx.roundRect(gaugeX + 16, 27, Math.max(12, (barW * oil) / 100), 13, 6.5);
    ctx.fill();
  }
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = oil < 22 ? '#ff8a6b' : '#f3e5c8';
  ctx.fillText(`${Math.ceil(oil)}%`, gaugeX + 16 + barW + 10, 39);

  // Pause / sound buttons.
  for (const btn of HUD_BUTTONS) {
    const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 8);
    ctx.fillStyle = hover ? 'rgba(232, 176, 92, 0.22)' : 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(232, 176, 92, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#f3e5c8';
    const cx = btn.x + btn.w / 2;
    const cy = btn.y + btn.h / 2;
    if (btn.id === 'pause') {
      ctx.fillRect(cx - 7, cy - 8, 5, 16);
      ctx.fillRect(cx + 2, cy - 8, 5, 16);
    } else {
      ctx.beginPath();
      ctx.moveTo(cx - 9, cy - 3.4);
      ctx.lineTo(cx - 4, cy - 3.4);
      ctx.lineTo(cx + 2, cy - 9);
      ctx.lineTo(cx + 2, cy + 9);
      ctx.lineTo(cx - 4, cy + 3.4);
      ctx.lineTo(cx - 9, cy + 3.4);
      ctx.closePath();
      ctx.fill();
      if (game.muted) {
        ctx.strokeStyle = '#ff8a6b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx + 5, cy - 6);
        ctx.lineTo(cx + 12, cy + 6);
        ctx.moveTo(cx + 12, cy - 6);
        ctx.lineTo(cx + 5, cy + 6);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#f3e5c8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx + 3, cy, 6.4, -0.9, 0.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 3, cy, 10.4, -0.9, 0.9);
        ctx.stroke();
      }
    }
  }
}

/**
 * The map panel: explored corridors drawn in slate, walls as dark seams, the bearer
 * an amber dot, the dawn door a gold diamond once seen. It visibly fills as you go.
 */
export function drawMinimap(ctx, game) {
  const maze = game.maze;
  const panelW = MAP_PANEL.w;
  const mapW = panelW - 24;
  const cell = Math.min(mapW / maze.cols, 300 / maze.rows);
  const mapH = cell * maze.rows;
  const panelH = mapH + 52;
  const px = MAP_PANEL.x;
  const py = MAP_PANEL.y;
  panel(ctx, px, py, panelW, panelH, 12);

  const exploredCount = game.explored.reduce((n, v) => n + v, 0);
  const pct = Math.round((exploredCount / (maze.cols * maze.rows)) * 100);
  ctx.textAlign = 'left';
  ctx.font = '700 12px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('LABYRINTH MAP', px + 13, py + 21);
  ctx.textAlign = 'right';
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220, 205, 175, 0.9)';
  ctx.fillText(`${pct}% charted`, px + panelW - 13, py + 21);

  const mx = px + (panelW - cell * maze.cols) / 2;
  const my = py + 32;
  ctx.fillStyle = 'rgba(10, 14, 24, 0.9)';
  ctx.fillRect(mx - 3, my - 3, cell * maze.cols + 6, mapH + 6);

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored[y * maze.cols + x]) continue;
      ctx.fillStyle = '#4c5e84';
      ctx.fillRect(mx + x * cell, my + y * cell, cell, cell);
    }
  }
  // Wall seams between explored cells.
  ctx.strokeStyle = '#101623';
  ctx.lineWidth = Math.max(1.4, cell * 0.22);
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!game.explored[y * maze.cols + x]) continue;
      const mask = maze.cells[y * maze.cols + x];
      const cx = mx + x * cell;
      const cy = my + y * cell;
      if (mask & WALL.N) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
      if (mask & WALL.W) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
      if (x === maze.cols - 1 && (mask & WALL.E)) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
      if (y === maze.rows - 1 && (mask & WALL.S)) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
    }
  }
  ctx.stroke();

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(mx + (cx + 0.5) * cell, my + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  // Start, waymarks, braziers, shards, keys, gates.
  const start = game.features.start;
  ctx.fillStyle = 'rgba(232, 210, 170, 0.85)';
  ctx.fillRect(mx + (start.x + 0.28) * cell, my + (start.y + 0.28) * cell, cell * 0.44, cell * 0.44);
  for (const mark of game.waymarks) dot(mark.x, mark.y, Math.max(2, cell * 0.2), '#ffb75c');
  for (const b of game.features.braziers) {
    if (game.explored[b.y * maze.cols + b.x]) dot(b.x, b.y, Math.max(2.2, cell * 0.24), b.lit ? '#ffb35c' : 'rgba(180, 190, 210, 0.7)');
  }
  for (const s of game.features.shards) {
    if (!s.taken && game.explored[s.y * maze.cols + s.x]) dot(s.x, s.y, Math.max(1.8, cell * 0.18), '#ff9a3c');
  }
  for (const k of game.features.keys) {
    if (!k.taken && game.explored[k.y * maze.cols + k.x]) dot(k.x, k.y, Math.max(2.4, cell * 0.26), '#ffd76a');
  }
  for (const gate of game.features.gates) {
    if (gate.open) continue;
    const gx = mx + ((gate.ax + gate.bx) / 2 + 0.5) * cell;
    const gy = my + ((gate.ay + gate.by) / 2 + 0.5) * cell;
    ctx.fillStyle = '#c98d4b';
    if (gate.ax !== gate.bx) ctx.fillRect(gx - 1.6, gy - cell / 2, 3.2, cell);
    else ctx.fillRect(gx - cell / 2, gy - 1.6, cell, 3.2);
  }
  // The dawn door, once seen: a pulsing gold diamond that cannot be missed.
  if (game.seenExit) {
    const e = game.features.exit;
    const ex = mx + (e.x + 0.5) * cell;
    const ey = my + (e.y + 0.5) * cell;
    const pulse = 1 + Math.sin(game.time * 3.2) * 0.18;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffd76a';
    const r = Math.max(4.4, cell * 0.42) * pulse;
    ctx.fillRect(-r / 1.4, -r / 1.4, r * 1.42, r * 1.42);
    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(-r / 2.8, -r / 2.8, r * 0.71, r * 0.71);
    ctx.restore();
    ctx.font = '700 9.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('EXIT', ex, ey - Math.max(8, cell * 0.62));
  }
  // The bearer.
  const p = game.player;
  const bx = mx + (p.x / CELL) * cell;
  const by = my + (p.y / CELL) * cell;
  const ring = 5 + Math.sin(game.time * 4) * 1.6;
  ctx.strokeStyle = 'rgba(255, 183, 92, 0.75)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(bx, by, ring, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffb75c';
  ctx.beginPath();
  ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff6da';
  ctx.beginPath();
  ctx.arc(bx, by, 1.7, 0, Math.PI * 2);
  ctx.fill();

  return { x: px, y: py, w: panelW, h: panelH };
}

/** Transient announcements under the HUD: "Bronze key taken", "Gate opened"… */
export function drawToasts(ctx, game) {
  let y = HUD_HEIGHT + 26;
  for (const toast of game.toasts) {
    const fadeIn = Math.min(1, toast.t / 0.25);
    const fadeOut = Math.min(1, (toast.ttl - toast.t) / 0.5);
    const alpha = Math.max(0, Math.min(fadeIn, fadeOut));
    ctx.font = '700 17px Georgia, serif';
    const w = ctx.measureText(toast.text).width + 44;
    const x = (VIEW.width - w) / 2;
    ctx.globalAlpha = alpha;
    panel(ctx, x, y, w, 38, 19);
    ctx.textAlign = 'center';
    ctx.fillStyle = toast.color || '#f3e5c8';
    ctx.fillText(toast.text, VIEW.width / 2, y + 25);
    ctx.globalAlpha = 1;
    y += 48;
  }
}

/** Controls reminder, bottom-left, quiet but always there for a first-time player. */
export function drawHint(ctx, game) {
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  const text = 'WASD / Arrows — walk    Shift — sprint    Space — waymark    E — interact    Click a corridor — walk there';
  const w = ctx.measureText(text).width + 30;
  ctx.globalAlpha = 0.82;
  panel(ctx, 14, VIEW.height - 44, w, 32, 9);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(230, 216, 190, 0.92)';
  ctx.fillText(text, 29, VIEW.height - 23);
}
