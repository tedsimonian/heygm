import { dirname } from "node:path";
import type { ImageGenerationRow } from "@shared/imageGeneration";
import { CODEX_PROVIDER_ID, GROK_PROVIDER_ID } from "@shared/providers";
import { type ContractChangeName, contractChange } from "../connection/contractChanges";
import { GROK_PICTURES, OPENROUTER_PICTURES } from "../connection/grokPicturesCompatibility";
import { LOCAL_MACHINE_ID, type SessionBinding } from "../session/session";
import type { HelperSpec } from "./studioSession";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

/** A computer that runs `generate_image` beside its helper (`image-generation.md`). */
const IMAGE_GENERATION = contractChange("image-generation");

/**
 * The picture tool a helper session opening now is served
 * (docs/image-generation.md): `generate_image` and its line, only while the
 * computer it runs on has a Codex account, a Grok subscription or an
 * OpenRouter account that is on and whose switch is on, a Codex one not on a
 * Free plan. Here the home
 * makes each picture; on a computer that runs work that computer does,
 * asking the home only the switches and the model, and booking what it
 * spent here. An unsafe data reader, which writes no file, and a computer
 * without the change get none; a computer without `grok-pictures` or
 * `openrouter-pictures` is not served the tool for that account.
 */
export function studioImages(
  options: Pick<StudioSupervisorOptions, "images" | "machines">,
  taskId: string,
  helper: HelperSpec,
  binding: SessionBinding,
): Pick<HelperSpec, "images" | "onGenerateImage" | "imageChoice" | "imagePaid" | "onImageUsage"> {
  const images = options.images;
  if (!images || helper.fenced) return {};
  const here = helper.machineId === LOCAL_MACHINE_ID;
  if (!here && !options.machines?.listsChange?.(helper.machineId, IMAGE_GENERATION)) return {};
  const makes = (change: ContractChangeName) =>
    here || options.machines?.listsChange?.(helper.machineId, change) === true;
  const rows: ImageGenerationRow[] = [
    "codex",
    ...(makes(GROK_PICTURES) ? (["grok"] as const) : []),
    ...(makes(OPENROUTER_PICTURES) ? (["openrouter"] as const) : []),
  ];
  if (!images.served(helper.machineId, rows)) return {};
  const provider = helper.model?.provider;
  const own =
    binding.backend === "pi" && (provider === CODEX_PROVIDER_ID || provider === GROK_PROVIDER_ID)
      ? binding.accountId
      : undefined;
  const cwd = helper.cwd;
  return {
    images: true,
    // Bound here so the session's tools name it; on a computer that runs
    // work the picture it names is made there, in that computer's folders.
    ...(cwd
      ? {
          onGenerateImage: (input, signal) =>
            images.generate(
              {
                taskId,
                cwd,
                roots: [cwd, ...(helper.evidenceDir ? [dirname(helper.evidenceDir)] : [])],
                ...(own ? { own } : {}),
              },
              input,
              signal,
            ),
        }
      : {}),
    ...(!here
      ? {
          imageChoice: () => images.answer(),
          imagePaid: () => images.spendPaid(taskId),
          onImageUsage: (input) => images.book({ taskId, ...input }),
        }
      : {}),
  };
}
