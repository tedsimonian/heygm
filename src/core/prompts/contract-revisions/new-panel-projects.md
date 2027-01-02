# A panel built for named projects shows only in them

The person asked that a panel can belong to some projects, so the project filter at the top of the window shows only the related panels, and approved a plan whose question "should the GM set a panel built about one project to that project?" they answered "Yes, set it when your words name the project".
The panel action's line (its one home, `src/shared/panelActions.ts`) gains one sentence: a new panel's build asks the GM for the projects the person's words named once it is placed, and the GM sets exactly those, never ones read from what the panel shows.
The builder's side lives in the personal workspace's `personal-panel` skill, which helpers read, not in the contract: the helper puts the panel's id, the projects and the person's words in its report's `needs_gm`, and its outcome note says where the panel shows and that Projects on its row in Settings → Panels changes it.
The line is read through the app actions' lines, which the fixed context does not count, and grows by about 35 tokens.

## Served sentences

`node scripts/served-sentences.ts` lists no removed or altered sentence for the GM or a helper: the panel line is read through the app actions' lines, which its budget text does not count.
Read by hand, the line keeps every sentence it had, and one sentence is added after the projects sentence: "A new panel's build asks you for the projects the person's words named once it is placed: set exactly those, never ones read from what the panel shows."
