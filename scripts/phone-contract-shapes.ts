/** An earlier task #7: a protocol version is usable only while the native reader can decode its responses. */
type Schema = {
  type?: string;
  const?: unknown;
  items?: Schema;
  properties?: Record<string, Schema>;
  required?: string[];
  anyOf?: Schema[];
  oneOf?: Schema[];
};
type ReaderContract = {
  requests: Record<string, { response: Schema }>;
  pushes: Record<string, { payload: Schema }>;
};

export function assertPhoneReaderShapes(contract: ReaderContract): void {
  const cards = { id: "string", title: "string", author: "string", body: "string", actions: "array" };
  const feed = { kind: "string", text: "string", at: "number" };
  const requireRows = (name: string, schema: Schema | undefined, fields: Record<string, string>) => {
    if (schema?.type !== "array" || schema.items?.type !== "object")
      throw new Error(`${name} must return an array of objects for the phone`);
    const row = schema.items;
    for (const [field, type] of Object.entries(fields)) {
      if (!row.required?.includes(field) || row.properties?.[field]?.type !== type)
        throw new Error(`${name} must require ${field}: ${type} for the phone decoder`);
    }
  };
  requireRows("gm:cards:list", contract.requests["gm:cards:list"]?.response, cards);
  requireRows("gm:feed:recent", contract.requests["gm:feed:recent"]?.response, feed);
  requireRows("gm:cards", contract.pushes["gm:cards"]?.payload, cards);

  // Every required native field is guarded at the published boundary.
  const object = (schema: Schema | undefined): Schema | undefined =>
    schema?.type === "object" ? schema : schema?.anyOf?.find((part) => part.type === "object");
  const requireFields = (name: string, schema: Schema | undefined, fields: Record<string, string>) => {
    const row = object(schema);
    for (const [field, type] of Object.entries(fields)) {
      if (!row?.required?.includes(field) || row.properties?.[field]?.type !== type)
        throw new Error(`${name} must require ${field}: ${type} for the phone decoder`);
    }
  };
  const task = { id: "string", key: "string", projectId: "string", kind: "string", title: "string", status: "string", createdAt: "number", blockedBy: "array" };
  for (const [name, schema] of [
    ["gm:tasks:board", contract.requests["gm:tasks:board"]?.response],
    ["gm:tasks", contract.pushes["gm:tasks"]?.payload],
  ] as const) {
    requireFields(name, schema, { seq: "number", tasks: "array", projects: "array" });
    requireRows(name, schema?.properties?.tasks, task);
    requireRows(`${name} projects`, schema?.properties?.projects, { id: "string", name: "string" });
  }
  // The phone folds a board delta onto the board it holds rather than re-reading the whole board.
  const delta = contract.pushes["gm:tasks:delta"]?.payload;
  requireFields("gm:tasks:delta", delta, { baseSeq: "number", seq: "number", upserts: "array", removed: "array", projects: "array", links: "object" });
  requireRows("gm:tasks:delta upserts", delta?.properties?.upserts, task);
  requireRows("gm:tasks:delta projects", delta?.properties?.projects, { id: "string", name: "string" });
  for (const side of ["added", "removed"]) {
    requireRows(`gm:tasks:delta links ${side}`, delta?.properties?.links?.properties?.[side], { fromId: "string", toId: "string", type: "string" });
  }
  requireRows("gm:tasks:search", contract.requests["gm:tasks:search"]?.response, task);
  const detail = contract.requests["gm:tasks:detail"]?.response;
  requireFields("gm:tasks:detail", detail, task);
  requireRows("task events", detail?.properties?.events, { id: "number", at: "number", actor: "string", kind: "string", text: "string" });
  // The character follows the GM's real busy event, never task or socket traffic.
  const event = contract.pushes["gm:event"]?.payload;
  const busy = (event?.anyOf ?? event?.oneOf)?.find((part) => part.properties?.type?.const === "gm_state");
  requireFields("gm_state", busy, { busy: "boolean" });
  requireFields("gm:conversation:state", contract.requests["gm:conversation:state"]?.response, { busy: "boolean" });
  const firstRun = object(contract.requests["gm:app:first-run"]?.response);
  requireFields("gm:app:first-run", firstRun, { gateOpen: "boolean" });
  const nullableNumber = (schema: Schema | undefined) =>
    schema?.anyOf?.some((part) => part.type === "number") && schema.anyOf.some((part) => part.type === "null");
  if (!firstRun?.required?.includes("firstTurnAt") || !nullableNumber(firstRun.properties?.firstTurnAt))
    throw new Error("gm:app:first-run must require firstTurnAt: number | null for the phone decoder");
  if (firstRun.properties?.greetingState?.type !== "string")
    throw new Error("gm:app:first-run must expose greetingState: string for the phone decoder");
  requireRows("gm:computers:presence", contract.requests["gm:computers:presence"]?.response, { id: "string", name: "string" });
  requireRows("gm:computers:presence push", contract.pushes["gm:computers:presence"]?.payload, { id: "string", name: "string" });
  const last = object(contract.requests["gm:conversation:last-turn"]?.response);
  requireFields("last turn", last, { you: "string" });
  requireFields("last reply", last?.properties?.reply, { text: "string" });
  // The phone's strip and Conversation read the computer's paged conversation.
  const page = contract.requests["gm:conversation:thread"]?.response;
  requireFields("gm:conversation:thread", page, { rounds: "array", more: "boolean" });
  const round = page?.properties?.rounds?.items;
  for (const variant of round?.anyOf ?? round?.oneOf ?? [round]) {
    requireFields("conversation round", variant, { id: "string", at: "number", kind: "string" });
    if (variant?.properties?.card)
      requireFields("conversation card", variant.properties.card, { id: "string", title: "string", presentation: "string" });
  }
  // The answer is the whole transcript, or, to a read naming the revision it holds, that it still stands or the
  // lines from the first one that moved.
  const studioAnswers = contract.requests["gm:tasks:helper"]?.response;
  const studio =
    studioAnswers?.anyOf?.find((part) => part.properties?.lines && !part.properties?.from) ?? object(studioAnswers);
  requireFields("helper", studio, { taskId: "string", earlier: "integer", lines: "array", revision: "string" });
  const held = studioAnswers?.anyOf?.find((part) => part.properties?.unchanged);
  requireFields("helper held", held, { revision: "string", unchanged: "boolean" });
  const tail = studioAnswers?.anyOf?.find((part) => part.properties?.from);
  requireFields("helper tail", tail, {
    taskId: "string",
    base: "string",
    earlier: "integer",
    from: "integer",
    lines: "array",
    revision: "string",
  });
  for (const answer of [studio, tail]) {
    const line = answer?.properties?.lines?.items;
    for (const variant of line?.anyOf ?? line?.oneOf ?? [line]) requireFields("studio line", variant, { id: "string", kind: "string" });
  }
  requireFields("live helper", contract.requests["gm:tasks:helper:live"]?.response, { text: "string" });
  requireFields("studio result", contract.requests["gm:tasks:helper:result"]?.response, { text: "string", cut: "integer" });
  // The phone's approval names each requested secret by its label, environment, reference and version.
  const approvals = contract.requests["gm:secrets:approvals"]?.response;
  requireFields("gm:secrets:approvals", approvals, { availability: "string", offered: "boolean", waiting: "array" });
  const use = { request: "string", digest: "string", expires: "number", reason: "string", recipient: "string", secrets: "array", facts: "array" };
  requireRows("waiting uses", approvals?.properties?.waiting, use);
  requireRows("requested secrets", approvals?.properties?.waiting?.items?.properties?.secrets, { ref: "string", label: "string", version: "number", environment: "string" });
  requireRows("use facts", approvals?.properties?.waiting?.items?.properties?.facts, { name: "string", value: "string" });
}
