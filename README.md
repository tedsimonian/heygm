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
  <a href="https://heygm.dev">Website</a> ·
  <a href="https://heygm.dev/start/what-it-is/">Docs</a> ·
  <a href="https://heygm.dev/learn/">Lessons</a> ·
  <a href="#contribute">Contribute</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/studio-light.webp">
    <img src="website/src/look/app/studio-dark.webp" alt="The studio in HeyGM: a red game console in the middle of a circuit board, with eight helpers at work as cartridges around it" width="820">
  </picture>
</p>

HeyGM is a free, open source desktop app and an agent factory built for one thing: making games. Bring your idea and the AI subscription you already have, and a whole team of AI helpers designs, builds and tests your game with you, from the first sketch to launch day.

**Download coming soon for Windows, Mac and Linux.** Star the repository to hear about it first.

## Why I made this

I've tried hundreds of tools: commercial harnesses, free harnesses, skills, plugins, stacks, you name it. Each has its own philosophy, and each works in different situations. The one thing I never found was something made specifically for game development.

There are plenty of good skills, tools and agents out there, but getting them to work together takes real effort. Nothing felt cohesive, and nothing just made it easy. If you're new to game development, or to tech in general, that's overwhelming.

So I made HeyGM. It's based on [Infinitary](https://github.com/infinitary-labs/infinitary-apps), a product I really enjoyed, where you bring your own subscriptions and the harness handles everything for you. I wanted the same thing for making games.

The only thing you should have to think about is your game: how it flows, how it's designed and how it feels to play. Let HeyGM take care of the rest.

## What you get

### The game you had in mind

Describe your idea in one line. HeyGM asks a few short questions and draws the answers, so you can point at the one that looks right. Not sure? Let it suggest one, or answer in your own words.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/picked-light.webp">
    <img src="website/src/look/app/picked-dark.webp" alt="HeyGM asks how the hero should jump, with three drawings to pick from" width="820">
  </picture>
</p>

### A version that works

HeyGM opens your game, uses your controls, takes pictures and looks for problems before you ever see it. A version that fails goes back to the helper who built it. If something couldn't be tested properly, you'll be told.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/runs-light.webp">
    <img src="website/src/look/app/runs-dark.webp" alt="HeyGM shows a picture of the example game and says that it runs, with a button to play it now" width="820">
  </picture>
</p>

### One source of truth

The story, the plan, the leveling, the drop rates: every decision lives in one place with the reason behind it. Change one, and the helpers working on it hear about it right away. Every new job starts from the latest version.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/roadmap-light.webp">
    <img src="website/src/look/app/roadmap-dark.webp" alt="The Roadmap of the example game: eight steps as cartridges on a circuit board, with two helpers at work on the next part" width="820">
  </picture>
</p>

### Editors made for your game

Drop chances, loot tables, powers, passive trees, skills and abilities. HeyGM builds an editor for the systems your game runs on, so you can change a value, try it and see the difference before you save.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/editor-light.webp">
    <img src="website/src/look/app/editor-dark.webp" alt="An editor for the jumps of the example game, with a test that compares before and after" width="820">
  </picture>
</p>

### A price you know up front

You see about what a first version will use before it starts, and the amount where HeyGM stops and asks. Big extras, like making a 3D model, wait for your yes.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="website/src/look/app/cost-light.webp">
    <img src="website/src/look/app/cost-dark.webp" alt="Before it starts, HeyGM says about what a first version costs and at which amount it stops to ask" width="820">
  </picture>
</p>

## It speaks game design

Anyone can ask an AI for code. Knowing what to build next is the hard part, and it's what HeyGM is made for. It comes with its own guides on core loops, balance, netcode, saves, level generation, enemy AI, art direction and sound. Tell it “the first jump is too hard” or “this isn't fun”, and it looks for the cause, then comes back with fixes to choose from.

You can learn the craft yourself, too. [Nine short lessons](https://heygm.dev/learn/) cover design pillars, the eight kinds of fun, balance, art direction and more, in about two minutes each. And if you have your own way of doing things, HeyGM follows it.

## How it works

You talk to the GM, short for game master. It plans the work and hands each job to the right “guy”: the art guy, the coding guy, the sound guy. Each one is a cartridge, plugged into the board where it works, and you can press any of them to see what they're up to.

Finished work comes back to you with pictures and test results, ready for you to play and decide.

Eight steps take you from idea to release:

1. **Idea.** Describe your game and shape it together.
2. **Prototype.** Build the part that makes it unique, and find out if it's fun.
3. **Plan.** Decide what the whole game and its first release look like.
4. **Build.** Make one part at a time, and play each one.
5. **Demo.** Put it in front of players, then go back and build the next part.
6. **Polish.** Fix, balance and test.
7. **Release.** Follow the guide for your store, and press the button yourself.
8. **New Game+.** Listen to your players and make every update better.

## Your AI, your tools

HeyGM works with the AI you already pay for: Claude, Codex (ChatGPT), Grok, Copilot, Kimi Code, OpenRouter or Amazon Bedrock. You can connect your own server too, even one running on your own computer.

Your work goes straight from your computer to the AI provider you chose, and to GitHub or GitLab if your project lives there. None of it comes to me.

- **The right model for every job.** Small jobs go to small models, so your best one is there when you need it.
- **Your game tools, connected.** Unity, Unreal Engine, Godot, Blender, PixelLab, Tripo, ElevenLabs and Meshy.
- **All your computers, one studio.** Pair your other computers to share the work, or run your studio from any of them.
- **A second pair of eyes.** Changes can get an independent review, and HeyGM asks you before it merges.
- **It learns how you work.** Say how you like things done once, and it carries over to every job after.
- **Chores on a schedule.** Hand over the repetitive work and wake up to the results.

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
