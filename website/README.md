# Docs website

The public docs site. It is built with [Starlight](https://starlight.astro.build/) and published on GitHub Pages.

## Run it on your computer

    npm install
    npm run dev

`npm run build` makes the finished site in `dist/` and checks that every inside link works.

## Change things

- **Product name:** `site.config.mjs`, one line. The pages say "the app", so they don't need edits.
- **Pages:** `src/content/docs/`. The menu order is in `astro.config.mjs`.
- **Links between pages:** use relative links that end in `/`, such as `../engines/`. The site can live at its own domain or in a folder, and only relative links work in both.
- **What works:** put `status: works`, `testing` or `planned` at the top of a page. Update `start/what-works-today.mdx` at the same time.
- **Look:** `src/styles/overworld.css`, and `src/components/Hero.astro` for the home picture.
