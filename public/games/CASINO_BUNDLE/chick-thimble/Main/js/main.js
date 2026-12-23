
import { Game } from './Game.js';

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('root');
  if (root) {
    new Game(root);
  }
});
