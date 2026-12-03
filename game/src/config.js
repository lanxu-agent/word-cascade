// Word Cascade: configuration. All tuning in one place.
export const COLS = 6;
export const ROWS = 6;
export const TILE = 84;
export const GAP = 8;
export const BOARD_X = 28;
export const BOARD_Y = 28;
export const CANVAS = 600;

// Weighted letter bag (100 tiles, Scrabble-style counts, vowels ~42% so boards stay playable).
export const BAG =
  'EEEEEEEEEEEE' + // 12
  'AAAAAAAAA' + // 9
  'IIIIIIIII' + // 9
  'OOOOOOOO' + // 8
  'NNNNNN' + // 6
  'RRRRRR' + // 6
  'TTTTTT' + // 6
  'LLLL' + // 4
  'SSSS' + // 4
  'UUUU' + // 4
  'DDDD' + // 4
  'GGG' + // 3
  'BB' + 'CC' + 'MM' + 'PP' + 'FF' + 'HH' + 'VV' + 'WW' + 'YY' + // 2 each
  'K' + 'J' + 'X' + 'Q' + 'Z'; // 1 each

// Scrabble-style letter values.
export const VALUES = {
  A: 1, E: 1, I: 1, O: 1, N: 1, R: 1, T: 1, L: 1, S: 1, U: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

// Score multiplier by word length.
export function lengthMultiplier(len) {
  if (len <= 3) return 1;
  if (len === 4) return 1.5;
  if (len === 5) return 2;
  if (len === 6) return 2.5;
  if (len === 7) return 3;
  return 3.5;
}

export const ROUND_SECONDS = 120;
export const LEVEL_EVERY = 200; // points per level
export const LEVEL_TIME_BONUS = 10; // seconds added on level-up
export const COMBO_WINDOW_MS = 10000; // valid words inside this window build the combo
export const COMBO_STEP = 0.25; // +25% score per combo step
export const COMBO_MAX = 2.5;
export const MIN_WORD = 3;
export const MAX_PATH = 8; // longest path the finder considers
