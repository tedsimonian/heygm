import { defineConfig } from "@playwright/test";

/** Takes the pictures of HeyGM that the website shows (website/README.md, "Pictures of the app"). */
export default defineConfig({
  testDir: ".",
  testMatch: /\.pictures\.ts$/,
  workers: 1,
  retries: 0,
  timeout: 180_000,
  reporter: [["list"]],
  outputDir: "../../out/site-pictures-results",
});
