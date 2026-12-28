# Docs website

The public docs site. It is built with [Starlight](https://starlight.astro.build/) and published on GitHub Pages.

## Run it on your computer

    npm install
    npm run dev

`npm run build` makes the finished site in `dist/` and checks that every inside link works.

## Change things

- **Product name:** `site.config.mjs`, one line. The pages say "the app", so they don't need edits.
- **Download button:** nothing to edit. Each build reads the project's GitHub releases (`src/releases.ts`) and links the newest installer of each system. The page shows the button for the visitor's own system. While no release has an installer, the page says there is no download yet. After a release, start the "Docs website" workflow; it also runs once a day.
- **Home page:** the words are in `src/content/i18n/en.json`, and the layout is in `src/components/Hero.astro`.
- **Pages:** `src/content/docs/`. The menu order is in `astro.config.mjs`.
- **Links between pages:** use relative links that end in `/`, such as `../engines/`. The site can live at its own domain or in a folder, and only relative links work in both.
- **What works:** put `status: works`, `testing` or `planned` at the top of a page. Update `start/what-works-today.mdx` at the same time.
- **Moving scene:** `src/stage/` draws the console and cartridges behind the home page. The page decides where they stand: `data-console` marks a place for the console and `data-cell` a place for a cartridge. People who ask for less motion, or have no 3D, see the pictures instead.
- **Look:** `src/look/` holds the colors and letters (`look.css`) and the pictures (`art/`). After changing `art/map.jpg`, run `node scripts/cut-pictures.mjs`. The layout is in `src/styles/site.css`. The logo and the browser tab icon are one file, `public/favicon.svg`.

## Add a language

English is at the root of the site. Every other language gets its own folder, such as `/fr/`. For French:

1. In `site.config.mjs`, add `fr: { label: 'Français', lang: 'fr' }` to `languages`. A language written from right to left also needs `dir: 'rtl'`.
2. Copy `src/content/i18n/en.json` to `src/content/i18n/fr.json` and translate the words on the right. They cover the home page, the menu headings and the badges.
3. Translate pages into `src/content/docs/fr/`, with the same file names as the English ones. Start with `index.mdx` for the page title.

A language menu appears by itself once there are two languages. A missing word or page shows in English, so you can translate a little at a time.

Links to a `#section` use the heading's words, so a translated heading changes its link. `npm run build` tells you which links to fix.
