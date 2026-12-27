import { game, loadLevel, update } from "./game.js";
import { levels } from "./levels.js";

const ctx = document.getElementById("screen").getContext("2d");

function draw() {
  ctx.clearRect(0, 0, 640, 360);
  ctx.fillStyle = "#4b5688";
  for (const [x, y, w, h] of levels[game.level].platforms) ctx.fillRect(x, y, w, h);
  ctx.fillStyle = "#ffd34d";
  for (const [x, y] of game.coinsLeft) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  const [lx, ly] = levels[game.level].lamp;
  ctx.fillStyle = game.won ? "#fff3b0" : "#8a7a4a";
  ctx.fillRect(lx - 5, ly - 16, 10, 36);
  ctx.fillStyle = "#e8744f";
  ctx.fillRect(game.player.x, game.player.y, 20, 20);
  ctx.fillStyle = "#eee";
  ctx.font = "14px sans-serif";
  ctx.fillText(`Level ${game.level + 1}   Coins ${game.coins}   Lives ${game.lives}`, 10, 20);
  if (game.won) ctx.fillText("The lamp is lit. You win!", 240, 120);
}

const STEP = 1000 / 60;
let last = performance.now();
let waiting = 0;

function frame(now) {
  waiting = Math.min(waiting + Math.max(0, now - last), 100);
  last = now;
  while (waiting >= STEP) {
    update();
    waiting -= STEP;
  }
  draw();
  requestAnimationFrame(frame);
}

window.game = game;
loadLevel(0);
requestAnimationFrame(frame);
