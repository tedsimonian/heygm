import { z } from "zod";
import { STORES } from "./answers";

/**
 * What a person does in each store to put a game there (docs/game-path.md,
 * "The store steps"): plain facts read from the stores' own pages, so showing
 * them costs no model. The person presses everything; the app only links.
 */
export const STORE_GUIDES_AS_OF = "2026-12-28";

/** Every step a store may ask for; its words are in `gameWords.ts`. */
export const STORE_STEPS = [
  "account",
  "fee",
  "forms",
  "page",
  "questions",
  "soon",
  "upload",
  "testers",
  "check",
  "publish",
  "download",
] as const;
export type StoreStepId = (typeof STORE_STEPS)[number];

/** The stores with a guide. Each console maker shows its steps only to people it has accepted. */
export const GUIDED_STORES = ["itch", "steam", "epic", "googlePlay", "website"] as const;
export type GuidedStore = (typeof GUIDED_STORES)[number];
export const hasGuide = (store: (typeof STORES)[number]): store is GuidedStore =>
  (GUIDED_STORES as readonly string[]).includes(store);

export type StoreStep = { id: StoreStepId; page?: string };
type StoreGuide = {
  /** Where the store says what it keeps of a sale; a person's own website has no store. */
  cut?: string;
  /** The store shows its terms only after a sign-in, so `cut` is a news report and the screen says so. */
  cutFromNews?: true;
  steps: readonly StoreStep[];
};

const ITCH = "https://itch.io/docs/creators";
const STEAM = "https://partner.steamgames.com/doc";
const EPIC = "https://dev.epicgames.com/docs/epic-games-store/get-started/get-started-steps";
const PLAY = "https://support.google.com/googleplay/android-developer/answer";

export const STORE_GUIDES: Record<GuidedStore, StoreGuide> = {
  itch: {
    cut: `${ITCH}/payments`,
    steps: [
      { id: "account", page: "https://itch.io/developers" },
      { id: "page", page: `${ITCH}/getting-started` },
      { id: "forms", page: `${ITCH}/payments` },
      { id: "questions", page: `${ITCH}/quality-guidelines` },
      { id: "upload", page: `${ITCH}/html5` },
      { id: "publish", page: `${ITCH}/getting-started` },
      { id: "download" },
    ],
  },
  steam: {
    cut: "https://techcrunch.com/?p=1753729",
    cutFromNews: true,
    steps: [
      { id: "account", page: "https://partner.steamgames.com/steamdirect" },
      { id: "fee", page: `${STEAM}/gettingstarted/appfee` },
      { id: "forms", page: `${STEAM}/gettingstarted/onboarding` },
      { id: "page", page: `${STEAM}/store/assets/standard` },
      { id: "questions", page: `${STEAM}/gettingstarted/contentsurvey` },
      { id: "soon", page: `${STEAM}/store/coming_soon` },
      { id: "upload", page: `${STEAM}/store/releasing` },
      { id: "check", page: `${STEAM}/store/releasing` },
      { id: "publish", page: `${STEAM}/store/releasing` },
      { id: "download" },
    ],
  },
  epic: {
    cut: "https://store.epicgames.com/distribution",
    steps: [
      { id: "account", page: `${EPIC}/onboarding` },
      { id: "fee", page: `${EPIC}/onboarding` },
      { id: "forms", page: `${EPIC}/onboarding` },
      { id: "page", page: `${EPIC}/before-you-begin` },
      { id: "questions", page: `${EPIC}/before-you-begin` },
      { id: "upload", page: `${EPIC}/finalize-and-test-configurations` },
      { id: "check", page: `${EPIC}/submit-for-final-review` },
      { id: "publish", page: `${EPIC}/release-your-product` },
      { id: "download" },
    ],
  },
  googlePlay: {
    cut: `${PLAY}/16954621`,
    steps: [
      { id: "account", page: `${PLAY}/6112435` },
      { id: "fee", page: `${PLAY}/6112435` },
      { id: "forms", page: `${PLAY}/13628312` },
      { id: "page", page: `${PLAY}/9866151` },
      { id: "questions", page: `${PLAY}/9859655` },
      { id: "upload", page: `${PLAY}/9859348` },
      { id: "testers", page: `${PLAY}/14151465` },
      { id: "check", page: `${PLAY}/9859751` },
      { id: "publish", page: `${PLAY}/9859751` },
      { id: "download" },
    ],
  },
  website: { steps: [{ id: "upload" }, { id: "publish" }, { id: "download" }] },
};

const storeSchema = z.enum(STORES);
const stepSchema = z.enum(STORE_STEPS);
export const storeStepsSchema = z.partialRecord(
  storeSchema,
  z.array(stepSchema).max(STORE_STEPS.length),
);
export type StoreSteps = z.infer<typeof storeStepsSchema>;
export const storeStepChangeSchema = z.strictObject({
  store: storeSchema,
  step: stepSchema,
  done: z.boolean(),
});

export function changeStoreSteps(
  before: StoreSteps,
  { store, step, done }: z.infer<typeof storeStepChangeSchema>,
): StoreSteps {
  const now = before[store] ?? [];
  return {
    ...before,
    [store]: STORE_STEPS.filter((id) => (id === step ? done : now.includes(id))),
  };
}

/** A new part of the game is uploaded and tried again; the account, the fee and the page stay done. */
const EACH_RELEASE: readonly StoreStepId[] = ["upload", "check", "publish", "download"];
export const nextRelease = (before: StoreSteps): StoreSteps =>
  Object.fromEntries(
    Object.entries(before).map(([store, done]) => [
      store,
      done.filter((id) => !EACH_RELEASE.includes(id)),
    ]),
  );
