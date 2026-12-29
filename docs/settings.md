# Settings

Settings has eight pages.
Each page shows at most six options first, the ones most people change.
**More options** opens the rest on the same page, and an **Open** button leads to an inner page with a way back.
Nothing sits deeper than an inner page.
The design skill's `components/core/SettingsTabs.prompt.md` draws them, and `src/shared/settingsLayout.ts` is the one list of what stands where.

| Page | What it holds | Inner pages |
| --- | --- | --- |
| Basics (`basics`) | The few things most people change. | Version and updates |
| Look and sound (`look`) | How HeyGM looks and what you hear. | Themes, Keep a list open, Music style and volume (More options) |
| Keyboard and voice (`keyboard-voice`) | Type faster, or talk instead. | Keyboard shortcuts |
| AI and spending (`ai`) | Which AI does the work, and what it may cost. | AI accounts, What you used, Models for jobs (More options), Paid art and sound (More options), Live voice (More options), Web search (More options), Send usage to another tool (More options) |
| GM and helpers (`helpers`) | How your GM and its helpers work, whether a second AI judges each version of a game, and whether the parts of a new game's plan follow each other. | Guides, Automatic jobs, Observe (More options) |
| Games and tools (`tools`) | Your games, and the tools they use. | Your games, Game engines, Art and sound tools, Other connections, Private sites (More options) |
| Devices (`devices`) | Your other computers. | one page for each computer, This computer, Add, Where your GM lives, How they connect |
| Privacy and data (`privacy`) | What is kept, shared or deleted. | Shared links, Keys and sign-ins, What would be sent (More options) |

Version, updates and the GitHub link stand under the page list, on every page.
The search box above the list finds an option by its name or by the words its older name used.

## Names that stay

A card, the GM, a panel or a command opens a place by its section and row, such as `general` and `reset-heygm`.
Saved cards and other people's panels hold those names, so they never change.
`settingsSpotOf` turns each into the page, inner page and More options that show it now; `src/shared/settingsPlaces.ts` lists the rows a card may name.
An option that moves changes its line in `settingsLayout.ts` and nothing else.

Other pages in `docs/` still name a place by its section:

| Section | Where it opens now |
| --- | --- |
| General | Basics; updates, privacy, hooks and engines have their own places |
| Intelligence | AI and spending → AI accounts |
| Appearance | Look and sound |
| Panels | Look and sound → Keep a list open |
| Keyboard | Keyboard and voice → Keyboard shortcuts |
| Projects | Games and tools → Your games |
| Integrations | Games and tools → Other connections |
| Secrets | Privacy and data → Keys and sign-ins |
| Usage | AI and spending → What you used |
| Automation | GM and helpers → Automatic jobs |
| Runbooks | GM and helpers → Guides |
| Observe | GM and helpers → Observe |

## A new option

1. Give it a row, and a line in `settingsLayout.ts` when its section opens somewhere else.
2. Put it behind More options unless most people change it; a page that already shows six moves one down first.
3. Say what it does in one short sentence, in every language (`docs/i18n.md`).
4. Add its words to the search (`settingSearchRows`), with the words a person may look for.

`settings-place-coverage.test.ts` fails for a row with no place.
In tests, open a place with `openSettingsPlace` (`tests/browser/settingsPlaces.ts`, `tests/e2e/settingsPlaces.ts`), which reads the same list.

## Why eight pages

Most people change few options: a study of storage software found between 6.1% and 16.7% of its options set by most of its users (Xu et al., "Hey, You Have Given Me Too Many Knobs!", 2015).
Android's settings guidelines ask for a short screen with the rest on screens below it, and Nielsen Norman Group advises two levels of disclosure at most.
