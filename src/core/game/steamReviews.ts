import { z } from "zod";
import type { ToldMessage } from "../integrations/binding";

/**
 * A released game's Steam reviews, read by the app itself
 * (docs/integrations.md, "Steam reviews"): the address is Steam's own and
 * open to anyone, so there is nothing to sign in to and no key to keep.
 */
export const STEAM_API = "https://api.steampowered.com/";

const PER_PAGE = 100;
/** Pages one look reads; the newest come first, so a busier week loses its oldest. */
const PAGES = 10;
const ANSWER_MS = 30_000;
/** Steam's own numbers for the order "recent" and for reviews from every purchase. */
const RECENT = 1;
const EVERY_PURCHASE = 1;

const reviewSchema = z.object({
  recommendationid: z.coerce.string(),
  author: z
    .object({
      steamid: z.coerce.string().optional(),
      playtime_at_review: z.coerce.number().optional(),
      playtime_forever: z.coerce.number().optional(),
    })
    .optional(),
  review: z.string().default(""),
  timestamp_created: z.coerce.number(),
  voted_up: z.boolean().optional(),
});
const pageSchema = z.object({
  reviews: z.array(z.unknown()).default([]),
  cursor: z.string().optional(),
});
const answerSchema = z.object({ response: pageSchema });

/** Steam could not be read; the words are for the person. */
export class SteamRefusal extends Error {
  constructor(readonly status: number) {
    // i18n-exempt: a service's name and a number
    super(`Steam ${status}`);
  }
}

/** The reviews written after `since`, in milliseconds, oldest first. */
export async function steamReviewsSince(
  app: number,
  since: number,
  options: { fetch?: typeof fetch; base?: string } = {},
): Promise<ToldMessage[]> {
  const reach = options.fetch ?? globalThis.fetch;
  const found = new Map<string, ToldMessage>();
  let cursor = "*";
  for (let page = 0; page < PAGES; page += 1) {
    const url = new URL("IUserReviewsService/GetAppReviews/v1/", options.base ?? STEAM_API);
    url.searchParams.set(
      "input_json",
      JSON.stringify({
        appid: app,
        filter: RECENT,
        languages: ["all"],
        purchase_type: EVERY_PURCHASE,
        num_per_page: PER_PAGE,
        cursor,
      }),
    );
    const response = await reach(url, { signal: AbortSignal.timeout(ANSWER_MS) });
    if (!response.ok) throw new SteamRefusal(response.status);
    const answer = answerSchema.parse(await response.json()).response;
    const reviews = answer.reviews.flatMap((raw) => {
      const review = reviewSchema.safeParse(raw);
      return review.success ? [review.data] : [];
    });
    for (const review of reviews) {
      const at = review.timestamp_created * 1000;
      if (at <= since || !review.review.trim()) continue;
      const played = review.author?.playtime_at_review ?? review.author?.playtime_forever;
      // i18n-exempt: served to a model
      const facts = [
        review.voted_up === undefined
          ? ""
          : review.voted_up
            ? "recommends it"
            : "does not recommend it",
        played === undefined ? "" : `played ${Math.round(played / 60)} hours`,
      ].filter(Boolean);
      found.set(review.recommendationid, {
        id: review.recommendationid,
        words: `${facts.length > 0 ? `(${facts.join(", ")}) ` : ""}${review.review}`,
        ...(review.author?.steamid ? { who: review.author.steamid } : {}),
        at,
        // The list and not the review's own page, whose address names the player.
        link: `https://steamcommunity.com/app/${app}/reviews/?browsefilter=mostrecent`,
      });
    }
    const reached = reviews.some((review) => review.timestamp_created * 1000 <= since);
    if (reached || reviews.length < PER_PAGE || !answer.cursor || answer.cursor === cursor) break;
    cursor = answer.cursor;
  }
  return [...found.values()].sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
}
