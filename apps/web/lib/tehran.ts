/** Tehran is UTC+3:30 all year (no summer time). The same formula as the web app's `TehranDay` and the phone's. */
const OFFSET_SECONDS = 12_600;
const SECONDS_PER_DAY = 86_400;

/** Days since 1970-01-01 of the calendar day it is in Tehran at `date`. */
export function tehranDayNumber(date: Date): number {
  return Math.floor((Math.floor(date.getTime() / 1000) + OFFSET_SECONDS) / SECONDS_PER_DAY);
}

const dateLine = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { timeZone: "Asia/Tehran", weekday: "long", day: "numeric", month: "long" });

/** «دوشنبه ۱۰ آذر», the Tehran day at `date` in the Persian calendar. */
export const persianDateLine = (date: Date): string => dateLine.format(date);
