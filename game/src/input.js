// input.js — keyboard and mouse for EMBERWICK. WASD/arrows walk, Shift sprints,
// Space drops a waymark, E interacts, M mutes, Esc/P pauses. The mouse clicks a
// corridor to walk there (pathfound), and clicks buttons on the menu screens.

export class Input {
  constructor(canvas, view) {
    this.canvas = canvas;
    this.view = view; // {width, height} logical pixels
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.clickQueue = [];
    this.actionQueue = [];

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === ' ' || k === 'q') this.actionQueue.push('waymark');
        if (k === 'e' || k === 'f') this.actionQueue.push('interact');
        if (k === 'escape' || k === 'p') this.actionQueue.push('pause');
        if (k === 'm') this.actionQueue.push('mute');
        if (k === 'enter') this.actionQueue.push('confirm');
        if (k === 'r') this.actionQueue.push('restart');
        if (/^[1-5]$/.test(k)) this.actionQueue.push(`level${k}`);
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    const toLogical = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * view.width,
        y: ((e.clientY - rect.top) / rect.height) * view.height,
      };
    };
    canvas.addEventListener('mousemove', (e) => {
      const p = toLogical(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
    });
    canvas.addEventListener('mousedown', (e) => {
      const p = toLogical(e);
      this.mouse.x = p.x;
      this.mouse.y = p.y;
      this.mouse.down = true;
      this.clickQueue.push({ ...p, button: e.button });
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Current walk vector from held keys, normalised by the player. */
  walkVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    return {
      x,
      y,
      sprint: this.keys.has('shift'),
    };
  }

  takeClicks() {
    const clicks = this.clickQueue;
    this.clickQueue = [];
    return clicks;
  }

  takeActions() {
    const actions = this.actionQueue;
    this.actionQueue = [];
    return actions;
  }
}
