import { keys } from "./input.js";
import { levels } from "./levels.js";

const SPEED = 3;
const GRAVITY = 0.5;
const JUMP = -9;
const SIZE = 20;

export const game = {
  level: 0,
  coins: 0,
  lives: 3,
  won: false,
  player: { x: 0, y: 0, vx: 0, vy: 0, onGround: false },
  coinsLeft: [],
};

let jumpHeld = false;

export function loadLevel(n) {
  game.level = n;
  const [x, y] = levels[n].start;
  Object.assign(game.player, { x, y, vx: 0, vy: 0, onGround: false });
  game.coinsLeft = levels[n].coins.map((c) => [...c]);
}

function respawn() {
  game.lives -= 1;
  if (game.lives <= 0) {
    game.lives = 3;
    game.coins = 0;
    loadLevel(0);
    return;
  }
  const [x, y] = levels[game.level].start;
  Object.assign(game.player, { x, y, vx: 0, vy: 0, onGround: false });
}

export function update() {
  if (game.won) return;
  const p = game.player;

  p.vx = 0;
  if (keys.ArrowLeft || keys.KeyA) p.vx = -SPEED;
  if (keys.ArrowRight || keys.KeyD) p.vx = SPEED;

  if (keys.Space && !jumpHeld && p.onGround) {
    p.vy = JUMP;
  }
  jumpHeld = !!keys.Space;

  p.vy += GRAVITY;
  p.x = Math.max(0, Math.min(640 - SIZE, p.x + p.vx));
  p.y += p.vy;

  p.onGround = false;
  for (const [x, y, w] of levels[game.level].platforms) {
    const feet = p.y + SIZE;
    if (p.vy >= 0 && p.x + SIZE > x && p.x < x + w && feet >= y && feet - p.vy <= y + 0.01) {
      p.y = y - SIZE;
      p.vy = 0;
      p.onGround = true;
    }
  }

  if (p.y > 400) respawn();

  game.coinsLeft = game.coinsLeft.filter(([x, y]) => {
    const near = Math.abs(p.x + SIZE / 2 - x) < 18 && Math.abs(p.y + SIZE / 2 - y) < 18;
    if (near) game.coins += 1;
    return !near;
  });

  const [lx, ly] = levels[game.level].lamp;
  if (Math.abs(p.x + SIZE / 2 - lx) < 16 && Math.abs(p.y + SIZE / 2 - ly) < 24) {
    if (game.level + 1 < levels.length) loadLevel(game.level + 1);
    else game.won = true;
  }
}
