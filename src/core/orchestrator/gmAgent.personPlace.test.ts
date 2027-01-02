/**
 * The person_at line on a GM turn (an earlier task Part 1, docs/devices.md
 * "Where the person is"): names which computer or phone the person wrote or
 * clicked from while another computer or phone is paired, and stays absent
 * with one computer or on operational turns.
 */

import { HOME } from "@shared/deviceNames";
import { describe, expect, it, vi } from "vitest";
import { decodeContext, drained, fakeClockEachTest, setup } from "../../../tests/helpers/gmHarness";
import { asAView } from "../askedFromAView";
import { PersonPlaces } from "../devices/personPlaces";

// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeClockEachTest();

describe("the person_at line on a GM turn", () => {
  it("names a controlling computer and points window settings there via app_change computer", async () => {
    const { agent, session } = setup();
    void agent.converse({
      text: "write me rain music",
      personPlace: { kind: "computer", id: "device-studio", name: "Studio" },
    });
    await drained(session, 1);
    expect(decodeContext(session.prompts[0] as string).person_at).toBe(
      "Studio - the user wrote or clicked from that computer's window. A window's own setting (window true in app_state) goes to Studio via app_change computer unless their words name another computer",
    );
  });

  it("names this computer when the person wrote from the home window", async () => {
    const { agent, session } = setup();
    void agent.converse({
      text: "switch to light theme",
      personPlace: { kind: "home", name: "Sam's MacBook Pro" },
    });
    await drained(session, 1);
    expect(decodeContext(session.prompts[0] as string).person_at).toBe(
      `Sam's MacBook Pro, ${HOME.the} - the user wrote or clicked from the window here on this computer. Omit app_change computer for a window's own setting unless their words name another computer`,
    );
  });

  it("names a phone, says window settings belong to a computer, and includes the last computer with age", async () => {
    const { agent, session } = setup();
    const now = Date.now();
    void agent.converse({
      text: "turn on rain music",
      personPlace: {
        kind: "phone",
        name: "Sam's iPhone",
        lastComputer: {
          kind: "computer",
          id: "device-studio",
          name: "Studio",
          at: now - 3 * 60_000,
        },
      },
    });
    await drained(session, 1);
    expect(decodeContext(session.prompts[0] as string).person_at).toBe(
      "Sam's iPhone, a phone - window settings belong to a computer, not a phone. The computer whose window they last used was Studio, 3m ago",
    );
  });

  it("omits the last-computer phrase for a phone with no prior computer input", async () => {
    const { agent, session } = setup();
    void agent.converse({
      text: "turn on rain music",
      personPlace: { kind: "phone", name: "Sam's iPhone" },
    });
    await drained(session, 1);
    expect(decodeContext(session.prompts[0] as string).person_at).toBe(
      "Sam's iPhone, a phone - window settings belong to a computer, not a phone",
    );
  });

  it("omits person_at when no other computer or phone is paired", async () => {
    const { agent, session } = setup();
    void agent.converse({ text: "switch to light theme" });
    await drained(session, 1);
    expect(decodeContext(session.prompts[0] as string).person_at).toBeUndefined();
  });

  it("preserves person_at across a card reply and a card choice from a controlling computer", async () => {
    const studio = { id: "device-studio", name: "Studio", system: "macos" as const };
    const places = new PersonPlaces({
      devices: () => [studio],
      homeName: () => "Sam's MacBook Pro",
      now: () => Date.now(),
    });
    const f = setup({ personPlaces: places });
    f.supervisor.addGmCard({
      title: "Pick a theme",
      body: "<p>Light or dark.</p>",
      actions: [
        { id: "light", label: "Light", default: true },
        { id: "dark", label: "Dark" },
      ],
    });
    const cardId = f.supervisor.cards.snapshot()[0]?.id ?? "";

    // Reply under the GM's card from Studio.
    asAView(
      () =>
        places.during(() =>
          f.supervisor.cardActions.replyFromView(cardId, "make it warm light", undefined, null),
        ),
      { view: studio.id },
    );
    await drained(f.session, 1);
    expect(decodeContext(f.session.prompts[0] as string).person_at).toContain(
      "Studio - the user wrote or clicked from that computer's window.",
    );
    f.session.emitTurnEnd("Updated.");
    f.session.resolveNextPrompt();
    await vi.waitFor(() => expect(f.agent.isBusy()).toBe(false));

    // Choice on the GM's card from Studio (drained through the inbox lane).
    asAView(() => places.during(() => f.supervisor.cardActions.act(cardId, "light")), {
      view: studio.id,
    });
    await drained(f.session, 2);
    expect(decodeContext(f.session.prompts[1] as string).person_at).toContain(
      "Studio - the user wrote or clicked from that computer's window.",
    );
  });
});
