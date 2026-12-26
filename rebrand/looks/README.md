# Looks

A look is one JSON file with everything that dresses the app: colors, fonts, text sizes, corners and buttons.
It is the one place to change them, so the computer, the cards, iPhone and Android stay the same.

| File | What it is |
| --- | --- |
| `original.json` | What the app wears now: the space look it was forked with. |
| `overworld.json` | A try at the Overworld look. Not chosen and not applied. |

## Try a look

```sh
node rebrand/apply-look.mjs rebrand/looks/overworld.json
node rebrand/check-look.mjs
pnpm build
```

`apply-look.mjs` fetches a font it does not have from Google Fonts, which serves only free fonts.
Applying `original.json` puts the first look back, and `git status` lists any font file to delete.

## What a file holds

- `colors`: every color token as `[dark, light]`. `src/renderer/src/design/tokens/colors.css` says what each one is for.
- `fonts`: the family for titles and for all other words. `fontWeights` names the weights of a font the app does not have yet.
- `sizes` and `corners`: the text sizes and corner sizes, in pixels.
- `more`: how heavy titles and buttons are, and the shape and fill of buttons.

## What a look file does not change

The figure in the middle of Home, pictures, icons, the app icon and the phones' own title font.
Tests that name the old colors or fonts need the new ones when a look is chosen.
