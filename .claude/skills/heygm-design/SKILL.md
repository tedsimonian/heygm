---
name: heygm-design
description: HeyGM's design system. Use it before you design, build or change anything a person sees in HeyGM (the studio, the GM, helpers, cards, the Roadmap, Story, Editors, panels, Settings), or draw a mock-up, picture or prototype in its look. It holds the rules for colors, type, spacing, motion, controls and words, a page for each part of the app, the tokens, the fonts and the icon.
user-invocable: true
---

HeyGM is a desktop app for making games: a game studio on your desk, run by one agent, the GM, with helpers that do the work.

Read `readme.md` first, then the page of each part you touch under `components/`.

| You need | Look in |
| --- | --- |
| What HeyGM is, and the rules every screen shares | `readme.md` |
| How one part looks and acts | `components/<group>/<Part>.prompt.md` |
| Colors, type, spacing, corners, shadows and motion as CSS | `tokens/` |
| Which word the app uses for a thing | `copy/Vocabulary.prompt.md`, and `copy/glossary/<tag>.md` for a translation |
| How HeyGM sounds | the app's `docs/voice.md` and `docs/voice/app.md` |
| Fonts and the app icon | `assets/` |
| The real parts to build with | the app's `src/renderer/src/design/`, exported as `@heygm/ui` |

**In the app's own code**, use the real parts and the tokens, never a raw color or size, and change a part's page together with the part.

**For a mock-up or a prototype**, copy the tokens and assets you need and draw the screen on its own; nothing here needs a build.
Asked for by the GM, it is a plan whose result is one playable card, revised under the same id, not a page on its own and not a change to the product.
Private scratch files may help, but do not commit, push, open a pull request or wire it into the app: once the person approves, a builder working from the plan does that.
An adjustable preview stages a named, bounded JSON snapshot in the body (a hidden field its script fills, or `inf.stage(name, value)`).
The snapshot leaves the card only with the footer button the person clicks, or as context on their reply, never on a slider's tick.
Every card action closes the card, so the person asks for changes by reply; a reply's settings are context, not approval.

**With no other request**, ask what the person wants to design, ask a few questions, and work as an expert designer.

Key rules: a soft, almost grey plum base; mint for calm and chosen, blue for work, one yellow main button with dark words; Pixelify Sans titles, Onest words and JetBrains Mono data; cards for questions and reports; the GM is a handheld console and each helper a cartridge on its board; nothing circles or orbits, and things move only when something happened; titles never gold, no big area of strong color, no emoji, sentence case.
