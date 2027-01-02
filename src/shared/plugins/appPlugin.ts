/**
 * The app's own UI, declared as the first plugin
 * (src/renderer/src/plugins/builtin/manifest.ts), on the desktop and the
 * phone alike.
 */
export const BUILTIN_PLUGIN_ID = "gm";

/**
 * The app's own panels that wait on a gate (`AppPanelFolder.gate`): each
 * gate's folders registered as one more first-party plugin while it is
 * open, so where it is shut there is no panel, card or command of theirs,
 * one gate coming or going never remounts another's panel, and the
 * built-in plugin's own panels keep their place in the order commands take
 * their keys.
 */
export const GATED_PLUGIN_ID = "gm-gated";

/**
 * Whether a frame's plugin is the app's own: the built-in plugin or one of
 * its gated ones. A panel of the person's, an added one and a card are not.
 */
export function isAppPlugin(pluginId: string): boolean {
  return pluginId === BUILTIN_PLUGIN_ID || pluginId.startsWith(`${GATED_PLUGIN_ID}-`);
}
