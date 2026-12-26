import type { PanelKeptFile, StoreValue } from "@heygm/contracts";

export function asKept(value: StoreValue | undefined): PanelKeptFile[] {
  return Array.isArray(value) ? (value as PanelKeptFile[]) : [];
}
