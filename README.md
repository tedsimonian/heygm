<p align="center">
  <img src="website/src/look/art/gm.png" alt="A red handheld game console with a smiling pixel face and a yellow cartridge on top" width="260">
</p>

<h1 align="center">HeyGM</h1>

<h3 align="center">A game studio on your desk.</h3>

<p align="center">
  <a href="https://buymeacoffee.com/tedsimonian"><img alt="Buy me a coffee" height="40" src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black"></a>
</p>

<p align="center">
  <a href="https://github.com/tedsimonian/heygm/actions/workflows/checks.yml"><img alt="Build" src="https://img.shields.io/github/actions/workflow/status/tedsimonian/heygm/checks.yml?branch=main&style=flat-square&label=build"></a>
  <a href="https://github.com/tedsimonian/heygm/commits/main"><img alt="Version" src="https://img.shields.io/github/package-json/v/tedsimonian/heygm?style=flat-square&label=version"></a>
  <img alt="Status: in development" src="https://img.shields.io/badge/status-in%20development-f2b134?style=flat-square">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://heygm.dev">Website</a> ·
  <a href="https://heygm.dev/start/what-it-is/">About</a> ·
  <a href="https://heygm.dev/journey/">Docs</a> ·
  <a href="#contribute">Contribute</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/studio-light.webp">
    <img src="website/src/look/app/studio-dark.webp" alt="The studio in HeyGM: a red game console in the middle of a circuit board, with eight helpers at work as cartridges around it" width="820">
  </picture>
</p>

HeyGM is a free, open source desktop app for making games. You bring the AI subscription you already have and describe the game you want. HeyGM guides you from the first idea to release.

> [!NOTE]
> This page shows what the first release will do. There is no download yet. [What works today](https://heygm.dev/start/what-works-today/) is the honest list. The pictures are real screens with an example game.

## Why I made this

I've tried hundreds of tools: commercial harnesses, free harnesses, skills, plugins, stacks, you name it. Each one has its own philosophy, and each one works in different situations. The one thing I never found was something made specifically for game development.

There are a lot of good skills, tools and agents out there, but it takes effort to make them work together. Nothing was cohesive, and nothing just made it easy. If you're new to game development, or to tech in general, that's overwhelming.

So I made HeyGM. It's based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps), a product I really enjoyed, where you bring your own subscriptions and the harness handles everything for you. I wanted the same thing for making games.

The only thing you should have to think about is your game: how it flows, how it's designed and how it feels to play. Let the harness take care of the rest.

## What it does

### No guessing what comes next

Say your idea in one line. HeyGM asks a few short questions about your game and draws the answers, so you pick what looks right. After that, eight steps lead from the idea to release, and you always see where you are.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/picked-light.webp">
    <img src="website/src/look/app/picked-dark.webp" alt="HeyGM asks how the hero should jump, with three drawings to pick from" width="820">
  </picture>
</p>

### No broken builds to test

HeyGM opens your game, presses the keys, takes pictures and looks for problems. A version that fails its checks goes back to the helper before you see it. If something could not be tested, it says so. You decide if it's fun.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/runs-light.webp">
    <img src="website/src/look/app/runs-dark.webp" alt="HeyGM shows a picture of the example game and says that it runs, with a button to play it now" width="820">
  </picture>
</p>

### No forgotten decisions

Every decision about your game is written down with its reason, where every helper can read it. Change one, and the helpers working on that part are told. Your characters and scenes have their own pages, and helpers only use what you approved.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/decisions-light.webp">
    <img src="website/src/look/app/decisions-dark.webp" alt="A list of decisions about the example game, each with who decided it, why, and a button to change it" width="820">
  </picture>
</p>

### No digging through files

HeyGM builds editors for your own game, such as its jumps, powers, drops or maps. Change a number, try it, and see what it does before you save it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/editor-light.webp">
    <img src="website/src/look/app/editor-dark.webp" alt="An editor for the jumps of the example game, with a test that compares before and after" width="820">
  </picture>
</p>

### No surprise bills

Before the first version starts, you see about what it will use and the amount where HeyGM stops and asks. Jobs that cost extra, like making a 3D model, ask first.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/cost-light.webp">
    <img src="website/src/look/app/cost-dark.webp" alt="Before it starts, HeyGM says about what a first version costs and at which amount it stops to ask" width="820">
  </picture>
</p>

## What it knows about making games

HeyGM's guides cover balance, online play, saving, generated levels, luck, enemy brains, languages, art and sound. They link to the studios and studies they learned from, or say when a rule is my own judgment.

Some things are better known by you than by an AI, so there are [nine short lessons](https://heygm.dev/learn/) too: pillars, the eight kinds of fun, judging an idea, what to leave out, listening to players, balance, parts that fit together, art direction and stutter. Each takes about two minutes and names its sources.

If you already know all this, you can direct HeyGM to follow your own style and ideas instead.

## How it works

You talk to one agent, the GM (game master). It plans the work and hands each task to a helper. Every helper is a cartridge on the board, in the place where it works: design, story, levels, art, sound, code or tests. Click one to see exactly what it's doing, if you're interested.

The work comes back to you as cards: a decision to make, or a result to see. A card shows you what changed and the proof that it works, such as pictures and test results.

There are eight steps from idea to release:

1. **Idea.** Describe your game and shape it with HeyGM.
2. **Prototype.** Build the part that makes your game unique, and see if it's fun.
3. **Plan.** Decide what the whole game and its first release look like.
4. **Build.** Make one piece at a time, and play each piece.
5. **Demo.** Let people play it. Then go back to Build until the game is whole.
6. **Polish.** Fix, balance and test.
7. **Release.** Follow a guide for the store you chose. You press the button.
8. **New Game+.** Listen to your players and make each update better.

## Your AI

This application is free and open source. You bring your own AI, and your own tools if you want.

It works with the AI you already pay for: Claude, Codex (ChatGPT), Grok, Copilot, Kimi Code, OpenRouter or Amazon Bedrock. You can also connect your own server, including one running on your computer, through a custom API.

Your work goes straight from your computer to the AI provider you chose, and to GitHub or GitLab if your project lives there. None of it comes to me.

## And more

- **The right model for each task.** HeyGM picks from the models you have, so a small job doesn't use up your best one.
- **Quick decisions, made quickly.** Connect a small decision model such as Jev for the simple choices, and your bigger models think through the hard ones.
- **Your game tools, connected.** Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy.
- **All your computers.** Add your other computers once, and work on your game from any of them.
- **Work that is checked.** Agents run your project's own tests, and a change can get an independent review. HeyGM asks before it merges by default.
- **It remembers how you work.** Tell it how you like things done, and it keeps that for every task after.
- **Chores on a schedule.** Hand over the repetitive work and get the results back.

## Install

Coming soon, for Windows, Mac and Linux. On a Mac, you will download each new version by hand for now, because HeyGM can't update itself there yet.

## Contribute

Ideas and bug reports are welcome. Anyone can suggest a change, but **nothing merges without my approval**.

1. **Open an issue first.** Tell me what is wrong or what you want to add.
2. **Wait for a yes.** Send a pull request only after I've marked the issue as accepted.
3. **Prove it.** A fix needs a test that fails before the change and passes after it. A change to a skill or guide must give better results than before, at a fair token cost.
4. **AI help is fine.** You just need to understand and test every line you send. Telling me which AI you used is optional.

[CONTRIBUTING.md](CONTRIBUTING.md) has the full rules.

## Credits

HeyGM would not exist without the project it started from. It is based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., used under the MIT License. It is a separate project. Infinitary Labs does not make, support or endorse it. [FORK.md](FORK.md) says what was changed.

Parts of the guide the GM follows are adapted from [gamedev-craft](https://github.com/ndragun92/gamedev-craft) by Nemanja Dragun, used under the MIT License.

## License

[MIT](LICENSE). [NOTICE](NOTICE) lists the parts that have their own licenses and credits.
