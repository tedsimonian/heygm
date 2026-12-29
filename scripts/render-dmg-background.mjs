// Render the installer's committed artwork at 1x and 2x, in an isolated hidden window.
// dmg-builder joins dmg-background.png and dmg-background@2x.png into one Retina picture.
// Run Electron with a scratch HOME and --user-data-dir; this script never signs or packages an app.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow } from "electron";

if (!app.commandLine.getSwitchValue("user-data-dir")) throw new Error("A scratch --user-data-dir is required");
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const design = join(root, ".claude/skills/heygm-design");
app.whenReady().then(async () => {
const window = new BrowserWindow({ show: false, width: 1200, height: 720, useContentSize: true, webPreferences: { offscreen: true, sandbox: true } });
try {
  const face = (family, file, weights) => `@font-face{font-family:'${family}';src:url(data:font/woff2;base64,${readFileSync(join(design, "assets/fonts", file)).toString("base64")}) format('woff2');font-weight:${weights}}`;
  const faces = face("Pixelify Sans", "pixelifysans-latin.woff2", "400 700") + face("Onest", "onest-latin.woff2", "300 800");
  const svg = readFileSync(join(root, "packaging/build/dmg-background.svg"), "utf8");
  for (const [scale, name] of [[1, "dmg-background.png"], [2, "dmg-background@2x.png"]]) {
    const [width, height] = [600 * scale, 360 * scale];
    const html = `<html><style>${faces}body{margin:0;overflow:hidden}svg{display:block;width:${width}px;height:${height}px}</style><body>${svg}</body></html>`;
    await window.loadURL(`data:text/html;charset=utf-8;base64,${Buffer.from(html).toString("base64")}`);
    await window.webContents.executeJavaScript("document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))");
    const image = await window.webContents.capturePage({ x: 0, y: 0, width, height });
    writeFileSync(join(root, "packaging/build", name), image.resize({ width, height }).toPNG());
  }
} finally { window.destroy(); app.quit(); }

}).catch((error) => { console.error(error); app.exit(1); });
