import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assertPhoneReaderShapes } from "../scripts/phone-contract-shapes";

// An earlier task #7: accepting a new contract version must not silently break the native decoders.
const contract = () => JSON.parse(readFileSync("docs/contract.json", "utf8"));
describe("the native reader's published response shapes", () => {
  it("accepts the actual published cards, feed and card-push shapes", () => {
    expect(() => assertPhoneReaderShapes(contract())).not.toThrow();
  });
  it.each([
    ["gm:cards:list", "id"],
    ["gm:cards:list", "title"],
    ["gm:cards:list", "author"],
    ["gm:cards:list", "body"],
    ["gm:cards:list", "actions"],
    ["gm:feed:recent", "kind"],
    ["gm:feed:recent", "text"],
    ["gm:feed:recent", "at"],
  ])("refuses a missing or incompatible %s field %s", (channel, field) => {
    const missing = contract();
    const row = missing.requests[channel].response.items;
    row.required = row.required.filter((key: string) => key !== field);
    expect(() => assertPhoneReaderShapes(missing)).toThrow(`must require ${field}`);
    const changed = contract();
    changed.requests[channel].response.items.properties[field] = { type: "object" };
    expect(() => assertPhoneReaderShapes(changed)).toThrow(`must require ${field}`);
  });
  // Contract evolution cannot silently break Talk or Tasks decoders.
  it.each([
    ["gm:tasks:board", ["properties", "tasks", "items"], "title"],
    ["gm:tasks:detail", [], "key"],
    ["gm:tasks:detail", ["properties", "events", "items"], "text"],
    ["gm:tasks:search", ["items"], "id"],
    ["gm:tasks:helper", ["anyOf", 1], "lines"],
    ["gm:tasks:helper", ["anyOf", 2], "unchanged"],
    ["gm:tasks:helper", ["anyOf", 0], "from"],
    ["gm:tasks:helper", ["anyOf", 0], "base"],
    ["gm:tasks:helper:live", [], "text"],
  ] as const)("refuses an incompatible native work reading in %s", (channel, path, field) => {
    const changed = contract();
    let row = changed.requests[channel].response;
    for (const part of path) row = row[part];
    row.required = row.required.filter((key: string) => key !== field);
    expect(() => assertPhoneReaderShapes(changed)).toThrow(`must require ${field}`);
  });
  // The phone applies the board delta it is pushed, so its decoder's fields stay published.
  it.each([
    [[], "baseSeq"],
    [["properties", "upserts", "items"], "createdAt"],
    [["properties", "links", "properties", "added", "items"], "toId"],
  ] as const)("refuses an incompatible board delta at %j field %s", (path, field) => {
    const changed = contract();
    let row = changed.pushes["gm:tasks:delta"].payload;
    for (const part of path) row = row[part];
    row.required = row.required.filter((key: string) => key !== field);
    expect(() => assertPhoneReaderShapes(changed)).toThrow(`must require ${field}`);
  });
  // An earlier task's live character must keep consuming the real typed conversation state.
  it("refuses a missing or incompatible gm busy event", () => {
    const missing = contract();
    const events = missing.pushes["gm:event"].payload.oneOf;
    missing.pushes["gm:event"].payload.oneOf = events.filter(
      (event: { properties: { type: { const: string } } }) =>
        event.properties.type.const !== "gm_state",
    );
    expect(() => assertPhoneReaderShapes(missing)).toThrow("gm_state must require busy");
    const changed = contract();
    const busy = changed.pushes["gm:event"].payload.oneOf.find(
      (event: { properties: { type: { const: string } } }) =>
        event.properties.type.const === "gm_state",
    );
    busy.properties.busy = { type: "string" };
    expect(() => assertPhoneReaderShapes(changed)).toThrow("gm_state must require busy");
  });
  // The person, "right now it's not even clear what secrets are being requested";
  // the phone's approval names each secret, and two sharing a label differ by environment and reference.
  it.each([
    ["a use's recipient", ["waiting"], "recipient"],
    ["a secret's reference", ["waiting", "secrets"], "ref"],
    ["a secret's label", ["waiting", "secrets"], "label"],
    ["a secret's version", ["waiting", "secrets"], "version"],
    ["a secret's environment", ["waiting", "secrets"], "environment"],
  ] as const)("refuses a phone approval reading without %s", (_name, path, field) => {
    const changed = contract();
    let row = changed.requests["gm:secrets:approvals"].response;
    for (const part of path) row = row.properties[part].items;
    row.required = row.required.filter((key: string) => key !== field);
    expect(() => assertPhoneReaderShapes(changed)).toThrow(`must require ${field}`);
  });
  it("refuses replacing the pushed card rows with a wrapper", () => {
    const changed = contract();
    changed.pushes["gm:cards"].payload = { type: "object" };
    expect(() => assertPhoneReaderShapes(changed)).toThrow("gm:cards must return an array");
  });
});
