import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";

const KB = 1024;
const whole = (value: number) => formatNumber(Math.max(1, Math.round(value)));
const tenths = (value: number) =>
  formatNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "24 KB", "1.5 MB", "2.3 GB" in the person's language. `fileSizeWords` says it in English, for a model. */
export function fileSizeShown(bytes: number): string {
  if (bytes < KB) return m.cardFileSizeB({ size: formatNumber(bytes) });
  if (bytes < KB ** 2) return m.cardFileSizeKb({ size: whole(bytes / KB) });
  if (bytes < KB ** 3) return m.devicesMoveSizeMb({ size: tenths(bytes / KB ** 2) });
  return m.devicesMoveSizeGb({ size: tenths(bytes / KB ** 3) });
}
