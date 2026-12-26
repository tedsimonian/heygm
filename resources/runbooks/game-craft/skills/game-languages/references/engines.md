# Languages in each engine

Read only your engine's part. Written from official pages on 2026-12-26 and **not run** unless it says so. Check the version the project uses.

## Godot
- Built in: `tr("menu.start")`, and `tr_n()` for plurals. Labels and buttons translate their text by themselves, except plurals ([guide](https://docs.godotengine.org/en/stable/tutorials/i18n/internationalizing_games.html)).
- Files: CSV or PO. In CSV, `?context` tells two same words apart, and `?plural` with `?pluralrule` works from 4.6. Add the files in Project Settings, Localization.
- Test: `godot --language ja`. Made-up language: `internationalization/pseudolocalization/use_pseudolocalization`, and `fake_bidi` for right to left.
- Fonts: add fallback fonts in the font's import settings. For Thai, Chinese and Japanese line breaks, turn on `internationalization/locale/include_text_server_data` (about 4 MB).

## Unity
- Unity 6.7 has localization built in. Older versions use the `com.unity.localization` package, which also adds a made-up language and Google Sheets. Do not mix both without its upgrade tool ([guide](https://docs.unity.com/en-us/engine/6000.7/manual/localization)).
- Keep words in table collections. Show them with a `LocalizedString`, a UI Toolkit binding or the Localize String Event component. Smart Strings do plurals.
- Files: CSV or XLIFF, from Window, Localization, Resource Tables.
- Fonts: give each text font a fallback for each script. Check Arabic in the text system the project uses before promising it.

## Unreal
- Use `FText` for every word a player sees, never `FString`. Use `LOCTEXT`, `NSLOCTEXT` or a String Table. Plurals: `{Count}|plural(one=coin,other=coins)` ([guide](https://dev.epicgames.com/documentation/en-us/unreal-engine/text-localization-in-unreal-engine)).
- Tools, Localization Dashboard: gather, export PO, translate, import, compile. A new target needs a loading policy or it will not load.
- Give Data Table rows steady keys, or each import makes new ones.

## GameMaker
- No built-in language system found. Keep one JSON file per language in Included Files, read it with `json_parse`, and fetch words through one function. Write plural rules per language there.
- Fonts: a font asset holds only the ranges you add. `font_add` loads a font file while running, but not on HTML5.
- Test Arabic and Thai drawing on the first day. We found no promise of joined letters in the manual.

## Defold
- Keep one JSON file per language under `Custom Resources` and read it with `sys.load_resource` and `json.decode`. Plurals are your own code.
- Right to left and large fonts: follow the [official example](https://defold.com/examples/gui/localization). It needs `Font`, `Runtime Generation` and the full font layout system in the app manifest.

## GDevelop
- No built-in system found. Load one JSON file per language into a structure variable and set each text from it. Use a font file that has the letters.

## Construct 3
- Built in: the **Internationalization** object. `Lookup("menu.start")`, `LookupPlural("coins", count)`, actions **Set locale** and **Load from JSON** ([manual](https://www.construct.net/en/animation-software/manual/plugin-reference/internationalization)).
- A file looks like `{"locale": "en-US", "strings": {"hello": "Hello {0}"}}`. The checker reads this shape.
- Sprite fonts hold only the letters in their picture. Use the normal Text object for large scripts.

## RPG Maker MZ
- No built-in system found. Text sits in events and the database, so a plugin has to swap it as it is drawn. Compare a few on their page: file type, database support, price and license. Ask before buying.
- Choose the plugin before writing many events. Set the fonts in the System 2 tab.

## Ren'Py
- Built in, and very good. `renpy.sh <game> translate japanese` makes `game/tl/japanese/`. Run it again after script changes: it adds new lines and keeps old ones. `--count` shows what is missing ([translation](https://www.renpy.org/doc/html/translation.html)).
- Mark other words with `_("...")`. Put `Language("japanese")` and `Language(None)` buttons in the preferences screen.
- Fonts: `translate japanese style default:` with a `font`. Line breaks: the `language` text style. Right to left: `config.rtl = True` on Ren'Py 8.

## Twine
- For a long story, one story file per language with the same passage names is simplest. Compare the passage lists with a small script.
- For a short one in SugarCube, keep words in `setup.words[lang]` and print by name. SugarCube's own buttons are translated through its `l10nStrings`.

## Phaser
- No language system in the engine. Use one JSON file per language and `Intl.PluralRules`, or i18next for a large game.
- Load the font first with `this.load.font`. Use `rtl: true` for Arabic and Hebrew, and `wordWrap: { width, useAdvancedWrap: true }` for Chinese and Japanese. BitmapText does not wrap text without spaces.

## PlayCanvas
- Built in: `app.i18n`. Set a text element's `key`, and use `app.i18n.getPluralText(key, count)` from a script. Set `app.i18n.locale` yourself; it does not follow the browser. Give a font one version per locale ([manual](https://developer.playcanvas.com/user-manual/user-interface/localization/)).
- Its text does not join Arabic letters or run right to left by itself. Use its tutorial script, or HTML on top.

## Babylon.js, Three.js or no engine
- Put menus and talk in HTML over the game. The browser gives every script, right to left and line breaks for free. Set `lang` and `dir` on the page.
- One JSON file per language. Plurals: `new Intl.PluralRules(tag).select(n)`. Numbers and dates: `Intl`.
- **Run on Linux in Chromium, 2026-12-26:** a tiny page in English, Japanese, Russian and Arabic, with the checker.

## MonoGame
- Use .NET resource files (`.resx`), one per language, and `CultureInfo`. Plurals are your own code.
- A SpriteFont holds only the letter ranges you list. For large scripts use a library that draws from a font file, and check that it joins Arabic.

## LÖVE
- One Lua table or JSON file per language and one function to fetch words. Load a font file per script and add others with `font:setFallbacks`.
- Test Arabic and Thai on the first day.

## Bevy
- No built-in system found. Look at the Fluent format (`.ftl`), which handles plurals, and check that the crate supports the project's Bevy version.

## Any other engine
Answer these in `game/engine.md`, with a page or a file for each:
1. Does it have its own language system? Which files does it read?
2. How does it pick plural forms?
3. Can it draw Chinese, joined Arabic and Thai? Prove it with one real picture.
4. How does it load a font for one language only?
5. How do you start the game in a chosen language for a test?

If it has no system, use one JSON file per language, one function that fetches a message by name, and the checker.
