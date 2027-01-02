import type { GmApi } from "@shared/windowApi";

declare global {
  interface Window {
    heygm: GmApi;
  }
}
