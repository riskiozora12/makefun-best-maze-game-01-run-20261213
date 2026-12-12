// screens.js — EMBERWICK's menus over the dark: the title with its five depth cards,
// pause, the depth-cleared tally with stars, and the dawn ending. Each draw returns
// its buttons so main.js can hit-test clicks.

import { VIEW } from './render.js';
import { LEVELS } from './levels.js';
import { formatTime } from './hud.js';

function veil(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(4, 6, 11, ${alpha})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function panel(ctx, x, y, w, h, radius = 16) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, 'rgba(16, 22, 36, 0.96)');
  grad.addColorStop(1, 'rgba(9, 13, 22, 0.96)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 176, 92, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

export function drawButton(ctx, btn, mouse, primary = false) {
  const hover = mouse.x >= btn.x && mouse.x <= btn.x + btn.w && mouse.y >= btn.y && mouse.y <= btn.y + btn.h;
  ctx.beginPath();
  ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 11);
  if (primary) {
    const grad = ctx.createLinearGradient(0, btn.y, 0, btn.y + btn.h);
    grad.addColorStop(0, hover ? '#ffb35c' : '#f59a3c');
    grad.addColorStop(1, hover ? '#e87f24' : '#d96f16');
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = hover ? 'rgba(232, 176, 92, 0.2)' : 'rgba(255, 255, 255, 0.055)';
  }
  ctx.fill();
  ctx.strokeStyle = primary ? 'rgba(255, 226, 168, 0.8)' : 'rgba(232, 176, 92, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.font = `700 ${btn.fontSize || 17}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = primary ? '#2c1a06' : '#f3e5c8';
  ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + (btn.fontSize || 17) * 0.36);
  return btn;
}

export function drawStar(ctx, cx, cy, r, filled, pop = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(pop, pop);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? r : r * 0.46;
    const x = Math.cos(angle) * rad;
    const y = Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (filled) {
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, '#ffe9a8');
    grad.addColorStop(1, '#ff9a3c');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.9)';
  } else {
    ctx.fillStyle = 'rgba(120, 132, 158, 0.22)';
    ctx.strokeStyle = 'rgba(160, 172, 198, 0.45)';
  }
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function titleFlame(ctx, cx, cy, time, scale = 1) {
  const lean = Math.sin(time * 2.7) * 4 * scale;
  const flame = (w, h, color, sway) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx - w, cy);
    ctx.quadraticCurveTo(cx - w * 0.72, cy - h * 0.55, cx + lean + sway, cy - h);
    ctx.quadraticCurveTo(cx + w * 0.72, cy - h * 0.55, cx + w, cy);
    ctx.quadraticCurveTo(cx, cy + h * 0.1, cx - w, cy);
    ctx.fill();
  };
  const glow = ctx.createRadialGradient(cx, cy - 26 * scale, 4, cx, cy - 26 * scale, 120 * scale);
  glow.addColorStop(0, 'rgba(255, 170, 64, 0.4)');
  glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy - 26 * scale, 120 * scale, 0, Math.PI * 2);
  ctx.fill();
  flame(30 * scale, 86 * scale + Math.sin(time * 8.4) * 5 * scale, 'rgba(255, 110, 32, 0.92)', 0);
  flame(20 * scale, 64 * scale + Math.sin(time * 10.9 + 2) * 4 * scale, 'rgba(255, 170, 52, 0.96)', lean * 0.4);
  flame(11 * scale, 40 * scale + Math.sin(time * 13.7 + 4) * 3 * scale, '#ffe9a8', lean * 0.7);
}

/** Title: the name over the dark, five depth cards, and how to play. */
export function drawTitle(ctx, game, mouse) {
  veil(ctx, 0.46);
  const buttons = [];
  titleFlame(ctx, VIEW.width / 2, 138, game.time, 0.92);

  ctx.textAlign = 'center';
  ctx.font = '700 76px Georgia, serif';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillText('EMBERWICK', VIEW.width / 2 + 3, 213);
  const nameGrad = ctx.createLinearGradient(0, 150, 0, 215);
  nameGrad.addColorStop(0, '#ffeec0');
  nameGrad.addColorStop(0.6, '#ffd76a');
  nameGrad.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = nameGrad;
  ctx.fillText('EMBERWICK', VIEW.width / 2, 210);
  ctx.font = '600 19px Georgia, serif';
  ctx.fillStyle = 'rgba(236, 222, 192, 0.92)';
  ctx.fillText('A  L A N T E R N   M A Z E', VIEW.width / 2, 244);
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(205, 196, 175, 0.85)';
  ctx.fillText('Five depths of dark. One lantern. Find the dawn door before the oil runs thin.', VIEW.width / 2, 272);

  // Depth cards.
  const cardW = 212;
  const cardH = 148;
  const gap = 16;
  const totalW = LEVELS.length * cardW + (LEVELS.length - 1) * gap;
  const startX = (VIEW.width - totalW) / 2;
  const cardY = 306;
  LEVELS.forEach((level, i) => {
    const x = startX + i * (cardW + gap);
    const unlocked = game.unlocked > i;
    const best = game.best[i];
    const hover = mouse.x >= x && mouse.x <= x + cardW && mouse.y >= cardY && mouse.y <= cardY + cardH;
    ctx.beginPath();
    ctx.roundRect(x, cardY, cardW, cardH, 13);
    ctx.fillStyle = unlocked
      ? hover ? 'rgba(38, 48, 72, 0.95)' : 'rgba(20, 28, 44, 0.92)'
      : 'rgba(12, 16, 26, 0.88)';
    ctx.fill();
    ctx.strokeStyle = unlocked ? 'rgba(232, 176, 92, 0.65)' : 'rgba(120, 132, 158, 0.3)';
    ctx.lineWidth = hover && unlocked ? 2.2 : 1.4;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillStyle = unlocked ? '#ffd76a' : 'rgba(160, 172, 198, 0.55)';
    const [depthPart, namePart] = level.name.split(' — ');
    ctx.fillText(depthPart.toUpperCase(), x + cardW / 2, cardY + 27);
    ctx.font = '700 16.5px Georgia, serif';
    ctx.fillStyle = unlocked ? '#f3e5c8' : 'rgba(180, 190, 210, 0.55)';
    ctx.fillText(namePart, x + cardW / 2, cardY + 51);
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(205, 196, 175, 0.8)';
    ctx.fillText(`${level.cols} × ${level.rows} labyrinth`, x + cardW / 2, cardY + 73);
    ctx.fillText(level.gates === 0 ? 'no bronze gates' : `${level.gates} bronze gate${level.gates > 1 ? 's' : ''} · ${level.shards} shards`, x + cardW / 2, cardY + 91);
    if (unlocked) {
      for (let s = 0; s < 3; s++) {
        drawStar(ctx, x + cardW / 2 - 26 + s * 26, cardY + 114, 10.5, best && best.stars > s);
      }
      ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(205, 196, 175, 0.85)';
      ctx.fillText(best ? `best ${formatTime(best.time)} · ${best.moves} moves` : 'not yet cleared', x + cardW / 2, cardY + 137);
      buttons.push({ id: `level${i}`, x, y: cardY, w: cardW, h: cardH });
    } else {
      // A padlock for depths not yet earned.
      ctx.strokeStyle = 'rgba(160, 172, 198, 0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x + cardW / 2, cardY + 108, 9, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = 'rgba(160, 172, 198, 0.55)';
      ctx.beginPath();
      ctx.roundRect(x + cardW / 2 - 13, cardY + 108, 26, 20, 4);
      ctx.fill();
      ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
      ctx.fillText('clear the depth above', x + cardW / 2, cardY + 142);
    }
  });

  // How to play, in one honest strip.
  const helpY = 492;
  panel(ctx, VIEW.width / 2 - 470, helpY, 940, 96, 13);
  ctx.textAlign = 'left';
  ctx.font = '700 13px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('HOW TO PLAY', VIEW.width / 2 - 442, helpY + 27);
  ctx.font = '600 14.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(236, 226, 205, 0.94)';
  const lines = [
    'WASD / arrows walk · Shift sprints (burns oil) · click a corridor to walk there · Space drops a waymark · E interacts',
    'Your lantern oil drains as you wander — wrong turns cost light. Ember shards and oil flasks hide in dead ends.',
    'Bronze gates need keys from side branches. Light braziers to anchor the dark. The map fills as you explore.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2 - 442, helpY + 50 + i * 21));

  const descend = { id: 'descend', x: VIEW.width / 2 - 150, y: 612, w: 300, h: 54, label: 'Descend  ↓', fontSize: 21 };
  buttons.push(drawButton(ctx, descend, mouse, true));
  ctx.font = '600 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(205, 196, 175, 0.7)';
  ctx.fillText('Enter to descend · M for sound · every depth is the same maze for every bearer', VIEW.width / 2, 692);
  return buttons;
}

/** Pause: breathe, check the controls, resume or leave. */
export function drawPause(ctx, game, mouse) {
  veil(ctx, 0.66);
  const buttons = [];
  const w = 430;
  const h = 420;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 18);
  titleFlame(ctx, VIEW.width / 2, y + 86, game.time, 0.52);
  ctx.textAlign = 'center';
  ctx.font = '700 34px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Paused', VIEW.width / 2, y + 128);
  ctx.font = 'italic 14.5px Georgia, serif';
  ctx.fillStyle = 'rgba(220, 208, 182, 0.9)';
  ctx.fillText(game.level.name, VIEW.width / 2, y + 154);
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`Time ${formatTime(game.runTime)} · ${game.player.moves} moves · ${game.player.shards} shards`, VIEW.width / 2, y + 180);

  const mk = (id, label, by, primary = false) => {
    const btn = { id, x: VIEW.width / 2 - 140, y: by, w: 280, h: 48, label, fontSize: 17 };
    buttons.push(drawButton(ctx, btn, mouse, primary));
  };
  mk('resume', 'Keep walking', y + 206, true);
  mk('restart', 'Restart this depth', y + 266);
  mk('mute', game.muted ? 'Sound: off' : 'Sound: on', y + 326);
  mk('title', 'Abandon to title', y + 386 - 48);
  return buttons;
}

function statRow(ctx, x, y, w, label, value, color = '#f3e5c8') {
  ctx.textAlign = 'left';
  ctx.font = '600 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220, 208, 182, 0.85)';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.fillText(value, x + w, y);
}

/** Depth cleared: stars, the counted run, and where to go next. */
export function drawWin(ctx, game, mouse) {
  veil(ctx, 0.5);
  const buttons = [];
  const w = 520;
  const h = 512;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2 - 8;
  panel(ctx, x, y, w, h, 18);
  titleFlame(ctx, VIEW.width / 2, y + 92, game.time, 0.6);
  ctx.textAlign = 'center';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Depth Cleared', VIEW.width / 2, y + 138);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = 'rgba(220, 208, 182, 0.92)';
  ctx.fillText(game.level.name, VIEW.width / 2, y + 164);

  // Stars pop in one by one.
  const sinceWin = game.time - game.winAt;
  for (let s = 0; s < 3; s++) {
    const popT = Math.max(0, Math.min(1, (sinceWin - 0.25 - s * 0.32) / 0.3));
    const pop = popT <= 0 ? 0.001 : 1 + Math.sin(popT * Math.PI) * 0.45;
    drawStar(ctx, VIEW.width / 2 - 62 + s * 62, y + 208, 27, game.winStars > s, pop);
  }

  const statsX = x + 74;
  const statsW = w - 148;
  let sy = y + 262;
  const charted = Math.round((game.explored.reduce((n, v) => n + v, 0) / (game.maze.cols * game.maze.rows)) * 100);
  statRow(ctx, statsX, sy, statsW, 'Time', formatTime(game.runTime)); sy += 32;
  statRow(ctx, statsX, sy, statsW, 'Moves', String(game.player.moves)); sy += 32;
  statRow(ctx, statsX, sy, statsW, 'Ember shards', `${game.player.shards} / ${game.features.shards.length}`, '#ffb35c'); sy += 32;
  statRow(ctx, statsX, sy, statsW, 'Lantern oil left', `${Math.ceil(game.player.oil)}%`); sy += 32;
  statRow(ctx, statsX, sy, statsW, 'Map charted', `${charted}%`); sy += 40;
  if (game.newBest) {
    ctx.textAlign = 'center';
    ctx.font = '700 15px Georgia, serif';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('★  A new best time for this depth  ★', VIEW.width / 2, sy);
  }

  const lastDepth = game.levelIndex >= LEVELS.length - 1;
  const primary = {
    id: lastDepth ? 'complete' : 'next',
    x: VIEW.width / 2 - 238, y: y + h - 76, w: 224, h: 52,
    label: lastDepth ? 'Face the dawn →' : 'Next depth ↓', fontSize: 18,
  };
  const replay = { id: 'restart', x: VIEW.width / 2 + 14, y: y + h - 76, w: 224, h: 52, label: 'Walk it again', fontSize: 18 };
  buttons.push(drawButton(ctx, primary, mouse, true));
  buttons.push(drawButton(ctx, replay, mouse));
  return buttons;
}

/** After the fifth depth: the dawn, and the whole descent tallied. */
export function drawComplete(ctx, game, mouse) {
  veil(ctx, 0.55);
  const buttons = [];
  const w = 560;
  const h = 470;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  panel(ctx, x, y, w, h, 18);
  titleFlame(ctx, VIEW.width / 2, y + 96, game.time, 0.72);
  ctx.textAlign = 'center';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Dawn Reached', VIEW.width / 2, y + 150);
  ctx.font = 'italic 15.5px Georgia, serif';
  ctx.fillStyle = 'rgba(220, 208, 182, 0.92)';
  ctx.fillText('Five depths below, the wick still burns. The labyrinth lets you go.', VIEW.width / 2, y + 180);

  const totalStars = game.best.reduce((n, b) => n + (b ? b.stars : 0), 0);
  for (let s = 0; s < 15; s++) {
    drawStar(ctx, VIEW.width / 2 - 7 * 30 + s * 30, y + 222, 12, totalStars > s);
  }
  ctx.font = '600 14px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(220, 208, 182, 0.9)';
  ctx.fillText(`${totalStars} of 15 stars across the descent`, VIEW.width / 2, y + 252);

  let sy = y + 296;
  LEVELS.forEach((level, i) => {
    const best = game.best[i];
    statRow(ctx, x + 84, sy, w - 168, level.name, best ? formatTime(best.time) : '—');
    sy += 28;
  });

  const again = { id: 'title', x: VIEW.width / 2 - 150, y: y + h - 72, w: 300, h: 52, label: 'Return to the title', fontSize: 18 };
  buttons.push(drawButton(ctx, again, mouse, true));
  return buttons;
}
