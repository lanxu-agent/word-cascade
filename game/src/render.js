// Canvas rendering for Word Cascade: board, tiles, selection path, effects.
import { BOARD_X, BOARD_Y, CANVAS, COLS, GAP, ROWS, TILE } from './config.js';

const TILE_R = 14;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function cellCenter(r, c) {
  return {
    x: BOARD_X + c * (TILE + GAP) + TILE / 2,
    y: BOARD_Y + r * (TILE + GAP) + TILE / 2,
  };
}

export function cellAt(x, y) {
  const c = Math.floor((x - BOARD_X) / (TILE + GAP));
  const r = Math.floor((y - BOARD_Y) / (TILE + GAP));
  if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return null;
  const lx = x - (BOARD_X + c * (TILE + GAP));
  const ly = y - (BOARD_Y + r * (TILE + GAP));
  if (lx < 0 || lx > TILE || ly < 0 || ly > TILE) return null;
  return { r, c };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.floats = []; // { x, y, text, color, life }
    this.particles = []; // { x, y, vx, vy, color, life }
    this.shakeUntil = 0;
  }

  addFloat(x, y, text, color) {
    this.floats.push({ x, y, text, color, life: 1 });
  }

  burst(x, y, color) {
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 140;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 1 });
    }
  }

  shake() {
    this.shakeUntil = performance.now() + 220;
  }

  draw(game) {
    const ctx = this.ctx;
    const now = performance.now();
    ctx.save();
    ctx.clearRect(0, 0, CANVAS, CANVAS);
    if (now < this.shakeUntil) {
      const m = (this.shakeUntil - now) / 220;
      ctx.translate((Math.random() - 0.5) * 10 * m, 0);
    }

    // Board slab
    ctx.fillStyle = '#1d2a4a';
    roundRect(ctx, BOARD_X - 14, BOARD_Y - 14, COLS * TILE + (COLS - 1) * GAP + 28, ROWS * TILE + (ROWS - 1) * GAP + 28, 22);
    ctx.fill();

    const sel = game.selection;
    const selSet = new Set(sel.map((p) => p.r * COLS + p.c));

    // Selection path (under the tiles)
    if (sel.length > 1) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      sel.forEach((p, i) => {
        const { x, y } = cellCenter(p.r, p.c);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Tiles
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = game.board.at(r, c);
        const x = BOARD_X + c * (TILE + GAP);
        const y = BOARD_Y + (r + t.y) * (TILE + GAP);
        const selected = selSet.has(r * COLS + c);
        const isLast = sel.length > 0 && sel[sel.length - 1].r === r && sel[sel.length - 1].c === c;

        const grad = ctx.createLinearGradient(x, y, x, y + TILE);
        if (selected) {
          grad.addColorStop(0, '#fcd34d');
          grad.addColorStop(1, '#f59e0b');
        } else if (t.fresh) {
          grad.addColorStop(0, '#e0f2fe');
          grad.addColorStop(1, '#bae6fd');
        } else {
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(1, '#dbe7f3');
        }
        ctx.fillStyle = grad;
        roundRect(ctx, x, y, TILE, TILE, TILE_R);
        ctx.fill();
        ctx.lineWidth = isLast ? 4 : 2;
        ctx.strokeStyle = selected ? '#b45309' : 'rgba(29, 42, 74, 0.25)';
        ctx.stroke();

        ctx.fillStyle = selected ? '#451a03' : '#16233d';
        ctx.font = '700 44px system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(t.letter, x + TILE / 2, y + TILE / 2 + 2);
        ctx.fillStyle = selected ? '#92400e' : '#64748b';
        ctx.font = '700 15px system-ui, -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(String(t.value), x + TILE - 10, y + TILE - 10);
      }
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + 3 * p.life, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score texts
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.font = '800 30px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  step(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.life -= dt * 1.6;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.y -= 46 * dt;
      f.life -= dt * 0.9;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
  }
}
