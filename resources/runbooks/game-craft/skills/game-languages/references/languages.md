# What each language needs

Steam's code is what Steam gives the game when it asks which language the player chose ([list](https://partner.steamgames.com/doc/store/localization/languages)). Plural forms come from [Unicode's rules](https://www.unicode.org/cldr/charts/49/supplemental/language_plural_rules.html), for whole numbers.

| Language | Tag | Steam code | Plural forms | Watch for |
|---|---|---|---|---|
| English | en | english | 2 | |
| Chinese, Simplified | zh-Hans | schinese | 1 | Large font, no spaces between words |
| Chinese, Traditional | zh-Hant | tchinese | 1 | Its own words and font, not a letter swap |
| Japanese | ja | japanese | 1 | Large font, no spaces, line-break rules |
| Korean | ko | koreana | 1 | Large font, break lines at spaces |
| Russian | ru | russian | 3 | Cyrillic letters, longer words |
| Ukrainian | uk | ukrainian | 3 | Cyrillic letters Russian fonts may lack: ґ є і ї |
| Polish | pl | polish | 3 | Letters ą ę ł ż |
| Czech | cs | czech | 3 | Letters ě ř ů |
| German | de | german | 2 | Very long single words |
| French | fr | french | 2 | Zero takes the "one" form, spaces before ! and ? |
| Italian | it | italian | 2 | |
| Spanish, Spain | es | spanish | 2 | Opens with ¿ and ¡ |
| Spanish, Latin America | es-419 | latam | 2 | Its own entry on Steam |
| Portuguese, Brazil | pt-BR | brazilian | 2 | Not the same as Portugal's |
| Turkish | tr | turkish | 2 | Capital of i is İ, so change letter case with the language named |
| Indonesian | id | indonesian | 1 | |
| Vietnamese | vi | vietnamese | 1 | Two marks on one letter need taller lines |
| Thai | th | thai | 1 | No spaces, tall marks, needs a text tool that knows Thai |
| Arabic | ar | arabic | 6 | Right to left, joined letters |
| Hebrew | he | none | 3 | Right to left |

Fractions can need one more form in Russian, Ukrainian, Polish and Czech. French, Italian, Spanish and Portuguese add one for exact millions.

## Right to left

- Mirror the layout: menus, back arrows, progress bars and text alignment.
- Do not mirror the game world, play and pause signs, numbers or a clock.
- Arabic letters change shape and join. If they stand apart, the text tool does not support Arabic. Reversing the letters in code is not a fix.
- Mixed lines such as a name and a score need the engine's bidirectional text support. Test one.

## Fonts

- Check that the font has every letter, and that its license allows shipping it inside a game. Keep its license with the asset records.
- Chinese, Japanese and Korean fonts are often many megabytes. Load one only when its language is on.
- A picture font holds only the letters you put in it. `check-languages.mjs --chars <tag> <files>` prints every letter a language uses.
- The same character is drawn differently in Chinese and Japanese. Use a font made for each.
- Players type names. A cut-down font will lack letters they use, so give the name box a full fallback font.
- The Noto fonts cover almost every script and use the SIL Open Font License.
