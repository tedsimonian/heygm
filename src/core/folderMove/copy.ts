import { lstatSync } from "node:fs";
import koffi from "koffi";

/** Whether a copy on a Mac's disk can share its bytes with the original (src/core/workspace/worktreeSeeds.ts). */

/**
 * getattrlist(2)'s request for the volume's capabilities: `ATTR_VOL_INFO |
 * ATTR_VOL_CAPABILITIES` in the volume group of a `struct attrlist`.
 */
const VOLUME_CAPABILITIES = 0x8002_0000;
/** The interfaces word of `vol_capabilities_attr_t` (`VOL_CAPABILITIES_INTERFACES`). */
const INTERFACES = 1;
/** clonefile(2) works on the volume (`VOL_CAP_INT_CLONE`). */
const CLONES = 0x0001_0000;

let getattrlist:
  | ((path: string, request: Buffer, reply: Buffer, size: number, options: number) => number)
  | undefined;

/**
 * Whether the Mac's disk that holds `path` clones: its own answer, the
 * capability clonefile(2), and so `cp -c`, goes by. Its `f_type` is no
 * answer, since the system numbers each kind of disk as it registers at
 * startup (xnu's `vfs_fsadd`), so APFS's number is not the same on every boot.
 */
function volumeClones(path: string): boolean {
  getattrlist ??= koffi
    .load("/usr/lib/libSystem.B.dylib")
    .func(
      "int getattrlist(const char *path, void *attrList, void *attrBuf, size_t attrBufSize, uint32_t options)",
    );
  // struct attrlist: bitmapcount, reserved, then the common, volume, directory, file and fork groups.
  const request = Buffer.alloc(24);
  request.writeUInt16LE(5, 0);
  request.writeUInt32LE(VOLUME_CAPABILITIES, 8);
  // The length (4), then the capabilities (4 words) and which of them are valid (4 words).
  const reply = Buffer.alloc(36);
  if (getattrlist(path, request, reply, reply.length, 0) !== 0) return false;
  const capabilities = reply.readUInt32LE(4 + 4 * INTERFACES);
  const valid = reply.readUInt32LE(20 + 4 * INTERFACES);
  return (capabilities & valid & CLONES) !== 0;
}

/** Whether a copy into `dir` clones files rather than writing them again. */
function copyClones(dir: string, platform: NodeJS.Platform): boolean {
  if (platform !== "darwin") return false;
  try {
    return volumeClones(dir);
  } catch {
    return false;
  }
}

/**
 * Whether the system's copier clones from `root` into `dir`: a clone needs
 * both on the one disk, and where it cannot clone the copier writes the
 * bytes again without saying so.
 */
export function clonesFrom(root: string, dir: string, platform: NodeJS.Platform): boolean {
  if (!copyClones(dir, platform)) return false;
  try {
    return lstatSync(root).dev === lstatSync(dir).dev;
  } catch {
    return false;
  }
}
