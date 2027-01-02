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
  <img alt="Download: coming soon" src="https://img.shields.io/badge/download-coming%20soon-f2b134?style=flat-square">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-blue?style=flat-square"></a>
</p>

<p align="center">
  <b>English</b> ·
  <a href="docs/readme/zh-Hans.md" lang="zh-Hans">简体中文</a> ·
  <a href="docs/readme/zh-Hant.md" lang="zh-Hant">繁體中文</a> ·
  <a href="docs/readme/ja.md" lang="ja">日本語</a> ·
  <a href="docs/readme/ko.md" lang="ko">한국어</a> ·
  <a href="docs/readme/es.md" lang="es">Español</a> ·
  <a href="docs/readme/fr.md" lang="fr">Français</a> ·
  <a href="docs/readme/de.md" lang="de">Deutsch</a> ·
  <a href="docs/readme/pt-BR.md" lang="pt-BR">Português (Brasil)</a> ·
  <a href="docs/readme/vi.md" lang="vi">Tiếng Việt</a> ·
  <a href="docs/readme/ru.md" lang="ru">Русский</a> ·
  <a href="docs/readme/pl.md" lang="pl">Polski</a> ·
  <a href="docs/readme/cs.md" lang="cs">Čeština</a> ·
  <a href="docs/readme/ar.md" lang="ar">العربية</a>
</p>

<p align="center">
  <a href="https://heygm.dev">Website</a> ·
  <a href="https://heygm.dev/start/what-it-is/">Docs</a> ·
  <a href="https://heygm.dev/learn/">Lessons</a> ·
  <a href="#contribute">Contribute</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/studio-light.webp">
    <img src="website/src/look/app/studio-dark.webp" alt="The studio in HeyGM: a red game console in the middle of a circuit board, with helpers at work as cartridges around it" width="820">
  </picture>
</p>

HeyGM is a free, open source desktop app: an agent harness and a software factory built for one thing, making games. Bring your idea and the AI subscription you already have, and a whole team of AI agents designs, builds and tests your game with you, from the first sketch to launch day.

**Download coming soon for Windows, Mac and Linux.** Star the repository to hear about it first.

## Why I made this

I've tried hundreds of tools: commercial harnesses, free harnesses, skills, plugins, stacks, you name it. Each has its own philosophy, and each works in different situations. The one thing I never found was something made specifically for game development.

There are plenty of good skills, tools and agents out there, but getting them to work together takes real effort. Nothing felt cohesive, and nothing just made it easy. If you're new to game development, or to tech in general, that's overwhelming.

So I made HeyGM. It's based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps), a product I really enjoyed, where you bring your own subscriptions and the harness handles everything for you. I wanted the same thing for making games.

The only thing you should have to think about is your game: how it flows, how it's designed and how it feels to play. Let HeyGM take care of the rest.

## How it works

You talk to the GM, short for game master. It plans the work and hands each job to the right “guy”: the art guy, the coding guy, the sound guy. Each one is a cartridge, plugged into the board where it works, and you can press any of them to see what they're up to. The GM brings in as many as the job needs, up to what your computer and your AI plan can handle.

Finished work comes back to you with pictures and test results, ready for you to play and decide.

Eight steps take you from idea to release:

1. **Idea.** Describe your game and shape it together.
2. **Prototype.** Build the part that makes it unique, and find out if it's fun.
3. **Plan.** Decide what goes in, what stays out, and what players get on launch day.
4. **Build.** Make one part at a time, and play each one.
5. **Demo.** Put it in front of players, then go back and build the next part.
6. **Polish.** Fix, balance and test.
7. **Release.** Follow the guide for your store, and press the button yourself.
8. **New Game+.** Listen to your players and make every update better.

## What you get

### The game you had in mind

Describe your idea in one line. HeyGM asks a few short questions and draws the answers, so you can point at the one that looks right. Not sure? Let it suggest one, or answer in your own words.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/picked-light.webp">
    <img src="website/src/look/app/picked-dark.webp" alt="HeyGM asks how the hero should jump, with three drawings to pick from" width="820">
  </picture>
</p>

### It remembers your game

Ask plain AI for a new boss, and the art style can change with it. A few features later, it's somebody else's game. HeyGM keeps a record of your vision, art style, story, characters, items and systems, and the guys work from it. Change your mind, and whoever is on that part knows right away. Every decision keeps its reason, so nobody brings back the idea you dropped last week.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/decisions-light.webp">
    <img src="website/src/look/app/decisions-dark.webp" alt="A list of decisions about the example game, each with who made it and why" width="820">
  </picture>
</p>

### It finds the bugs before you do

HeyGM grabs the controls and plays every new version, and broken builds go straight back to the guy who made them. Then the judge, an AI outside the studio, compares it with your vision and points to any line that doesn't fit anymore. If something couldn't be tested properly, you'll be told. Whether it's fun is your call.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/runs-light.webp">
    <img src="website/src/look/app/runs-dark.webp" alt="HeyGM shows a picture of the example game and says that it runs, with a button to play it now" width="820">
  </picture>
</p>

### Custom editors for your game's systems

HeyGM builds editors around your game's own data: drop chances, loot tables, powers, passive trees, skills and abilities. Change a value, run a test and compare. When you save, the guys working on that system get the patch notes.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/editor-light.webp">
    <img src="website/src/look/app/editor-dark.webp" alt="An editor for the jumps of the example game, with a test that compares before and after" width="820">
  </picture>
</p>

### Your players, on one short list

Connect Discord, Steam reviews, Sentry and other places where players talk and crashes land. HeyGM sorts what comes in, turns many reports of one issue into one note, and brings you what matters most once a day. Fix it, save it for the next round, or leave it.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/players-light.webp">
    <img src="website/src/look/app/players-dark.webp" alt="A box called What players said, with a crash that three players had at the top and buttons to fix it, keep it for the next round or leave it" width="820">
  </picture>
</p>

### No surprise bills

See roughly what a first version will use before it starts, and the amount where HeyGM stops and checks with you. Paid extras over your limit always ask first.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/cost-light.webp">
    <img src="website/src/look/app/cost-dark.webp" alt="Before it starts, HeyGM says about what a first version costs and at which amount it stops to ask" width="820">
  </picture>
</p>

## Fluent in game design

HeyGM can tell a core loop from a grind. It comes with its own guides on balance, netcode, saves, random levels, enemy AI, art direction and sound, so “it's kind of boring” is something it can work with. You bring the hunch, and it brings back a few fixes to pick from.

Want to level up yourself? [Nine quick lessons](https://heygm.dev/learn/) cover design pillars, the eight kinds of fun, balance, art direction and more, at about two minutes each. Already have your own style? HeyGM will follow your lead.

## Bring your own gear

Plug in the AI you already pay for: Claude, Codex (ChatGPT), Grok, Copilot, Kimi Code, OpenCode Go, OpenRouter or Amazon Bedrock. Running your own server? That works too.

Your work goes straight from your computer to the AI provider you chose, and to GitHub, GitLab or Bitbucket if your project lives there. None of it comes to me.

- **The right model for the job.** Your best model saves its energy for the boss fights.
- **Your favorite tools.** Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy.
- **More computers, more hands.** Pair your other machines and split the work.
- **A second opinion.** Changes can get an independent review, and HeyGM asks you before it merges, unless you tell it otherwise.
- **It keeps building.** Turn it on, and approved parts follow each other until something needs you. After each round, your GM picks one thing to do better.
- **It remembers.** Tell it once how you like things done.
- **Dailies, done.** Put the chores on a schedule and check the loot later.

## Contribute

Ideas and bug reports are welcome. Anyone can suggest a change, but **nothing merges without my approval**.

1. **Open an issue first.** Tell me what's wrong or what you'd like to add.
2. **Wait for a yes.** Send a pull request once I've marked the issue as accepted.
3. **Prove it.** A fix needs a test that fails before the change and passes after it. A change to a skill or guide has to give better results than before, at a fair token cost.
4. **Use AI if you like.** You just need to understand and test every line you send. Telling me which AI you used is optional.

[CONTRIBUTING.md](CONTRIBUTING.md) has the full rules.

## Credits

HeyGM wouldn't exist without the project it started from. It's based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps) by Infinitary Labs, Inc., used under the MIT License. HeyGM is a separate project. Infinitary Labs does not make, support or endorse it. [FORK.md](FORK.md) lists what changed.

Parts of the guide the GM follows are adapted from [gamedev-craft](https://github.com/ndragun92/gamedev-craft) by Nemanja Dragun, used under the MIT License.

## License

[MIT](LICENSE). [NOTICE](NOTICE) lists the parts that have their own licenses and credits.
