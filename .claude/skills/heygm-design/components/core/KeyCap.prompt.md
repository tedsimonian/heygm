Keyboard keys, drawn so nobody mistakes them for letters in a sentence.
```jsx
<KeyCap>Ctrl+Shift+L</KeyCap>
<KeyWords>{m.shellPromptVoice({ key: markKey("right Ctrl") })}</KeyWords>
```
Each key is its own cap: `Ctrl+Shift+L` draws three, side by side, never broken over two lines.
A cap is a raised face on a darker foot: `--bg-3`, a 1 px `--fg-3` border with a 3 px foot, `--radius-s`, `--fg-1` type, 1.75em high and at least as wide.
Shift, Enter, Tab, Backspace, the arrows and the Windows logo carry a small picture; the logo shows on Windows only.
On a Mac the glyphs stay (⌥ ⌘ ⇧ ⎋); on Linux and Windows a key reads in words (readme, "One window on every desktop").
JetBrains Mono inside, at `--text-sm` for both sizes; nothing draws under the type scale.
Never write a key as plain letters in app words: put it through `markKey` and draw the sentence with `KeyWords`.
The key always comes from the installed map or the saved talk key, so the cap follows what the person chose.
A lit cap (`lit`) marks the one key that is pressed and waiting, such as a two-key shortcut's first key in the next-keys hint: an `--accent-dim` fill and an `--accent` border.
