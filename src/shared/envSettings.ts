/** What every setting an environment variable names starts with: `HEYGM_<NAME>`. */
export const SETTING_PREFIX = "HEYGM_";

export function settingFrom(
  env: Readonly<Record<string, string | undefined>>,
  name: string,
): string | undefined {
  return env[`${SETTING_PREFIX}${name}`];
}
