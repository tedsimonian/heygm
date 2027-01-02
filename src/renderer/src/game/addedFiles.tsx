import { GAME_FILE_MAX_BYTES, type PastedFile } from "@shared/game/path";
import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef } from "react";
import { IconButton } from "../design";
import { HoldButton } from "../design/core/HoldButton";

/** A file the person added; one on this computer stays where it is. */
export type AddedFile = {
  /** The file's path, or a name of its own for a pasted one. */
  id: string;
  /** Where it is on this computer; a pasted screenshot is in no folder. */
  path?: string;
  name: string;
  /** A small copy to show, for a file that is a picture. */
  picture?: string;
  /** The file itself, for a message to the GM. */
  file: File;
};

const PREVIEW = { width: 104, height: 60 } as const;

/** Reads chosen or dropped files; the ones that cannot be taken are named, and the others stay. */
export async function readFiles(
  files: readonly File[],
): Promise<{ added: AddedFile[]; problem: string | null }> {
  const added: AddedFile[] = [];
  const problems: string[] = [];
  const tooBig: string[] = [];
  for (const file of files) {
    if (file.size > GAME_FILE_MAX_BYTES) {
      tooBig.push(file.name);
      continue;
    }
    const place = await window.heygm.files.dropped(file).catch(() => null);
    if (place?.kind !== "regular" && place?.kind !== "no-path") {
      problems.push(m.gameFileNotTaken());
      continue;
    }
    const path = place.kind === "regular" ? place.path : undefined;
    // A page can offer a file it never gives.
    if (!path && !(await file.arrayBuffer().catch(() => null))?.byteLength) {
      problems.push(m.gameFileFromWeb());
      continue;
    }
    const picture = await preview(file);
    added.push({
      id: path ?? `pasted:${crypto.randomUUID()}`,
      name: file.name,
      file,
      ...(path ? { path } : {}),
      ...(picture ? { picture } : {}),
    });
  }
  if (tooBig.length) problems.push(m.gameFilesTooBig({ names: formatList(tooBig) }));
  return { added, problem: problems.length ? [...new Set(problems)].join(" ") : null };
}

/** What the app copies into the game: the file's path, or a pasted file itself. */
export async function toCopy({ path, name, file }: AddedFile): Promise<string | PastedFile> {
  if (path) return path;
  const url = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  return { name, data: url.slice(url.indexOf(",") + 1) };
}

/** The same list with new files after the old ones, each once. */
export const withFiles = (files: readonly AddedFile[], more: readonly AddedFile[]): AddedFile[] => [
  ...files,
  ...more.filter((one) => !files.some(({ id }) => id === one.id)),
];

async function preview(file: Blob): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  const image = await createImageBitmap(file).catch(() => null);
  if (!image) return null;
  const canvas = document.createElement("canvas");
  canvas.width = PREVIEW.width;
  canvas.height = PREVIEW.height;
  const scale = Math.max(canvas.width / image.width, canvas.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  canvas
    .getContext("2d")
    ?.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  image.close();
  return canvas.toDataURL("image/png");
}

/** A file of the game as the app keeps it, as a small picture. */
export async function gamePicture(repoId: string, file: string): Promise<string | null> {
  const found = await window.heygm.game.picture(repoId, file).catch(() => null);
  return found && `data:${found.type};base64,${found.data}`;
}

/** The computer's own window for choosing files, many at once: `input` goes in the page, `open` shows it. */
export function useFilePicker(onFiles: (files: File[]) => void) {
  const field = useRef<HTMLInputElement>(null);
  const input = (
    <input
      ref={field}
      type="file"
      multiple
      hidden
      data-game-files=""
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        // The same file can be chosen again after it was taken away.
        event.target.value = "";
        if (files.length) onFiles(files);
      }}
    />
  );
  return { input, open: () => field.current?.click() };
}

/** Added files, each with its picture and a way to take it out again. */
export function FileChips({
  files,
  hold = false,
  onRemove,
}: {
  files: readonly { id: string; name: string; picture?: string | undefined; note?: string }[];
  /** The files are the game's own, so taking one out is held (`HoldButton`), not clicked. */
  hold?: boolean;
  onRemove: (id: string) => void;
}) {
  if (files.length === 0) return null;
  return (
    <ul className="gm-game-chips" aria-label={m.gameFilesAdded()}>
      {files.map(({ id, name, picture, note }) => (
        <li key={id} data-game-file={name}>
          {picture ? <img src={picture} alt="" /> : <i className="gm-game-paper" />}
          <span title={name}>{name}</span>
          {note && <small>{note}</small>}
          {hold ? (
            <HoldButton
              size="sm"
              name="file-remove"
              label={m.gameRemoveHoldName({ name })}
              asks={m.gameRemoveAskName({ name })}
              act={m.gameDecisionRemove()}
              onDone={() => onRemove(id)}
            >
              ×
            </HoldButton>
          ) : (
            <IconButton label={m.uiVoiceRemove({ name })} size={32} onClick={() => onRemove(id)}>
              ×
            </IconButton>
          )}
        </li>
      ))}
    </ul>
  );
}
