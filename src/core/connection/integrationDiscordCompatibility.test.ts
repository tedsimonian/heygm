import type { IntegrationsView } from "@shared/integrations";
import { expect, it } from "vitest";
import { connectClient } from "../../../tests/helpers/connectionClient";
import { home } from "../../../tests/helpers/connectionHome";
import type { CoreDispatch } from "../dispatcher";

// Discord's kind (`discord-integration`, part 1 of the approved Discord plan):
// a view from before reads the kind list strictly, so it is never answered or
// pushed a Discord row or Discord's chip; a view naming the change reads both.
it("leaves Discord's rows and chip out for a view without the change", async () => {
  const notion = {
    id: "mcp-notion",
    kind: "mcp" as const,
    name: "Notion",
    account: null,
    health: "ok" as const,
    paused: false,
    runs: "https://mcp.notion.com/mcp",
    actions: [],
  };
  const listed: IntegrationsView = {
    integrations: [
      notion,
      {
        id: "discord",
        kind: "discord",
        name: "Discord",
        account: "Harbor Helper",
        health: "ok",
        paused: false,
        actions: [],
        discord: {
          application: "1312154487365537812",
          messageContent: true,
          servers: [{ id: "1290431622385471548", name: "Harbor Studio" }],
        },
      },
    ],
    addable: [
      { kind: "mcp", name: "MCP server" },
      { kind: "discord", name: "Discord" },
    ],
  };
  const at = await home({
    dispatch: (async (channel) => {
      if (channel === "gm:integrations:list") return listed;
      throw new Error("Unexpected request");
    }) as CoreDispatch,
  });
  const grant = await at.join();
  const changes = ["x-integration"];
  const older = await connectClient(grant, { changes });
  const current = await connectClient(grant, { changes: [...changes, "discord-integration"] });
  const asOlder = {
    ...listed,
    integrations: [notion],
    addable: [{ kind: "mcp", name: "MCP server" }],
  };
  expect(await older.invoke("gm:integrations:list", [])).toEqual(asOlder);
  expect(await current.invoke("gm:integrations:list", [])).toEqual(listed);
  at.events.emit("gm:integrations", listed);
  expect((await older.push((push) => push.channel === "gm:integrations")).payload).toEqual(asOlder);
  expect((await current.push((push) => push.channel === "gm:integrations")).payload).toEqual(
    listed,
  );
  await older.close();
  await current.close();
});
