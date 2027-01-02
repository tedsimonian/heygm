import type { GmApi } from "@shared/windowApi";

declare global {
  interface Window {
    heygm: GmApi;
    /** The same API under its name before the HeyGM rename. */
    gm: GmApi;
  }
}
