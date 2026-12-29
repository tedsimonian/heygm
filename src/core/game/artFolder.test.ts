import { mkdir, mkdtemp, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { lookAtArt } from "./artFolder";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "heygm-art-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const put = async (name: string, bytes: string | Buffer = "x") => {
  await mkdir(dirname(join(root, name)), { recursive: true });
  await writeFile(join(root, name), bytes);
};

/** A PNG of one length per chunk; its checksums are left at zero. */
function png(width: number, height: number): Buffer {
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    return Buffer.concat([length, Buffer.from(type), data, Buffer.alloc(4)]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

describe("a folder of the person's own art", () => {
  it("names the license first and carries the pictures", async () => {
    await put("frog/green frog.png", png(16, 16));
    await put("sound/croak.ogg");
    await put("LICENSE.txt");
    const art = await lookAtArt(root);
    expect(art.names).toEqual(["LICENSE.txt", "frog/green frog.png", "sound/croak.ogg"]);
    expect(art.more).toBe(0);
    expect(art.pictures).toEqual([
      { name: "green frog.png", type: "image/png", data: png(16, 16).toString("base64") },
    ]);
    expect(await readdir(root)).toEqual(["LICENSE.txt", "frog", "sound"]);
  });

  it("stays small for a big folder, and says how many files it left out", async () => {
    for (let i = 0; i < 200; i++) await put(`tile ${String(i).padStart(3, "0")}.png`, png(8, 8));
    const art = await lookAtArt(root);
    expect(art.names).toHaveLength(80);
    expect(art.more).toBe(120);
    expect(art.pictures).toHaveLength(8);
    // Spread over the whole folder, so it is not eight pictures of one thing.
    expect(art.pictures.map(({ name }) => name)).toContain("tile 175.png");
  });

  it("leaves out pictures a provider would refuse, and takes others instead", async () => {
    await put("a sheet.png", png(9000, 100));
    await put("b broken.png", png(8, 8).subarray(0, 40));
    await put("c words.png", "not a picture");
    await put("d frog.png", png(8, 8));
    const art = await lookAtArt(root);
    expect(art.names).toHaveLength(4);
    expect(art.pictures.map(({ name }) => name)).toEqual(["d frog.png"]);
  });

  it("follows no link and skips hidden files", async () => {
    await put("frog.png", png(8, 8));
    await put(".git/config");
    const outside = await mkdtemp(join(tmpdir(), "heygm-outside-"));
    await writeFile(join(outside, "private.png"), png(8, 8));
    // A junction needs no special right on Windows.
    await symlink(outside, join(root, "link"), "junction");
    expect((await lookAtArt(root)).names).toEqual(["frog.png"]);
    await rm(outside, { recursive: true, force: true });
  });

  it("says when there is nothing to show", async () => {
    await expect(lookAtArt(root)).rejects.toThrow(m.gameArtistHaveEmpty());
    await expect(lookAtArt(join(root, "gone"))).rejects.toThrow(m.gameLookFailed());
  });
});
