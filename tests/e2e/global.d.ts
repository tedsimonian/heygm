import type { FirstmateApi } from "@shared/windowApi";

declare global {
  interface Window {
    heygm: FirstmateApi;
    /** The same API under its name before the HeyGM rename. */
    firstmate: FirstmateApi;
  }
}
