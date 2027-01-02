import type { Core } from "@core/index";
import { clearPhoneCards } from "./phoneStudioCards";

const ID = "phone-revising";

/**
 * A card with a question and a button inside its body, which the GM revises twice: once only its
 * title, once its body. Each revision is a new offer, so a press after it must carry the new one.
 */
export async function revisingCardCommand(core: Core, route: string): Promise<unknown> {
  if (
    route !== "POST revising-card" &&
    route !== "POST revising-card-retitle" &&
    route !== "POST revising-card-rebody"
  )
    return undefined;
  if (route === "POST revising-card") await clearPhoneCards(core);
  const title =
    route === "POST revising-card" ? "Pick the survey day" : "Pick the survey day for this week";
  const added =
    route === "POST revising-card-rebody" ? "<p>The survey boat is free on both days.</p>" : "";
  const cards = core.services.supervisor.cards;
  const id = core.services.supervisor.addGmCard({
    id: ID,
    title,
    body: `<p>Choose the day the survey boat goes out.</p>${added}
    <fieldset><legend>Survey day</legend>
    <label><input type="radio" name="day" value="monday"> Monday</label>
    <label><input type="radio" name="day" value="tuesday"> Tuesday</label></fieldset>
    <button data-gm-action="go">Start from the body</button>`,
    actions: [
      { id: "go", label: "Start the survey", default: true },
      { id: "wait", label: "Wait" },
    ],
  });
  cards.closeOut({ kind: "gm" }, "turn-end");
  cards.flushBroadcast();
  return { title, offerId: cards.snapshot().find((card) => card.id === id)?.offerId ?? null };
}
