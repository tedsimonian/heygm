import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { FrameAnswers, FramePart } from "@shared/plugins/bridge";
import { TabStrip } from "../design/core/TabStrip";
import { showPartInBodies } from "./draftFill";

/**
 * The tabs of a long card (docs/card-authoring.md, "Tabs in a long card"):
 * what to try, the questions with how many are left, and the long words. The
 * card's buttons stay under every tab, and its yellow one opens the questions
 * while one has no answer.
 */
export function CardParts({
  cardId,
  parts,
  left,
}: {
  cardId: string;
  parts: NonNullable<FrameAnswers["parts"]>;
  left: number;
}) {
  const words: Record<FramePart, string> = {
    try: m.cardPartTry(),
    ask: left > 0 ? m.cardPartAskLeft({ count: formatNumber(left) }) : m.cardPartAsk(),
    more: m.cardAdvancedMore(),
  };
  return (
    <div style={{ marginBottom: "var(--space-3)" }}>
      <TabStrip
        label={m.cardPartsLabel()}
        tabs={parts.all.map((part) => ({ id: part, label: words[part] }))}
        chosen={parts.at}
        onChoose={(part) => showPartInBodies(cardId, part as FramePart)}
        tabId={(part) => `card-part-${cardId}-${part}`}
        panelId={() => `card-parts-${cardId}`}
        data="card-part"
      />
    </div>
  );
}
