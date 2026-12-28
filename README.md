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

HeyGM is a free, open source desktop app for making games. You bring the AI subscription you already have and describe the game you want. HeyGM guides you from the first idea to release.

## Why I made this

I've tried hundreds of tools: commercial harnesses, free harnesses, skills, plugins, stacks, you name it. Each one has its own philosophy, and each one works in different situations. The one thing I never found was something made specifically for game development.

There are a lot of good skills, tools and agents out there, but it takes effort to make them work together. Nothing was cohesive, and nothing just made it easy. If you're new to game development, or to tech in general, that's overwhelming.

So I made HeyGM. It's based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps), a product I really enjoyed, where you bring your own subscriptions and the harness handles everything for you. I wanted the same thing for making games.

The only thing you should have to think about is your game: how it flows, how it's designed and how it feels to play. Let the harness take care of the rest.

## Under the hood

HeyGM takes all of these into account while it works on your game:

- Best practices
- Code architecture
- System design, and how your game's systems affect each other
- Game design principles
- Game pillars, the few promises your game has to keep
- The eight kinds of fun, and game feel
- Level design, controls and difficulty
- Art and sound design
- Story and lore
- Multiplayer and balance
- Performance, loading and stutter
- Playtesting and automated testing
- Translating your game into other languages
- Licenses for every picture and sound you use

If you already know these, you can direct HeyGM to follow your own style and ideas instead.

## How it works

You talk to one agent, the GM (game master). It plans the work and hands each task to the best agent for the job. You can always click on an agent to see exactly what it's doing, if you're interested.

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

Coming soon.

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
