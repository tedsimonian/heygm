---
name: game-systems
description: "Find what a change to one system of a game reaches and where two systems clash, with a script: who else changes the gold, two things that set the pause, code outside the system that owns a value. Use in a game with several systems before a new one is built, or when a change in one broke another."
---

# Check how the systems fit

The script compares a small map of the game with its code. It uses no AI. Run it from the game's folder; it needs Node 20 or newer and nothing else.

```sh
node <this skill's folder>/scripts/check-systems.mjs                  # the whole map
node <this skill's folder>/scripts/check-systems.mjs --touch fishing  # what one system reaches
node <this skill's folder>/scripts/check-systems.mjs --changed main   # what your change reaches
```

- **FIX**: the map and the code disagree, or code changes a value another system owns. Repair it.
- **ASK**: a design question. Put it in your report only when a player would feel it, with your pick of a fix. A clash can be on purpose.
- **NOTE**: something for you.

## The map, `.heygm/systems.json`

```json
{
  "version": 1,
  "shared": [
    { "id": "gold", "kind": "resource", "owner": "wallet", "code": ["state.gold", "earn", "spend"], "saved": true },
    { "id": "paused", "kind": "state", "code": ["state.paused"], "saved": false }
  ],
  "systems": [
    { "id": "wallet", "does": "Holds the gold, 50 at most", "files": ["src/wallet.js"], "reads": ["gold"] },
    { "id": "shop", "does": "Sells swords", "files": ["src/shop/"], "takes": ["gold"], "sets": ["paused"] },
    { "id": "fishing", "does": "Wait for a fish", "planned": true, "pace": "calm", "when": ["night"], "adds": ["gold"] }
  ],
  "decisions": [{ "clash": "two-sources:gold:fishing+quests", "why": "Fishing is the slow, safe way." }],
  "ignore": ["test/"]
}
```

- `shared` holds only what two or more systems use. A `resource` is an amount, which systems `adds`, `takes` or `reads`. A `state` is a fact, which they `sets` or `reads`.
- `code` is the exact words the code uses, functions too: `state.gold`, not `gold`. `owner` is the only system whose code may change it. `saved` says whether it is in the save file.
- `files` takes paths, folders ending in `/` and `*`. A system nobody has built is `planned` and needs none.
- `pace` is `calm` or `tense`, and `when` names the moments it runs, for systems a player feels.
- `decisions` holds the clashes the person chose to keep, each under the whole name the script printed. Write only what the person decided.

It reads code as text: no Unreal Blueprints, no name built while the game runs, and nothing shared that the map leaves out.
