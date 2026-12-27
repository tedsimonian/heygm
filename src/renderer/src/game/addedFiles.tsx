import { formatList } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useRef } from "react";
import { IconButton } from "../design";

/** A file the person added on this computer; the app keeps where it is, and never moves it. */
export type AddedFile = {
  path: string;
  name: string;
  /** A small copy to show, for a file that is a picture. */
  picture?: string;
  /** The file itself, for a message to the GM. */
  file: File;
};

const FILE_MAX_BYTES = 50 * 1024 * 1024;
const PREVIEW = { width: 104, height: 60 } as const;

/** Reads chosen or dropped files; the ones that cannot be taken are named, and the others stay. */
export async function readFiles(
  files: readonly File[],
): Promise<{ added: AddedFile[]; problem: string | null }> {
  const added: AddedFile[] = [];
  const problems: string[] = [];
  const tooBig: string[] = [];
  for (const file of files) {
    if (file.size > FILE_MAX_BYTES) {
      tooBig.push(file.name);
      continue;
    }
    const place = await window.heygm.files.dropped(file).catch(() => null);
    if (place?.kind === "regular") {
      const picture = await preview(file);
      added.push({ path: place.path, name: file.name, file, ...(picture ? { picture } : {}) });
    } else problems.push(place?.kind === "no-path" ? m.gameFileFromWeb() : m.gameFileNotTaken());
  }
  if (tooBig.length) problems.push(m.gameFilesTooBig({ names: formatList(tooBig) }));
  return { added, problem: problems.length ? [...new Set(problems)].join(" ") : null };
}

/** The same list with new files after the old ones, each once. */
export const withFiles = (files: readonly AddedFile[], more: readonly AddedFile[]): AddedFile[] => [
  ...files,
  ...more.filter((one) => !files.some(({ path }) => path === one.path)),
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
  onRemove,
}: {
  files: readonly { id: string; name: string; picture?: string | undefined; note?: string }[];
  onRemove: (id: string) => void;
}) {
  if (files.length === 0) return null;
  return (
    <ul className="fm-game-chips" aria-label={m.gameFilesAdded()}>
      {files.map(({ id, name, picture, note }) => (
        <li key={id} data-game-file={name}>
          {picture ? <img src={picture} alt="" /> : <i className="fm-game-paper" />}
          <span title={name}>{name}</span>
          {note && <small>{note}</small>}
          <IconButton label={m.uiVoiceRemove({ name })} size={32} onClick={() => onRemove(id)}>
            ×
          </IconButton>
        </li>
      ))}
    </ul>
  );
}
