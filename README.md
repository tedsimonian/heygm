<p align="center">
  <img src="website/src/look/art/gm.png" alt="A red handheld game console with a smiling pixel face and a yellow cartridge on top" width="260">
</p>

<h1 align="center">HeyGM</h1>

<p align="center"><strong>A game studio on your desk.</strong></p>

<p align="center">
  <a href="https://heygm.dev">Website</a> ·
  <a href="https://heygm.dev/start/what-it-is/">What it is</a> ·
  <a href="#install-it">Install</a> ·
  <a href="#contribute">Contribute</a>
</p>

HeyGM is a free, open source desktop app for making games. You bring the AI subscription you already have and describe the game you want. HeyGM guides you from the first idea to release.

**It is still being built, and there is no download yet.** [Where it stands](#where-it-stands) says what is ready.

## Why I made this

I've tried hundreds of tools. Commercial harnesses, free harnesses, skills, plugins, whole stacks, you name it. (A harness is the app around an AI model that gives it tools, a plan and a memory.) Each one has its own philosophy, and each one works in different situations. The one thing I never found was a harness made for game development.

There are a lot of good skills, tools and agents out there. But it took effort to make them work together. Nothing brought them into one place and just made it easy.

If you're new to game development, or new to tech in general, that's a bit overwhelming.

Then I found a product I really enjoyed, [Infinitary](https://github.com/infinitary-labs/infinitary-apps). You bring your own subscriptions, and one lead agent runs the others for you. I wanted that for games, so I built HeyGM on top of it.

You should only need to think about your game: how it flows, how it's designed and how it feels when you test it. Let the harness take care of the rest.

**Ted**

## What you don't need to know

This is what HeyGM is being built to take care of. It suggests ideas and says why. You decide.

| You don't need to know | What HeyGM does |
| --- | --- |
| Best practices | Follows them while it plans, builds and tests |
| Game design principles | Uses them to suggest ideas that suit your game |
| Game pillars | Helps you choose a few promises your game must keep, then checks new work against them |
| How to judge if something is fun | Gets a rough version into your hands early. If it isn't fun, tell it, and it looks for the cause and suggests fixes |
| Art direction and color theory | Suggests a look that fits your game and keeps the important things easy to see |
| Sound direction and music theory | Suggests music and sounds that match the mood of each moment |
| How to make the art | Helps you make it, or uses art you already have |

If you do know these things, use them. You can turn down any suggestion, skip steps, and open and change every file.

## How it works

You talk to one agent, the GM (game master). It plans the work and hands each task to background agents. You can click on them to see what they are doing.

The path has eight steps:

1. **Idea.** Describe your game and shape it with HeyGM.
2. **Prototype.** Build the part that makes your game unique, and see if it's fun.
3. **Plan.** Decide what the whole game and its first release look like.
4. **Build.** Make one piece at a time, and play each piece.
5. **Demo.** Let people play it. Then go back to Build until the game is whole.
6. **Polish.** Fix, balance and test.
7. **Release.** Follow a guide for the store you chose. You press the button.
8. **New Game+.** Listen to your players and make each update better.

**Your engine.** HeyGM suggests one that fits your game. You can pick any other, or none.

**Your AI.** It is built to work with Claude, Codex, Grok, Copilot, Kimi Code, OpenRouter and Amazon Bedrock, or with your own server, a local one included, through a custom API.

**Your money.** The app is free. You pay for the AI you connect, and some art and voice tools charge too. HeyGM asks before it starts a job that may cost extra, unless the price fits a limit you set.

## Where it stands

HeyGM is an early version, last checked on 26 December 2026. The website has [the full list](https://heygm.dev/start/what-works-today/).

- **In the code now:** a first version of the guided path, with questions for Idea, Prototype and Demo. The first game skills. The art and sound folder. Buttons to connect tools such as Unity, Unreal Engine, Godot and Blender.
- **Not proven yet:** giving it real work through a connected AI, and making a whole game from idea to release.
- **Still to come:** the other steps of the path, the new look inside the app, and a download.
- Some screens still say "first mate" where they will say "GM".
- Links that end in `.invalid` are placeholders on purpose. They open nothing.

Windows and Linux come first, then macOS. So far it has only been tried on Linux.

## Install it

There is no download yet. For now you build HeyGM from its source code, which means typing a few commands. If that is new to you, it's easier to wait for the download.

You need a Linux computer, Git, [Node.js](https://nodejs.org) 24 or newer and [pnpm](https://pnpm.io) 11. Windows is planned for the first release, but these steps have not been tried on it.

```sh
git clone https://github.com/tedsimonian/heygm.git
cd heygm
pnpm install
pnpm build
pnpm start --skipBuild
```

The build takes a few minutes. Then the HeyGM window opens. Use your normal account, because the app does not run as root.

Next time, only the last command is needed. To update, run `git pull`, then `pnpm install` and `pnpm build` again.

## Use it

1. **Choose where it runs.** Pick **This computer** on the first screen.
2. **Connect your AI.** Sign in to a subscription you already have, or add a key.
3. **Start a game.** Click the flag at the top of the window. HeyGM asks one question at a time, and you can skip any of them. **Help me choose** hands the question to the GM.
4. **Or just talk.** Type what you want to make in the message box.

HeyGM does not install game engines. If your game needs one, you install it yourself, and the path links to its download page.

These steps show how the app is meant to work. Connecting an AI and making a real game with it has not been tested yet.

## Contribute

Ideas and bug reports are welcome. HeyGM is public, so anyone can suggest a change, but **nothing merges without Ted's approval**.

1. **Open an issue first.** Say what is wrong or what you want to add.
2. **Wait for a yes.** Send a pull request only after Ted has marked the issue as accepted.
3. **Prove it.** A fix needs a test that fails before the change and passes after it. A change to a skill or guide must give better results than before, at a fair token cost.
4. **Say if AI helped.** AI help is allowed if you say so and understand every line you send.

[CONTRIBUTING.md](CONTRIBUTING.md) has the full rules.

## Support HeyGM

HeyGM is free. Soon you'll be able to buy Ted a coffee, and the link will go here. Until then, you can help by starring the project, telling a friend who wants to make a game, or [reporting a problem](https://github.com/tedsimonian/heygm/issues).

## Credits

HeyGM would not exist without the project it started from. It is based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., used under the MIT License. It is a separate project. Infinitary Labs does not make, support or endorse it. [FORK.md](FORK.md) says what was changed.

The game skills include work from [gamedev-craft](https://github.com/ndragun92/gamedev-craft) by Nemanja Dragun, used under the MIT License.

## License

[MIT](LICENSE). [NOTICE](NOTICE) lists the parts that have their own licenses and credits.
