import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { SteamRefusal, steamReviewsSince } from "./steamReviews";

/** Steam's reviews (docs/integrations.md, "Steam reviews"), against a stand-in on this computer. */
type Asked = { path: string; input: Record<string, unknown> };
let close = () => {};
afterEach(() => close());

async function steam(
  answer: (input: Record<string, unknown>) => { status?: number; body: unknown },
) {
  const asked: Asked[] = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "", "http://steam");
    const input = JSON.parse(url.searchParams.get("input_json") ?? "{}");
    asked.push({ path: url.pathname, input });
    const { status = 200, body } = answer(input);
    response.writeHead(status, { "content-type": "application/json" });
    response.end(JSON.stringify(body));
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  close = () => server.close();
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, asked };
}
const review = (id: number, at: number, words = `review ${id}`) => ({
  recommendationid: String(id),
  author: { steamid: `7656119800000${id}`, playtime_at_review: 125 },
  review: words,
  timestamp_created: at,
  voted_up: id % 2 === 0,
});

describe("Steam's reviews", () => {
  it("reads every language's newest reviews back to the last look, oldest first, and names no player", async () => {
    const pages: Record<string, unknown[]> = {
      "*": Array.from({ length: 100 }, (_, i) => review(i + 1, 2_000 - i)),
      next: [review(200, 1_850), review(201, 900)],
    };
    const { base, asked } = await steam(({ cursor }) => ({
      body: { response: { reviews: pages[String(cursor)], cursor: "next" } },
    }));
    const found = await steamReviewsSince(620, 1_000_000, { base });
    expect(asked[0]).toMatchObject({
      path: "/IUserReviewsService/GetAppReviews/v1/",
      input: { appid: 620, filter: 1, languages: ["all"], purchase_type: 1, num_per_page: 100 },
    });
    expect(asked.map(({ input }) => input.cursor)).toEqual(["*", "next"]);
    expect(found).toHaveLength(101);
    expect(found[0]).toMatchObject({ id: "200", at: 1_850_000 });
    expect(found.at(-1)?.words).toBe("(does not recommend it, played 2 hours) review 1");
    expect(JSON.stringify(found.map(({ link }) => link))).not.toContain("7656119");
  });

  it("leaves out an empty review, and says the number Steam refused with", async () => {
    const empty = await steam(() => ({ body: { response: { reviews: [review(1, 5_000, " ")] } } }));
    expect(await steamReviewsSince(620, 0, empty)).toEqual([]);
    close();
    const busy = await steam(() => ({ status: 429, body: {} }));
    await expect(steamReviewsSince(620, 0, busy)).rejects.toEqual(new SteamRefusal(429));
  });
});
