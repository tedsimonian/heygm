<h1 align="center">HeyGM</h1>

An open source desktop app that helps anyone make a game, from the first idea to release. You talk to one agent, the GM (game master). It plans the work and hands each task to background agents. You can click on them to see what they are doing.

It works with the AI you already pay for (Claude, Codex, Grok, Copilot, Kimi Code, OpenRouter, Amazon Bedrock) or with your own server, a local one included, through a custom API.

## Status

This is an early version. There is no download yet.

- Done: the original app is renamed, the parts tied to its developer's other tools are being removed, and a first set of game skills is included.
- Not done: the game wizard, the new look, and installers.
- The screens still say "first mate" where they will say "GM".
- Links that end in `.invalid` are placeholders on purpose. They open nothing.

First release targets: Windows and Linux.

## Run it from source

You need Git, [Node.js](https://nodejs.org) 24 or newer and [pnpm](https://pnpm.io) 11.

```sh
git clone https://github.com/tedsimonian/heygm.git
cd heygm
pnpm install
pnpm dev
```

Only Linux has been tried so far. To run on throwaway data, set `HEYGM_USER_DATA_DIR` to an empty folder first.

## Credits

This app is based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., used under the MIT License. It is a separate project. Infinitary Labs does not make, support or endorse it. [FORK.md](FORK.md) says what was changed.

The game skills include work from [gamedev-craft](https://github.com/ndragun92/gamedev-craft) by Nemanja Dragun, used under the MIT License.

## License

[MIT](LICENSE). [NOTICE](NOTICE) lists the parts that have their own licenses and credits.
