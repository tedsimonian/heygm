import { AsyncLocalStorage } from "node:async_hooks";
import type { ActionActor } from "@shared/actions";
import { HOME } from "@shared/deviceNames";
import { type DeviceView, isPhone } from "@shared/devices";
import type { CoreInvokeChannel } from "@shared/ipc";
import { askingView } from "../askedFromAView";
import type { FileReferenceComputer } from "../attachments";
import { LOCAL_MACHINE_ID } from "../session/session";

/**
 * The person's own input: a message, a Suggest tags press, a card's choice,
 * close or Got it, a reply under a card, and a line in the Helper tab. Each is kept as the
 * person's latest input, with the computer or phone it came from.
 */
const PERSON_INPUT_CHANNELS = new Set<CoreInvokeChannel>([
  "gm:converse",
  "gm:cards:act",
  "gm:cards:close",
  "gm:cards:note-done",
  "gm:cards:reply",
  "gm:projects:suggest-tags",
  "gm:task:steer",
]);

export function isPersonInput(
  channel: CoreInvokeChannel,
  actor: ActionActor | { kind: "device" } | undefined,
): boolean {
  return PERSON_INPUT_CHANNELS.has(channel) && (actor ?? { kind: "person" }).kind === "person";
}

/**
 * Where the person is (docs/devices.md, "Where the person is"): the
 * computer or phone whose window sent the person's input. The window on
 * the GM's own computer asks as the person with no device; a
 * paired view asks naming its device (docs/connection.md, "Requests"), so
 * the place is a typed fact the connection proved, never a guess.
 *
 * It is named only while the person has another computer or phone paired:
 * with one computer there is nowhere else to be.
 */
export type PersonPlace = {
  /** The place in a helper's words, as its prompt names the person's computers. */
  words: string;
  /** When the person's input came from it, in milliseconds since the epoch. */
  at: number;
};

/** The computer whose window the person last used, kept in memory for phone turns. */
export type LastComputerPlace =
  | { kind: "home"; name?: string; at: number }
  | { kind: "computer"; id: string; name: string; at: number };

/**
 * The computer or phone whose window sent one person input to the GM
 * (docs/devices.md, "Where the person is"): read at dispatch from the
 * connection's typed fact and kept with the input so parked or choice turns
 * still know where they came from.
 */
export type PersonInputPlace =
  | { kind: "home"; name?: string }
  | { kind: "computer"; id: string; name: string }
  | { kind: "phone"; name: string; lastComputer?: LastComputerPlace };

/** What the studio reads of where the person is (`StudioSupervisorOptions.personPlaces`). */
export type PersonPlaceReads = {
  /** Where the person input running now came from; undefined outside one, or with one computer. */
  inputFrom(): string | undefined;
  /** The person's latest input and where it came from; undefined before any, or with one computer. */
  latest(): PersonPlace | undefined;
  /** The structured place of the person input running now; undefined outside one, or with one computer. */
  place(): PersonInputPlace | undefined;
  /** The authenticated computer that sent the active request, for stamping referenced files (home or paired device). */
  sourceComputer?(): FileReferenceComputer;
};

type ActivePlace = {
  words: string | undefined;
  place: PersonInputPlace | undefined;
};

export class PersonPlaces implements PersonPlaceReads {
  private readonly input = new AsyncLocalStorage<ActivePlace>();
  private last: PersonPlace | undefined;
  private lastComputer: LastComputerPlace | undefined;

  constructor(
    private readonly options: {
      /** Every paired device: computers, Macs that control this one, phones. */
      devices: () => readonly Pick<DeviceView, "id" | "name" | "system">[];
      /**
       * The GM's own computer's name, as every place names it: the one
       * the person chose, or its own; undefined when neither could be read.
       */
      homeName?: () => string | undefined;
      now: () => number;
      /**
       * The person's input came from a paired phone or iPad, which each
       * window's program hears (`gm:window:person-on-phone`, docs/phone-push.md).
       */
      onPhone?: () => void;
    },
  ) {}

  /**
   * Runs the person's input - a message, a card's choice or close, a reply,
   * a line in the Helper tab - so whatever it steers can name where it
   * came from, and keeps it as the person's latest input.
   */
  during<T>(work: () => T): T {
    const now = this.options.now();
    const active = this.resolveCurrent(now);
    if (active.words !== undefined) this.last = { words: active.words, at: now };
    if (active.phone) this.options.onPhone?.();
    return this.input.run({ words: active.words, place: active.place }, work);
  }

  /**
   * Whether the request running now came from a paired phone or iPad, whose
   * project filter is its own (docs/project-focus.md, "The GM").
   */
  fromPhone(): boolean {
    const view = askingView();
    if (view === undefined) return false;
    const device = this.options.devices().find((each) => each.id === view);
    return device !== undefined && isPhone(device);
  }

  inputFrom(): string | undefined {
    return this.input.getStore()?.words;
  }

  latest(): PersonPlace | undefined {
    // A device removed since is no place to name.
    return this.options.devices().length > 0 ? this.last : undefined;
  }

  /**
   * The computer whose window the person last used, in memory only;
   * undefined with nothing paired or if that computer was removed since.
   */
  latestComputer(): LastComputerPlace | undefined {
    const devices = this.options.devices();
    const last = this.lastComputer;
    if (devices.length === 0 || !last) return undefined;
    if (last.kind === "computer") {
      const current = devices.find((each) => each.id === last.id);
      if (!current) return undefined;
      return { ...last, name: current.name };
    }
    const homeName = this.options.homeName?.();
    return { kind: "home", ...(homeName ? { name: homeName } : {}), at: last.at };
  }

  /**
   * The structured place of the person input running now, for the GM's
   * `person_at` line; undefined outside a person input, with nothing paired,
   * or for an unknown view.
   */
  place(): PersonInputPlace | undefined {
    return this.input.getStore()?.place;
  }

  /**
   * The authenticated computer that sent the active request, even when only one
   * computer is paired: `home` (or its chosen name) with `LOCAL_MACHINE_ID` for
   * the home window, or the paired device's name and id for a view.
   */
  sourceComputer(): FileReferenceComputer {
    const view = askingView();
    if (view !== undefined) {
      const device = this.options.devices().find((each) => each.id === view);
      if (device) return { computer: device.name, computerId: device.id };
    }
    return { computer: this.options.homeName?.() ?? "home", computerId: LOCAL_MACHINE_ID };
  }

  /** Resolves the active request's place once and updates the last-computer memory. */
  private resolveCurrent(now: number): ActivePlace & { phone: boolean } {
    const devices = this.options.devices();
    const view = askingView();
    if (view === undefined) {
      const homeName = this.options.homeName?.();
      this.lastComputer = { kind: "home", ...(homeName ? { name: homeName } : {}), at: now };
      if (devices.length === 0) return { words: undefined, place: undefined, phone: false };
      return {
        words: homeName ? `${homeName}, ${HOME.the}` : HOME.the,
        place: { kind: "home", ...(homeName ? { name: homeName } : {}) },
        phone: false,
      };
    }
    const device = devices.find((each) => each.id === view);
    if (!device) return { words: undefined, place: undefined, phone: false };
    if (isPhone(device)) {
      const lastComputer = this.latestComputer();
      return {
        words: `${device.name}, a phone`,
        place: {
          kind: "phone",
          name: device.name,
          ...(lastComputer ? { lastComputer } : {}),
        },
        phone: true,
      };
    }
    this.lastComputer = { kind: "computer", id: device.id, name: device.name, at: now };
    return {
      words: device.name,
      place: { kind: "computer", id: device.id, name: device.name },
      phone: false,
    };
  }
}
