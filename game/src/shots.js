// Deterministic screenshot scenes behind ?shot=start|play|end&seed=N.
// Each scene plays the real rules forward from a seeded board with a simple
// autopilot (find the longest word, clear it, repeat), so every frame is what
// a short game really looks like and the same seed always gives the same frame.
import { Board } from './board.js';

function autoplay(game, words) {
  let played = 0;
  for (let i = 0; i < words; i++) {
    const found = game.board.findWord();
    if (!found) break;
    game.applyWord(found.word, found.path, true);
    // Snap tiles to their final rows: screenshots show the settled board.
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 6; c++) game.board.at(r, c).y = 0;
    }
    played++;
  }
  return played;
}

/**
 * Stage the named scene on `game` (a fresh Game with a seeded board) and return
 * the screen to show. Any other name is the title scene.
 */
export function stageShot(game, name) {
  if (name === 'play') {
    autoplay(game, 2);
    const found = game.board.findWord();
    if (found) {
      game.selection = found.path;
      game.wordBar = found.word;
    }
    game.timeLeft = 87;
    game.screen = 'playing';
    return 'playing';
  }
  if (name === 'end') {
    autoplay(game, 6);
    game.timeLeft = 0;
    game.endRound();
    return 'over';
  }
  game.screen = 'title';
  return 'title';
}

export { Board };
