// Word Cascade: game controller — screens, input, scoring, timer, sound.
import { Board } from './board.js';
import { Renderer, cellAt, cellCenter } from './render.js';
import { makeRng } from './random.js';
import { isWord } from './words.js';
import {
  CANVAS, COMBO_MAX, COMBO_STEP, COMBO_WINDOW_MS, LEVEL_EVERY,
  LEVEL_TIME_BONUS, MIN_WORD, ROUND_SECONDS, VALUES, lengthMultiplier,
} from './config.js';
import { stageShot } from './shots.js';

const $ = (id) => document.getElementById(id);

function wordPoints(word, comboMult) {
  let base = 0;
  for (const ch of word) base += VALUES[ch] ?? 1;
  return Math.round(base * lengthMultiplier(word.length) * comboMult);
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.best = Number(localStorage.getItem('wordcascade-best') || 0);
    this.muted = localStorage.getItem('wordcascade-muted') === '1';
    this.audio = null;
    this.reset();
  }

  reset(seed) {
    this.rng = makeRng(seed);
    this.board = new Board(this.rng);
    this.score = 0;
    this.level = 1;
    this.timeLeft = ROUND_SECONDS;
    this.selection = [];
    this.wordBar = '';
    this.foundWords = [];
    this.comboStreak = 0;
    this.comboUntil = 0;
    this.message = '';
    this.messageUntil = 0;
    this.screen = 'title';
    this.dragging = false;
    this.lastTick = performance.now();
    this.updateHud();
  }

  // ---- audio (tiny WebAudio blips, created on first gesture) ----
  beep(freq, dur = 0.09, type = 'sine', gain = 0.08) {
    if (this.muted) return;
    try {
      this.audio = this.audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = this.audio.currentTime;
      const o = this.audio.createOscillator();
      const g = this.audio.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(this.audio.destination);
      o.start(t);
      o.stop(t + dur);
    } catch { /* audio is garnish; never break the game */ }
  }

  // ---- scoring ----
  comboMult() {
    if (this.comboStreak <= 0) return 1;
    return Math.min(COMBO_MAX, 1 + COMBO_STEP * (this.comboStreak - 1));
  }

  applyWord(word, path, silent = false) {
    const now = performance.now();
    if (now > this.comboUntil) this.comboStreak = 0;
    this.comboStreak++;
    this.comboUntil = now + COMBO_WINDOW_MS;
    const pts = wordPoints(word, this.comboMult());
    this.score += pts;
    this.foundWords.unshift({ word, pts });
    this.foundWords = this.foundWords.slice(0, 8);
    if (!silent) {
      for (const p of path) {
        const { x, y } = cellCenter(p.r, p.c);
        this.renderer.burst(x, y, '#f59e0b');
      }
      const mid = cellCenter(path[0].r, path[0].c);
      this.renderer.addFloat(mid.x, mid.y - 20, `+${pts}`, '#047857');
      this.beep(660, 0.08);
      setTimeout(() => this.beep(880, 0.1), 70);
    }
    this.board.clearPath(path);
    const newLevel = Math.floor(this.score / LEVEL_EVERY) + 1;
    if (newLevel > this.level) {
      this.level = newLevel;
      this.timeLeft += LEVEL_TIME_BONUS;
      if (!silent) {
        this.renderer.addFloat(CANVAS / 2, 120, `LEVEL ${this.level}  +${LEVEL_TIME_BONUS}s`, '#b45309');
        this.beep(523, 0.12);
        setTimeout(() => this.beep(784, 0.14), 110);
      }
    }
    if (!this.board.findWord()) {
      this.board.ensurePlayable();
      if (!silent) this.flash('No words left — fresh board!');
    }
    this.updateHud();
    return pts;
  }

  submitSelection() {
    const path = this.selection;
    this.selection = [];
    this.wordBar = '';
    if (path.length < MIN_WORD) {
      this.updateHud();
      return;
    }
    const word = path.map((p) => this.board.at(p.r, p.c).letter).join('');
    if (!isWord(word)) {
      this.flash(`"${word}" is not a word`);
      this.renderer.shake();
      this.beep(160, 0.15, 'sawtooth', 0.05);
      this.comboStreak = 0;
      this.updateHud();
      return;
    }
    if (this.foundWords.some((f) => f.word === word)) {
      this.flash(`"${word}" already found`);
      this.renderer.shake();
      this.updateHud();
      return;
    }
    this.applyWord(word, path);
  }

  flash(msg) {
    this.message = msg;
    this.messageUntil = performance.now() + 1800;
    this.updateHud();
  }

  // ---- round flow ----
  startRound(seed) {
    this.reset(seed);
    this.screen = 'playing';
    this.lastTick = performance.now();
    $('title-screen').classList.add('hidden');
    $('over-screen').classList.add('hidden');
    $('help-screen').classList.add('hidden');
    this.updateHud();
  }

  endRound() {
    this.screen = 'over';
    if (this.score > this.best) {
      this.best = this.score;
      localStorage.setItem('wordcascade-best', String(this.best));
    }
    $('over-score').textContent = this.score;
    $('over-best').textContent = this.best;
    $('over-words').textContent = this.foundWords.length;
    $('over-screen').classList.remove('hidden');
    this.updateHud();
  }

  // ---- HUD ----
  updateHud() {
    $('score').textContent = this.score;
    $('best').textContent = this.best;
    $('level').textContent = this.level;
    const combo = this.comboStreak > 1 ? `COMBO x${this.comboMult().toFixed(2).replace(/\.?0+$/, '')}` : '';
    $('combo').textContent = combo;
    const pct = Math.max(0, (this.timeLeft / ROUND_SECONDS) * 100);
    $('time-fill').style.width = `${pct}%`;
    $('time-fill').classList.toggle('low', this.timeLeft <= 15);
    $('time-text').textContent = `${Math.ceil(this.timeLeft)}s`;
    const sel = this.selection.map((p) => this.board.at(p.r, p.c).letter).join('');
    const bar = $('word-bar');
    if (sel) {
      const pts = isWord(sel) ? wordPoints(sel, this.comboMult()) : null;
      bar.textContent = pts ? `${sel}  ·  ${pts} pts` : sel;
      bar.classList.toggle('valid', pts !== null);
    } else if (this.message && performance.now() < this.messageUntil) {
      bar.textContent = this.message;
      bar.classList.remove('valid');
    } else {
      bar.textContent = 'Drag across letters to spell a word';
      bar.classList.remove('valid');
    }
    const list = $('found-list');
    list.innerHTML = this.foundWords
      .map((f) => `<li><span>${f.word}</span><b>+${f.pts}</b></li>`)
      .join('');
  }

  // ---- input ----
  bindInput() {
    const canvas = this.canvas;
    const pos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * CANVAS,
        y: ((e.clientY - rect.top) / rect.height) * CANVAS,
      };
    };
    const cellFromEvent = (e) => {
      const { x, y } = pos(e);
      return cellAt(x, y);
    };
    const adjacent = (a, b) => Math.abs(a.r - b.r) <= 1 && Math.abs(a.c - b.c) <= 1;

    canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing') return;
      const cell = cellFromEvent(e);
      if (!cell) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      this.dragging = true;
      this.selection = [cell];
      this.updateHud();
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging || this.screen !== 'playing') return;
      const cell = cellFromEvent(e);
      if (!cell) return;
      const last = this.selection[this.selection.length - 1];
      if (cell.r === last.r && cell.c === last.c) return;
      // Drag back over the previous cell to undo a step.
      if (this.selection.length > 1) {
        const prev = this.selection[this.selection.length - 2];
        if (cell.r === prev.r && cell.c === prev.c) {
          this.selection.pop();
          this.updateHud();
          return;
        }
      }
      if (this.selection.some((p) => p.r === cell.r && p.c === cell.c)) return;
      if (!adjacent(last, cell)) return;
      this.selection.push(cell);
      this.updateHud();
    });
    const finish = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      if (this.screen === 'playing') this.submitSelection();
    };
    canvas.addEventListener('pointerup', finish);
    canvas.addEventListener('pointercancel', () => {
      this.dragging = false;
      this.selection = [];
      this.updateHud();
    });
  }

  // ---- main loop ----
  loop() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;
    if (this.screen === 'playing') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.endRound();
      }
      if (now > this.comboUntil && this.comboStreak > 0) {
        this.comboStreak = 0;
        this.updateHud();
      }
      if (Math.ceil(this.timeLeft) !== Math.ceil(this.timeLeft + dt)) this.updateHud();
    }
    this.board.settle();
    this.renderer.step(dt);
    this.renderer.draw(this);
    requestAnimationFrame(() => this.loop());
  }

  bindUi() {
    $('play-btn').addEventListener('click', () => this.startRound());
    $('again-btn').addEventListener('click', () => this.startRound());
    $('how-btn').addEventListener('click', () => $('help-screen').classList.remove('hidden'));
    $('help-close').addEventListener('click', () => $('help-screen').classList.add('hidden'));
    $('title-how-btn').addEventListener('click', () => $('help-screen').classList.remove('hidden'));
    $('mute-btn').addEventListener('click', () => {
      this.muted = !this.muted;
      localStorage.setItem('wordcascade-muted', this.muted ? '1' : '0');
      $('mute-btn').textContent = this.muted ? 'Sound: off' : 'Sound: on';
    });
    $('mute-btn').textContent = this.muted ? 'Sound: off' : 'Sound: on';
    $('title-best').textContent = this.best;
  }
}

// ---- boot ----
const params = new URLSearchParams(location.search);
const game = new Game($('board'));
game.bindInput();
game.bindUi();

if (params.has('shot')) {
  // Screenshot mode: stage a deterministic scene and freeze it.
  const seed = Number(params.get('seed') || 1);
  game.reset(seed);
  const screen = stageShot(game, params.get('shot'));
  if (screen === 'title') {
    $('title-best').textContent = game.best;
  } else {
    // Play and game-over scenes hide the title card; the end scene's
    // endRound() already revealed the game-over card.
    $('title-screen').classList.add('hidden');
  }
  game.updateHud();
  game.renderer.draw(game);
} else {
  game.loop();
}
