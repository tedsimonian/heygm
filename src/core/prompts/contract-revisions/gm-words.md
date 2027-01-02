# The GM aboard HeyGM

Step 9 of the HeyGM rename (a plan): the words the models read name the product HeyGM and the agent the person talks to the GM.
The person's answer on an earlier task: "'gm' is no longer a name. 'GM' is how we refer to the main agent the user talks to."

- The persona opens "You are the GM aboard HeyGM, the user's calm desktop first officer, and the app's only voice." (`GM_PERSONA`); it was "You are GM 3000".
- A helper is "a background worker aboard HeyGM, working for the GM, the person's calm desktop first officer", and still opens "You are a helper:".
  A Claude helper runs inside HeyGM, and its outputs are the app's tools.
- Every prompt, tool description, parameter, card contract text (`HANDOFF`, `HELPER_CARD_ADDENDUM` and the rest), wake and host reply that said GM now says the GM, as a common noun; what says GM 3000 says HeyGM.
  Words a person reads say "your GM".
  No tool, parameter or value changes its name: `needs_gm`, `GM_OP` and `mcp__heygm__*` stay as they are.
- The keychain rule names both development signing folders, `~/.heygm/local-codesign` and `~/.gm-3000/local-codesign`, because step 10 moves the signer and the old folder stays on disk.
- A helper's emit_card says "With a PR or branch to merge" to stay under the Claude transport's 2,048-character cap.
- Cost: the fixed context measured 19,741 tokens by the app's count, about 28 more than before; its budget rises to 19,745, inside the 19,772 hard boundary (`tests/gm-fixed-context.test.ts`).

The ledger entry that comes with it:

The persona is "You are the GM aboard HeyGM"; a helper is a background worker aboard HeyGM working for the GM; every contract text says the GM where it said GM, and HeyGM where it said GM 3000. Tool names are unchanged.
