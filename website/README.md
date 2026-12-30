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

## Add a language

English is at the root of the site. Every other language gets its own folder, such as `/fr/`. For French:

1. In `site.config.mjs`, add `fr: { label: 'Français', lang: 'fr' }` to `languages`. A language written from right to left also needs `dir: 'rtl'`.
2. Copy `src/content/i18n/en.json` to `src/content/i18n/fr.json` and translate the words on the right. They cover the home page and the menu headings.
3. Translate pages into `src/content/docs/fr/`, with the same file names as the English ones. Start with `index.mdx` for the page title.

A language menu appears by itself once there are two languages. A missing word or page shows in English, so you can translate a little at a time.

Links to a `#section` use the heading's words, so a translated heading changes its link. `npm run build` tells you which links to fix.
