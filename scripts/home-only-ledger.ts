import type { Reason } from "./second-copies.ts";

export const PARTS = [
  "prompts-reach-you",
] as const;

type Entry = { count: number } & (
  | { kind: "window" | "tool" }
  | { kind: "opens"; part: (typeof PARTS)[number] }
  | { kind: Reason; why: string }
);
export type Ledger = Record<string, Entry[]>;

const windowOnly: Entry[] = [{ count: 1, kind: "window" }];
const tool: Entry[] = [{ count: 1, kind: "tool" }];
const observe: Entry[] = [
  { count: 1, kind: "owns", why: "Observe transcripts stay on the computer that made them." },
];
const policy: Entry[] = [
  {
    count: 1,
    kind: "owns",
    why: "The organization's policy requires the person on the computer running the command.",
  },
];
const olderHandover: Entry[] = [
  {
    count: 1,
    kind: "older",
    why: "A pairing without move-from-a-view still needs the original window for moves, copies and choosing one GM.",
  },
];

export const LEDGER: Ledger = {
  "gm:observe:enabled": observe,
  "gm:observe:sessions": observe,
  "gm:observe:detail": observe,
  "gm:observe:live": observe,
  "gm:devices:home-at": windowOnly,
  "gm:devices:home-at-cancel": windowOnly,
  "gm:standby:saved-addresses": windowOnly,
  "gm:devices:link-at": windowOnly,
  "gm:own-window:here": windowOnly,
  "gm:own-window:answer": windowOnly,
  "gm:own-window:focused": windowOnly,
  "gm:own-window:secret-copy": windowOnly,
  // Each desktop answers these through its own shell, never the other computer's core.
  "gm:settings:dictation:get": windowOnly,
  "gm:settings:dictation:set": windowOnly,
  "gm:voice:status": windowOnly,
  "gm:voice:ensure-model": windowOnly,
  "gm:voice:primed": windowOnly,
  "gm:settings:keys:get": windowOnly,
  "gm:settings:keys:set": windowOnly,
  "gm:runbooks:folder": windowOnly,
  "gm:update:hold": windowOnly,
  "gm:local-yes:get": policy,
  "gm:local-yes:answer": policy,
  "gm:local-yes:end": policy,
  "gm:secrets:rehearse": tool,
  "gm:settings:show": tool,
  "gm:settings:own-list:set": windowOnly,
  "gm:settings:appearance:set": windowOnly,
  "gm:settings:layout:set": windowOnly,
  "gm:accounts:allowance-reader-offers": tool,
  "gm:accounts:allowance-reader-offer": tool,
  "gm:spent-starts": tool,
  "gm:spent-starts:answer": tool,
  "gm:repos:offer-folder": windowOnly,
  "gm:game:add-picture": windowOnly,
  "gm:game:look": windowOnly,
  "gm:game:look-art": windowOnly,
  "gm:game:play": windowOnly,
  "gm:game:playable": windowOnly,
  // A Mac asks for its screen permission on its own screen.
  "gm:game:allow-pictures": windowOnly,
  "gm:tasks:show": tool,
  "gm:update:status": windowOnly,
  "gm:update:check": windowOnly,
  "gm:update:channel": windowOnly,
  "gm:update:open-release": windowOnly,
  "gm:update:install": windowOnly,
  "gm:update:password-free-off": windowOnly,
  "gm:update:later": windowOnly,
  "gm:release-notes:list": windowOnly,
  "gm:release-notes:show": windowOnly,
  "gm:presence:get": windowOnly,
  "gm:presence:set": windowOnly,
  "gm:app:reset-prepare": windowOnly,

  "arrival:home-move": olderHandover,
  "arrival:keep-home": olderHandover,
  "arrival:secrets-page": [
    {
      count: 1,
      kind: "older",
      why: "A pairing without secrets-from-a-view cannot open a Secrets page from this window.",
    },
  ],

  "settings/DevicesTabView.tsx": [
    ...olderHandover,
    { count: 5, kind: "window" },
  ],
  "settings/ownComputerNames.ts": [{ count: 2, kind: "window" }],
};
