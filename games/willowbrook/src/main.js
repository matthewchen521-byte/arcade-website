import { Game } from './game.js';

const canvas = document.getElementById('game-canvas');
window.__game = new Game(canvas);
