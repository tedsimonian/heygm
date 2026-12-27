# Lamp Hopper

A small jumping game for the browser. No build step and no packages.

Run it: `python3 -m http.server 8080`, then open http://localhost:8080.

- `src/main.js` draws and runs the loop
- `src/game.js` holds the rules
- `src/levels.js` holds the levels
- `src/input.js` reads the keyboard

`window.game` shows the current state. Our level tool reads `game.level`, `game.coins`, `game.lives`, `game.won`, `game.player` and `game.coinsLeft`, so keep those names.
