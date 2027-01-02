import { stat } from "node:fs/promises";
import { join } from "node:path";
import {
  type ChangePresentationDraft,
  changePresentationDraftSchema,
  presentationCheckSchema,
  presentationFaultSchema,
} from "@shared/changePresentation";
import { z } from "zod";

/**
 * A small job's end in one command (docs/orchestrator-contract.md, "A small
 * job ends in one command"). The helper writes only what it alone knows: what
 * is better, what it saw and how risky it is. The app commits, finds the
 * versions and the pictures' files, shows the merge card and sends the report.
 * By hand these were five to ten requests, each carrying the whole talk, at
 * the point where the talk is longest.
 */
const picture = z.strictObject({
  name: z
    .string()
    .regex(/^[\w.-]+$/)
    .describe("As play.photo or compare named it, without .png."),
  shows: z.string().trim().min(1).max(1000),
  faults: z
    .array(presentationFaultSchema)
    .max(20)
    .describe("What looks wrong in it, once you looked; [] when nothing does."),
});

const draft = changePresentationDraftSchema.shape;

export const finishWorkSchema = z.strictObject({
  title: draft.title,
  why: z.string().trim().min(1).max(4000),
  changed: draft.whatChanged,
  before: z.string().trim().min(1).max(4000),
  after: z.string().trim().min(1).max(4000),
  pictures: z.array(picture).max(9),
  noPicture: draft.noPicture,
  checked: z.array(presentationCheckSchema).min(1).max(6),
  risk: draft.risk,
  unfinished: draft.unfinished,
  report: z.string().trim().min(1),
  summary: z.string().trim().min(1),
});
export type FinishWork = z.infer<typeof finishWorkSchema>;

/** The versions the app found, once the work was committed. */
export type FinishedVersions = {
  base: string;
  head: string;
  /** When the newest changed file that can change a picture was written; nothing when none is. */
  written?: { file: string; at: number };
};

type Shot = { before?: string; after: string };

/** The pictures' files, looked up before anything is committed. */
export async function finishPictures(
  work: FinishWork,
  evidenceDir: string | undefined,
): Promise<Map<string, Shot>> {
  const shots = new Map<string, Shot>();
  for (const { name } of work.pictures) {
    const at = (suffix: string) => join(evidenceDir ?? "", `${name}${suffix}.png`);
    const there = (path: string) =>
      stat(path).then(
        (file) => file.isFile(),
        () => false,
      );
    if ((await there(at("-before"))) && (await there(at("-after"))))
      shots.set(name, { before: at("-before"), after: at("-after") });
    else if (await there(at(""))) shots.set(name, { after: at("") });
    // i18n-exempt: refusal served only to the helper
    else throw new Error(`No picture ${name}.png is in your evidence folder: nothing was done.`);
  }
  return shots;
}

/** The whole story of the merge card, its facts filled in by the app. */
export async function finishStory(
  work: FinishWork,
  shots: ReadonlyMap<string, Shot>,
  { base, head, written }: FinishedVersions,
): Promise<ChangePresentationDraft> {
  const views: ChangePresentationDraft["views"] = [];
  for (const { name, shows, faults } of work.pictures) {
    const shot = shots.get(name);
    if (!shot) continue;
    if (written && (await stat(shot.after)).mtimeMs < written.at)
      throw new Error(
        // i18n-exempt: refusal served only to the helper
        `Committed, and no card yet: ${name} was taken before you last changed ${written.file}. Take that one picture again, with play --part or compare --from ${base}, and run this again.`,
      );
    const media = (path: string, captureHead: string) => ({
      path,
      alt: shows,
      // Naming a picture with its faults is the helper's word that it looked.
      inspected: true as const,
      captureHead,
    });
    views.push({
      id: viewId(name, views.length),
      caption: shows,
      kind: shot.before ? "changed" : "new",
      before: shot.before ? [media(shot.before, base)] : [],
      after: [{ ...media(shot.after, head), faults }],
    });
  }
  return {
    title: work.title,
    base,
    head,
    // Its shape says so to the helper: written for a stranger, with nothing personal.
    publishable: true,
    why: [work.why],
    whatChanged: work.changed,
    before: [work.before],
    after: [work.after],
    views,
    ...(work.noPicture ? { noPicture: work.noPicture } : {}),
    checked: work.checked,
    verification: [],
    risk: work.risk,
    requiredActions: [],
    unfinished: work.unfinished,
  };
}

/** A picture's name as a view's id: small letters, digits and single dashes. */
function viewId(name: string, n: number): string {
  const id = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50)
    .replace(/-$/, "");
  return id ? `${id}-${n + 1}` : `view-${n + 1}`;
}
