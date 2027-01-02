import { afterEach, expect, test, vi } from "vitest";
import { observeStudioSummaryRoom } from "../../src/renderer/src/app/studioSummaryRoom";

/**
 * The still board under reduced motion draws again only when this observer
 * calls, so the side place, a rail that is mounted and unmounted whole, must
 * be heard with nothing else on the page changing.
 */
let stop: (() => void) | undefined;
afterEach(() => {
  stop?.();
  document.body.replaceChildren();
});

const settled = () => new Promise((done) => setTimeout(done, 100));

test("the board hears the side place open, grow and close", async () => {
  const row = document.createElement("div");
  row.setAttribute("data-rail-row", "");
  document.body.append(row);
  const changed = vi.fn();
  stop = observeStudioSummaryRoom(changed);
  await settled();

  const place = document.createElement("aside");
  place.setAttribute("data-rail", "right");
  place.setAttribute("data-side-place", "open");
  changed.mockClear();
  row.append(place);
  await vi.waitFor(() => expect(changed).toHaveBeenCalled());

  await settled();
  changed.mockClear();
  place.style.height = "120px";
  await vi.waitFor(() => expect(changed).toHaveBeenCalled());

  await settled();
  changed.mockClear();
  place.remove();
  await vi.waitFor(() => expect(changed).toHaveBeenCalled());
});
