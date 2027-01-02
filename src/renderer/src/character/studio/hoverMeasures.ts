// Pointing at the studio's measures (./hover.ts): pure numbers, so
// the studio hover e2e reads the summary's beat from them.

export const STUDIO_HOVER = {
  /** The pointer is on a helper within its glyph's half-size plus this, px... */
  padPx: 8,
  /** ...and never within less than this, px. */
  minPx: 18,
  /** It stays on that helper out to this many times the acquire radius. */
  release: 1.6,
  /**
   * The stage slows this far from a helper,
   * px: past the reach of the largest glyph, so it slows just before the
   * pointer lands.
   */
  zoneMarginPx: 28,
  /** The summary opens this long after the pointer lands, ms. */
  dwellMs: 130,
  /** The corner brackets stand this far outside the glyph, px. */
  bracketPadPx: 4,
  /** Clear air between the helper and its summary, where the hairline runs, px. */
  leadPx: 14,
  /** The summary is never wider than this, px; a longer line ends in an ellipsis. It fits between both rails of the smallest window with its margins. */
  maxWidthPx: 366,
};
