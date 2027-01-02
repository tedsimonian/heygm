/**
 * The day the registry's daily caps count in. Imports nothing, so a job that checks out scripts alone can load it.
 */

export const DAY_ZONE = "America/Los_Angeles";

const PACIFIC_DATE = new Intl.DateTimeFormat("en-CA", { timeZone: DAY_ZONE });
export const dayOf = (ms) => PACIFIC_DATE.format(new Date(ms));
