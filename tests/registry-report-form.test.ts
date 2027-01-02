import { expect, it } from "vitest";
import { LISTING_REPORT } from "../scripts/registry/labels.mjs";
import { loadYamlFile } from "./helpers/releaseWorkflows";

it("a report of a listing carries the label its form gives the issue", () => {
  const form = loadYamlFile(".github/ISSUE_TEMPLATE/listing-report.yml") as { labels: string[] };
  expect(form.labels).toEqual([LISTING_REPORT]);
});
