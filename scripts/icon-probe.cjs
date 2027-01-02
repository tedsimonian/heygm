// Temporary: which way puts an icon on the taskbar of a run from source.
const { app, BrowserWindow } = require("electron");
const { join } = require("node:path");
const way = process.argv.at(-1);
const icon = join(__dirname, "..", "packaging", "build", "icon.ico");
const id = way === "realid" ? "com.heygm.heygm.dev" : `dev.heygm.probe.${way}`;
if (way !== "none") app.setAppUserModelId(id);
app.whenReady().then(() => {
  const win = new BrowserWindow({ width: 600, height: 300, show: false, title: way, frame: way !== "frameless" });
  win.setIcon(icon);
  if (way === "details") win.setAppDetails({ appId: id, appIconPath: icon, appIconIndex: 0 });
  if (way === "relaunch")
    win.setAppDetails({
      appId: id,
      appIconPath: icon,
      appIconIndex: 0,
      relaunchCommand: `"${process.execPath}" "${__filename}" relaunch`,
      relaunchDisplayName: "HeyGM",
    });
  win.loadURL(`data:text/html,<h1>${way}</h1>`);
  win.show();
});
