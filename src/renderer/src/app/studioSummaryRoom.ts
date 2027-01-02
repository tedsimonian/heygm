import { RAIL_CONTENTS_SELECTOR } from "../plugins/railRoom";

/** Reduced motion supplies no later frame after rail folds or an intrinsic
 * panel resize, so the room follows its layout independently of stage time.
 * The row itself is watched for the side place, a rail that comes and goes whole. */
export function observeStudioSummaryRoom(changed: () => void): () => void {
  let watched = new Set<Element>();
  const sizes = new ResizeObserver(changed);
  const changes = new MutationObserver(() => {
    watch();
    changed();
  });
  const watch = () => {
    const next = new Set(
      document.querySelectorAll(
        `${RAIL_CONTENTS_SELECTOR}, [data-rail], [data-topbar], [data-prompt-dock], [data-studio-facts], [data-last-turn]`,
      ),
    );
    for (const element of watched) if (!next.has(element)) sizes.unobserve(element);
    for (const element of next) if (!watched.has(element)) sizes.observe(element);
    watched = next;
    changes.disconnect();
    for (const region of document.querySelectorAll(
      "[data-rail], [data-topbar], [data-prompt-dock]",
    )) {
      changes.observe(region, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: [
          "style",
          "class",
          "hidden",
          "data-side-panel-collapsed",
          "data-side-panel-folded",
          "data-side-panel-placement-y",
        ],
      });
    }
    for (const row of document.querySelectorAll("[data-rail-row]"))
      changes.observe(row, { childList: true });
    // Root attributes carry folding, text direction and prompt-lift variables.
    changes.observe(document.documentElement, { attributes: true });
  };
  watch();
  return () => {
    sizes.disconnect();
    changes.disconnect();
  };
}
