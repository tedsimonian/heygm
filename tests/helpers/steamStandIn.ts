import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * Steam's open reviews address (docs/integrations.md, "Steam reviews"), in
 * the shape Steam's Web API page gives for `GetAppReviews`: newest first,
 * every value of one app.
 */
export async function serveSteam(
  app: number,
  reviews: { by: string; words: string; up: boolean }[],
) {
  const now = Math.floor(Date.now() / 1000);
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? "", "http://steam");
    const input = JSON.parse(url.searchParams.get("input_json") ?? "{}") as { appid?: number };
    const found = url.pathname === "/IUserReviewsService/GetAppReviews/v1/" && input.appid === app;
    response.writeHead(found ? 200 : 404, { "content-type": "application/json" });
    response.end(
      JSON.stringify({
        response: {
          reviews: found
            ? reviews.map(({ by, words, up }, at) => ({
                recommendationid: String(9_000 + at),
                author: { steamid: by, playtime_at_review: 90 + at * 45 },
                review: words,
                timestamp_created: now - 3_600 * (at + 1),
                voted_up: up,
              }))
            : [],
          cursor: "*",
        },
      }),
    );
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    close: () => new Promise<void>((done) => void server.close(() => done())),
  };
}
