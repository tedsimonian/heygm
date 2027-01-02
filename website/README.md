# Docs website

The public docs site. It is built with [Starlight](https://starlight.astro.build/) and published on GitHub Pages.

## Run it on your computer

    npm install
    npm run dev

`npm run build` makes the finished site in `dist/` and checks that every inside link works.

## Change things

- **Voice:** read `docs/voice.md` before you write, then `docs/voice/product-page.md` for the home page or `docs/voice/docs.md` for the pages.
- **Product name:** `site.config.mjs`, one line. The pages call the product by its name too.
- **Download buttons:** put the addresses in `downloads` in `site.config.mjs`. While they are empty, the home page says there is no download yet.
- **Home page:** the words are in `src/content/i18n/en.json`, and the layout is in `src/components/Hero.astro`.
- **Pages:** `src/content/docs/`. The menu order is in `astro.config.mjs`.
- **Links between pages:** use relative links that end in `/`, such as `../engines/`. The site can live at its own domain or in a folder, and only relative links work in both.
- **Moving scene:** `src/stage/` draws the console and cartridges behind the home page. The page decides where they stand: `data-console` marks a place for the console and `data-cell` a place for a cartridge. People who ask for less motion, or have no 3D, see the pictures instead.
- **Look:** `src/look/` holds the colors and letters (`look.css`) and the pictures (`art/`). After changing `art/map.jpg`, run `node scripts/cut-pictures.mjs`. The layout is in `src/styles/site.css`. The logo and the browser tab icon are one file, `public/favicon.svg`.

## Stay in step with the app

The pages have to match the app as it is on main. A script finds what changed since the last check, and it uses no AI:

    node website/scripts/in-step.mjs

It lists new features and improvements from `release-notes/changes/`, pictures whose screen changed, button names the app no longer uses, and words that are not in every language yet. Repairs are left out. It ends with 1 when there is work.

- **The last check:** `upTo` in `in-step.json`. When the pages match main again, run the script with `--done` and commit the file with your change.
- **Which picture shows which screen:** `pictures` in the same file. A new picture needs a line there, with the files that draw the screen.

## Pictures of the app

The pictures in `src/look/app/` come from the real app with the example game Moon Hop, once dark and once light. A script opens the app in a folder of its own, with no AI account, and takes them. From the top of the repository:

    pnpm build
    pnpm exec playwright test -c website/pictures/playwright.config.ts

- **The script:** `pictures/app.pictures.ts`. It takes `start`, `cost`, `story`, `editor` and `decisions`, and writes them over the old ones. Add the others there when their screens change.
- **The example game:** `pictures/moonHop.ts`. Keep its names and numbers, because the words of the pages use them.
- **On a Linux machine without a screen,** put `xvfb-run -a` in front.
- **After taking one,** look at every `area` that points into it. An `area` is the part of the picture a page shows.

## Visitor numbers

The live site counts visits with [PostHog](https://posthog.com), to answer three questions: how many people come, where they stop, and what they press.
The code is in `src/counting/`, and it is a guest on the page: if an ad blocker stops it, everything else works the same.

- **Switch it on:** add two repository variables on GitHub, under Settings > Secrets and variables > Actions > Variables.
  `POSTHOG_TOKEN` is the project token, which starts with `phc_`. `POSTHOG_REGION` is `us` or `eu`.
  In PostHog, turn on "Enable cookieless tracking" under Settings > Project > Web analytics, or PostHog throws the visits away.
- **Switch it off:** delete `POSTHOG_TOKEN` and run the "Docs website" workflow again.
- **Where it runs:** only on the live address. Your own computer and pull requests build a site without it.
- **What it sends:** `$pageview`, `$pageleave` (with `stopped_at`, the last part of the page that was read), `link clicked`, `demo tried`, `question opened` and `search`.
  `page` leaves out the language, so all languages of a page count together, and `language` says which one it was.
- **A new section on the home page** needs a `data-part` name, so the numbers can say that people stopped there.
- **The promise to visitors** is the page `src/content/docs/about/privacy.md`. When you send something new, change that page too.

## Languages

The site speaks the languages the app speaks. English is at the root of the site. Every other language gets its own folder, such as `/fr/`. The globe at the top lists them, and a page that is not translated yet shows in English.

- **Words of the home page and the menu:** `src/content/i18n/<language>.json`. When you change an English word, change it in every file. Follow the language's glossary in `.claude/skills/heygm-design/copy/glossary/` and use the names the app uses, such as those of the eight steps.
- **Pages:** `src/content/docs/<folder>/`, with the same file names as the English ones.
- **The README:** `docs/readme/<language>.md`. When you change `README.md`, change these too.

To add one, for example Italian:

1. In `site.config.mjs`, add `it: { label: 'Italiano', lang: 'it' }` to `languages`. A folder name has small letters only. A language written from right to left also needs `dir: 'rtl'`.
2. Copy `src/content/i18n/en.json` to `src/content/i18n/it.json`, named after `lang`, and translate the words on the right.
3. Translate pages into `src/content/docs/it/`. Start with `index.mdx`, which holds the title and description of the home page.
4. If our own letters do not cover the language, name typefaces for it at the end of `src/look/look.css`.
5. Add its README to `docs/readme/`, and its name to the line of languages in `README.md` and in every file there.

Links to a `#section` use the heading's words, so a translated heading changes its link. `npm run build` tells you which links to fix.
