// Renders every desktop picture of HeyGM's logo, the GM's console, straight
// from its drawing, so each size is sharp. Runs on any computer:
//   pnpm exec electron scripts/render-app-icon.mjs
// Windows and Linux show the console alone, from website/public/favicon.svg:
//   packaging/build/icon.png       1024px, the picture the others are checked against
//   packaging/build/icon.ico       the Windows installer's and program's icon
//   packaging/build/linux-icons/   one picture for each size a Linux desktop asks for
//   src/main/assets/trayIcon.png   the top-bar icon while the window is closed
// A Mac shows the design skill's app-icon.svg, the console on a tile:
//   packaging/build/icon.icns
// macOS 12–15 draw the icns as supplied, so it bakes in the rounded body and
// 100px transparent margin instead of depending on macOS 26's system mask.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const build = join(root, "packaging", "build");

// The sizes Windows asks an app's icon for: Explorer's lists and tiles, the
// taskbar, the Start menu and the installer, at each display scale.
const WINDOWS_SIZES = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256];

// Every application size hicolor-icon-theme 0.17 (Ubuntu 24.04) and 0.18
// (Debian 13, Ubuntu 26.04) list. A desktop finds the menu entry's icon only in
// a folder that list names (issue #1169).
const LINUX_SIZES = [16, 22, 24, 32, 36, 48, 64, 72, 96, 128, 192, 256, 512];

// The entries Apple's iconutil writes. The two smallest are ARGB: macOS draws
// PNG data at those sizes as a striped square (tests/app-icon.test.ts).
const MAC_ARGB = { ic04: 16, ic05: 32 };
const MAC_PNG = { ic07: 128, ic08: 256, ic09: 512, ic10: 1024, ic11: 32, ic12: 64, ic13: 256, ic14: 512 };

/** An .ico holding each picture as PNG data, smallest first (the ICO file format). */
function icoOf(pictures) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  const entries = [];
  let offset = 6 + 16 * pictures.length;
  for (const { size, png } of pictures) {
    const entry = Buffer.alloc(16);
    // 256 is written as 0: the field is one byte.
    entry.writeUInt8(size % 256, 0);
    entry.writeUInt8(size % 256, 1);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...pictures.map(({ png }) => png)]);
}

/** One channel in icns run-length coding: up to 128 bytes copied, or one byte 3 to 130 times. */
function packBits(bytes) {
  const out = [];
  let copied = [];
  const flush = () => {
    if (copied.length > 0) out.push(copied.length - 1, ...copied);
    copied = [];
  };
  for (let i = 0; i < bytes.length; ) {
    let run = 1;
    while (run < 130 && bytes[i + run] === bytes[i]) run++;
    if (run >= 3) {
      flush();
      out.push(run + 125, bytes[i]);
      i += run;
    } else {
      copied.push(bytes[i++]);
      if (copied.length === 128) flush();
    }
  }
  flush();
  return Buffer.from(out);
}

function argbOf(rgba) {
  const channel = (c) => packBits(rgba.filter((_, i) => i % 4 === c));
  return Buffer.concat([Buffer.from("ARGB"), channel(3), channel(0), channel(1), channel(2)]);
}

function icnsOf(entries) {
  const blocks = entries.map(([type, data]) => {
    const head = Buffer.alloc(8);
    head.write(type, "ascii");
    head.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([head, data]);
  });
  const body = Buffer.concat(blocks);
  const head = Buffer.alloc(8);
  head.write("icns", "ascii");
  head.writeUInt32BE(body.length + 8, 4);
  return Buffer.concat([head, body]);
}

app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  await win.loadURL("data:text/html,<!doctype html>");
  /** The drawing at one size, as PNG data and as plain red, green, blue and alpha bytes. */
  const draw = async (svg, size) => {
    const source = `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
    const { png, rgba } = await win.webContents.executeJavaScript(`(async () => {
      const image = new Image();
      image.src = ${JSON.stringify(source)};
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = ${size};
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, ${size}, ${size});
      return {
        png: canvas.toDataURL("image/png").split(",")[1],
        rgba: Array.from(${size <= 32} ? context.getImageData(0, 0, ${size}, ${size}).data : []),
      };
    })()`);
    return { png: Buffer.from(png, "base64"), rgba };
  };
  const sized = (svg) => svg.replace("<svg ", '<svg width="1024" height="1024" ');

  // The drawing stands one unit low in its 64-unit square; this centers it.
  const mark = sized(
    readFileSync(join(root, "website", "public", "favicon.svg"), "utf8").replace(
      'viewBox="0 0 64 64"',
      'viewBox="0 1 64 64"',
    ),
  );
  const art = readFileSync(
    join(root, ".claude", "skills", "heygm-design", "assets", "app-icon.svg"),
    "utf8",
  );
  const tile = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
    <defs><clipPath id="mac-body"><rect x="100" y="100" width="824" height="824" rx="185"/></clipPath></defs>
    <g clip-path="url(#mac-body)">${art.replace("<svg ", '<svg x="100" y="100" width="824" height="824" ')}</g>
  </svg>`;

  writeFileSync(join(build, "icon.png"), (await draw(mark, 1024)).png);
  writeFileSync(join(root, "src", "main", "assets", "trayIcon.png"), (await draw(mark, 64)).png);

  const windows = [];
  for (const size of WINDOWS_SIZES) windows.push({ size, png: (await draw(mark, size)).png });
  writeFileSync(join(build, "icon.ico"), icoOf(windows));

  // Start empty, so a size dropped from the list leaves no picture behind.
  const linux = join(build, "linux-icons");
  rmSync(linux, { recursive: true, force: true });
  mkdirSync(linux, { recursive: true });
  for (const size of LINUX_SIZES) {
    writeFileSync(join(linux, `${size}x${size}.png`), (await draw(mark, size)).png);
  }

  const mac = [];
  for (const [type, size] of Object.entries(MAC_ARGB)) {
    mac.push([type, argbOf((await draw(tile, size)).rgba)]);
  }
  for (const [type, size] of Object.entries(MAC_PNG)) {
    mac.push([type, (await draw(tile, size)).png]);
  }
  writeFileSync(join(build, "icon.icns"), icnsOf(mac));

  console.log("wrote the Windows, Linux, top-bar and Mac icons");
  app.exit(0);
});
