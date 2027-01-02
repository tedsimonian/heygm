import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { join, relative } from "node:path";
import type {
  ChangePresentation,
  PresentationAsset,
  RetainedPresentationMedia,
} from "@shared/changePresentation";
import { restoreKeptCopy } from "../pi/cardImages";

/** What a story revision keeps of its pictures. */
type KeptMedia = Pick<ChangePresentation, "views" | "assets" | "pictures" | "whatChangedPart">;
type MediaDir = (taskId: string) => string;

export const hash = (text: string | Uint8Array) => createHash("sha256").update(text).digest("hex");

/**
 * What to do when the app's stored copy of a story picture is gone and no
 * identical copy is left to keep again: the view and side it showed, and
 * preparing again from the picture's original file, whose bytes still pass
 * the kept Before comparison.
 */
function missingMediaWords(story: ChangePresentation, asset: PresentationAsset): string {
  for (const view of story.views)
    for (const side of ["before", "after"] as const)
      if (view[side].some((media) => media.asset === asset.id || media.poster === asset.id))
        return `The app's stored copy of the ${side === "before" ? "Before" : "After"} picture for ${view.caption} is gone, and no identical copy is left. Prepare the story again naming that picture's original file.`;
  return "The app's stored copy of a story picture is gone, and no identical copy is left. Prepare the story again naming each picture's original file.";
}

/**
 * A view that stays keeps the Before pictures its first revision showed,
 * whatever this one names: they are the original comparison, never silently
 * refreshed. A helper that brought another job's change in took its pictures
 * again and was refused until it found the old ones, at more than half its
 * job's cost; the app holds them, so the app puts them back. A view with
 * another kind or count of pictures is another comparison, and is refused.
 */
export function withKeptBefore(
  prior: ChangePresentation | undefined,
  story: KeptMedia,
): Partial<KeptMedia> {
  if (!prior) return {};
  const digests = ({ assets }: KeptMedia, view: KeptMedia["views"][number]) =>
    view.before
      .map((media) => assets.find((asset) => asset.id === media.asset)?.uploadSha256)
      .join();
  const ids = (media: readonly RetainedPresentationMedia[]) =>
    media.flatMap(({ asset, poster }) => (poster ? [asset, poster] : [asset]));
  const named: string[] = [];
  const first: string[] = [];
  const views = story.views.map((view) => {
    const kept = prior.views.find((each) => each.id === view.id);
    if (!kept || digests(prior, kept) === digests(story, view)) return view;
    if (kept.kind !== view.kind || kept.before.length !== view.before.length)
      throw new Error(
        // i18n-exempt: served only to helpers as a prepare_change tool refusal
        `Keep the original Before evidence for ${view.id}: its first revision is kind ${kept.kind} with ${kept.before.length} Before picture(s). Give this view that kind and count, and the app puts its first Before pictures back itself, or give a new comparison another id.`,
      );
    named.push(...ids(view.before));
    first.push(...ids(kept.before));
    return { ...view, before: kept.before };
  });
  if (first.length === 0) return {};
  // A replaced picture goes unless another view or the free-form part shows it too.
  const shown = new Set(views.flatMap((view) => ids([...view.before, ...view.after])));
  const gone = (id: string) =>
    named.includes(id) && !shown.has(id) && !story.whatChangedPart?.includes(id);
  const joined = <Entry extends { id: string }>(own: readonly Entry[], earlier: readonly Entry[]) =>
    own
      .filter(({ id }) => !gone(id))
      .concat(
        earlier.filter(({ id }) => first.includes(id) && !own.some((entry) => entry.id === id)),
      );
  return {
    views,
    assets: joined(story.assets, prior.assets),
    pictures: joined(story.pictures, prior.pictures),
  };
}

export async function checkRetained(mediaDir: MediaDir, story: ChangePresentation): Promise<void> {
  for (const asset of story.assets) await readAsset(mediaDir, story, asset);
  const ids = new Set(story.assets.map((asset) => asset.id));
  if (ids.size !== story.assets.length)
    throw new Error("Duplicate retained attachment identities.");
  for (const view of story.views)
    for (const media of [...view.before, ...view.after]) {
      if (!ids.has(media.asset) || (media.poster && !ids.has(media.poster)))
        throw new Error("Missing retained attachment identity.");
    }
}
export async function readAsset(
  mediaDir: MediaDir,
  story: ChangePresentation,
  asset: PresentationAsset,
): Promise<Uint8Array> {
  const dir = mediaDir(story.taskId);
  if (!asset.id.startsWith(`${story.taskId}-`))
    throw new Error("The retained media belongs to another task.");
  // A lost copy comes back from an identical one, or the refusal says what to do.
  if (
    !restoreKeptCopy(dir, asset.file, {
      taskId: story.taskId,
      sha256: asset.uploadSha256,
      bytes: asset.bytes,
    })
  )
    throw new Error(missingMediaWords(story, asset));
  const root = await realpath(dir);
  const file = await realpath(join(root, asset.file));
  if (relative(root, file) !== asset.file)
    throw new Error("The retained media escaped its task folder.");
  const bytes = await readFile(file);
  if (bytes.length !== asset.bytes || hash(bytes) !== asset.uploadSha256)
    throw new Error("The retained media changed after inspection.");
  return bytes;
}
