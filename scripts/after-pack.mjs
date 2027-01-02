import checkPackedLicenses from "./check-packed-licenses.mjs";
import markMacInstallation from "./mark-mac-installation.mjs";
import placeMacAppLauncherAfterPack from "./place-mac-app-launcher.mjs";
import placeWindowsVcRuntime from "./place-windows-vc-runtime.mjs";

/**
 * electron-builder's afterPack: on a Mac, on each architecture's bundle and
 * on the final universal one, before the fuses flip and signing. It puts the
 * app's own two executables in place (./place-mac-app-launcher.mjs) and marks
 * a direct copy's installation (./mark-mac-installation.mjs). On Windows x64
 * it puts the Visual C++ runtime beside the speech library before the
 * installer and the zip are packed (./place-windows-vc-runtime.mjs). On every
 * system it first checks that the license files are in (./check-packed-licenses.mjs).
 */
export default function afterPack(context) {
  checkPackedLicenses(context);
  placeMacAppLauncherAfterPack(context);
  markMacInstallation(context);
  placeWindowsVcRuntime(context);
}
