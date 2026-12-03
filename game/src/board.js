// The letter grid: filling, word finding, clearing and cascading.
import { BAG, COLS, ROWS, VALUES, MAX_PATH } from './config.js';
import { isPrefix, isWord } from './words.js';
import { pick } from './random.js';

let nextId = 1;

export function makeTile(letter) {
  return { id: nextId++, letter, value: VALUES[letter], y: 0, targetY: 0, fresh: false };
}

export class Board {
  constructor(rng) {
    this.rng = rng;
    this.grid = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) row.push(makeTile(pick(rng, BAG)));
      this.grid.push(row);
    }
    this.ensurePlayable();
  }

  at(r, c) {
    return this.grid[r][c];
  }

  letters() {
    return this.grid.map((row) => row.map((t) => t.letter).join('')).join('\n');
  }

  // Depth-first search for a playable word on the board (8-direction adjacency,
  // no cell reused). Returns { word, path: [{r,c}...] } or null.
  findWord(minLen = 3) {
    const dirs = [-1, 0, 1];
    let best = null;
    const seen = new Set();
    const dfs = (r, c, path, word) => {
      if (word.length >= minLen && isWord(word)) {
        if (!best || word.length > best.word.length) best = { word, path: path.slice() };
        if (word.length >= 7) return;
      }
      if (path.length >= MAX_PATH) return;
      if (!isPrefix(word)) return; // cannot grow into any word: prune
      for (const dr of dirs) {
        for (const dc of dirs) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          const key = nr * COLS + nc;
          if (seen.has(key)) continue;
          seen.add(key);
          path.push({ r: nr, c: nc });
          dfs(nr, nc, path, word + this.grid[nr][nc].letter.toLowerCase());
          path.pop();
          seen.delete(key);
        }
      }
    };
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        seen.add(r * COLS + c);
        dfs(r, c, [{ r, c }], this.grid[r][c].letter.toLowerCase());
        seen.delete(r * COLS + c);
        if (best && best.word.length >= 7) return best;
      }
    }
    return best;
  }

  // Reshuffle until at least one word exists (keeps every board playable).
  ensurePlayable() {
    for (let tries = 0; tries < 300; tries++) {
      if (this.findWord()) return true;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) this.grid[r][c] = makeTile(pick(this.rng, BAG));
      }
    }
    return false;
  }

  // Remove the tiles on `path`, let the tiles above fall, spawn fresh letters on top.
  // Returns the letters removed (for scoring) and marks fresh tiles for the drop animation.
  clearPath(path) {
    const removed = path.map(({ r, c }) => this.grid[r][c]);
    const doomed = new Set(path.map(({ r, c }) => r * COLS + c));
    for (let c = 0; c < COLS; c++) {
      const kept = []; // { tile, oldRow } of survivors, bottom-up
      for (let r = ROWS - 1; r >= 0; r--) {
        if (!doomed.has(r * COLS + c)) kept.push({ tile: this.grid[r][c], oldRow: r });
      }
      const missing = ROWS - kept.length;
      const fresh = [];
      for (let i = 0; i < missing; i++) {
        const t = makeTile(pick(this.rng, BAG));
        t.y = -(missing - i); // starts above the board, falls into place
        t.targetY = 0;
        t.fresh = true;
        fresh.push(t);
      }
      const column = [...fresh, ...kept.reverse().map((k) => k.tile)];
      for (let r = 0; r < ROWS; r++) {
        const t = column[r];
        // Survivors that fell start above their new row and drop into place.
        const entry = kept.find((k) => k.tile === t);
        if (entry && entry.oldRow !== r) t.y = entry.oldRow - r;
        this.grid[r][c] = t;
      }
    }
    return removed;
  }

  // One animation step: tiles ease toward their row (y is in row units).
  settle() {
    let moving = false;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = this.grid[r][c];
        if (t.y !== 0) {
          t.y += (0 - t.y) * 0.25;
          if (Math.abs(t.y) < 0.02) t.y = 0;
          else moving = true;
        }
      }
    }
    return moving;
  }

  snapshot() {
    return this.grid.map((row) => row.map((t) => t.letter).join('')).join('/');
  }
}
