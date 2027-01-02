import type { GuidedStore } from "./storeGuides";

/**
 * What a person does in each store to send an update, and to go back from a bad
 * one (docs/game-path.md, "An update in each store"): plain facts read from the
 * stores' own pages, so showing them costs no model. The person presses everything.
 */
export const STORE_UPDATES_AS_OF = "2027-01-02";

/** In the order the person does them; their words are in `StoreUpdates.tsx`. */
export const UPDATE_STEPS = ["try", "send", "notes", "back"] as const;
export type UpdateStepId = (typeof UPDATE_STEPS)[number];

export type UpdateStep = { id: UpdateStepId; page?: string };

const STEAM = "https://partner.steamgames.com/doc";
const EPIC =
  "https://dev.epicgames.com/docs/epic-games-store/publishing-tools/publishing-process/patch-live-builds";
const PLAY = "https://support.google.com/googleplay/android-developer/answer";

/** Epic's public pages say nothing about patch notes, so that step is left out there. */
export const STORE_UPDATES: Record<GuidedStore, readonly UpdateStep[]> = {
  itch: [
    { id: "try" },
    { id: "send", page: "https://itch.io/docs/butler/pushing" },
    { id: "notes", page: "https://itch.io/updates/introducing-devlogs" },
    {
      id: "back",
      page: "https://itch.io/t/238316/build-version-history-can-i-revert-to-a-previous-build",
    },
  ],
  steam: [
    { id: "try", page: `${STEAM}/store/application/builds` },
    { id: "send", page: `${STEAM}/store/application/builds` },
    { id: "notes", page: `${STEAM}/marketing/event_tools/type_patchnotes` },
    { id: "back", page: `${STEAM}/sdk/uploading` },
  ],
  epic: [{ id: "try" }, { id: "send", page: EPIC }, { id: "back", page: EPIC }],
  googlePlay: [
    { id: "try", page: `${PLAY}/9845334` },
    { id: "send", page: `${PLAY}/6346149` },
    { id: "notes", page: `${PLAY}/9859348` },
    { id: "back", page: `${PLAY}/16285429` },
  ],
  website: [{ id: "try" }, { id: "send" }, { id: "notes" }, { id: "back" }],
};
