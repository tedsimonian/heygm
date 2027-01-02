import { imageGenerationView, imageGenerationViewSchema } from "@shared/imageGeneration";
import { expect, it } from "vitest";
import { z } from "zod";
import { connectClient } from "../../../tests/helpers/connectionClient";
import { home } from "../../../tests/helpers/connectionHome";
import type { CoreDispatch } from "../dispatcher";

// Pictures on an OpenRouter balance (`openrouter-pictures.md`) add a row the
// same way: a view that lists only `grok-pictures` gets the two rows it knows.
//
// Pictures on a Grok subscription (`grok-pictures.md`): a view from before
// the change reads the Image generation list's row ids as a closed set, so
// it gets the list without its Grok row and still sees the Codex row.

/** The list as a view from before the change reads it. */
const olderList = z.strictObject({
  rows: z.array(z.strictObject({ id: z.enum(["codex"]), allowed: z.boolean() })),
});

it("lists an older view the Image generation list without its Grok row, and a current view with it", async () => {
  const list = imageGenerationView({ grok: false }, () => true);
  const at = await home({
    dispatch: (async (channel) => {
      if (channel === "gm:settings:image-generation:get") return list;
      if (channel === "gm:settings:image-generation:set") return list;
      throw new Error("Unexpected request");
    }) as CoreDispatch,
  });
  const grant = await at.join();
  const older = await connectClient(grant, { changes: [] });
  const current = await connectClient(grant, { changes: ["grok-pictures"] });
  const newest = await connectClient(grant, { changes: ["grok-pictures", "openrouter-pictures"] });
  const asks = [
    ["gm:settings:image-generation:get", []],
    ["gm:settings:image-generation:set", [{ codex: true }]],
  ] as const;
  for (const [channel, args] of asks) {
    const read = await older.invoke(channel, [...args] as never);
    expect(olderList.safeParse(read).success).toBe(true);
    expect(read).toEqual({ rows: [{ id: "codex", allowed: true }] });
    expect(
      imageGenerationViewSchema.parse(await current.invoke(channel, [...args] as never)),
    ).toEqual({
      rows: [
        { id: "codex", allowed: true },
        { id: "grok", allowed: false },
      ],
    });
    expect(
      imageGenerationViewSchema.parse(await newest.invoke(channel, [...args] as never)).rows.at(-1),
    ).toEqual({ id: "openrouter", allowed: false });
  }
  await newest.close();
  await older.close();
  await current.close();
});
