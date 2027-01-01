/** Why files could not be fetched or taken as a plugin, in the installer's words. */
export class PluginSourceError extends Error {
  constructor(
    message: string,
    /** The file at fault and what to change, where a file is; the listing check prints them. */
    readonly at?: { file: string; fix: string },
  ) {
    super(message);
    this.name = "PluginSourceError";
  }
}
