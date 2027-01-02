import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const ID = "card-cursor-chart";
export const asked: HomeRead[] = [["gm:cards:thread", [ID]]];

export const CURSOR_CHART_TITLE = "What the release note covers";

/**
 * A decision whose two questions each carry a tradeoff table, so the card
 * draws each as a chart and moves the options' own labels out of view.
 */
const BODY = `<p>The release note for the export change is ready to write.</p>
<fieldset>
  <legend>What should the release note cover?</legend>
  <label><input type="radio" name="cover" value="nothing" required data-gm-recommended> Nothing more: your ask covers the words and the record</label>
  <label><input type="radio" name="cover" value="words" required> Only the What's New words, once</label>
  <label><input type="radio" name="cover" value="other" data-gm-write-in> Something else</label>
  <table data-gm-tradeoff>
    <tr><td></td><th>Ship fast</th><th>User experience</th></tr>
    <tr data-gm-option="nothing"><td>Nothing more</td><td data-gm-level="high">no more work</td><td data-gm-level="medium">the record as asked</td></tr>
    <tr data-gm-option="words"><td>What's New words</td><td data-gm-level="medium">one more pass</td><td data-gm-level="high">clearer words</td></tr>
  </table>
</fieldset>
<fieldset>
  <legend>When should it ship?</legend>
  <label><input type="radio" name="when" value="alpha" required data-gm-recommended> With the next alpha</label>
  <label><input type="radio" name="when" value="stable" required> In the next stable</label>
  <label><input type="radio" name="when" value="other" data-gm-write-in> Something else</label>
  <table data-gm-tradeoff>
    <tr><td></td><th>Ship fast</th><th>Reliability</th></tr>
    <tr data-gm-option="alpha"><td>Next alpha</td><td data-gm-level="high">this week</td><td data-gm-level="medium">alpha testers first</td></tr>
    <tr data-gm-option="stable"><td>Next stable</td><td data-gm-level="low">next month</td><td data-gm-level="high">a full cycle</td></tr>
  </table>
</fieldset>
`;

export default async function seed(userDataDir: string): Promise<void> {
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: ID,
      author: "gm",
      meta: "gm",
      title: CURSOR_CHART_TITLE,
      body: BODY,
      actions: [
        { id: "later", label: "Not now", variant: "secondary" },
        { id: "approve", label: "Approve", variant: "primary", default: true },
      ],
      priority: 30,
      status: "ready",
      createdAt: Date.now(),
    });
  } finally {
    db.close();
  }
}
