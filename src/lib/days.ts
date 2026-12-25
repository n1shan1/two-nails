/** Days are plain text like 2026-12-20, so no time zone can move them. */
const DAY = 86_400_000;
const utc = (day: string) => Date.parse(`${day}T00:00:00Z`);

export const addDays = (day: string, n: number) => new Date(utc(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from: string, to: string) => Math.round((utc(to) - utc(from)) / DAY);
/** The Monday of a day's week. */
export const monday = (day: string) => addDays(day, -((new Date(utc(day)).getUTCDay() + 6) % 7));
export const isDay = (y: number, m: number, d: number) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  return y >= 2000 && y < 2100 && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
export const toDay = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

const format = (options: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options });
  return (day: string) => f.format(utc(day));
};
export const longDay = format({ month: "long", day: "numeric", year: "numeric" });
export const midDay = format({ month: "long", day: "numeric" });
export const shortDay = format({ month: "short", day: "numeric" });
export const period = (from: string, to: string) => (from.slice(0, 4) === to.slice(0, 4) ? `${midDay(from)} to ${longDay(to)}` : `${longDay(from)} to ${longDay(to)}`);

const parts = (at: Date, zone: string) => Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
  .formatToParts(at).map((p) => [p.type, p.value]));
/** Which day it is in the business's time zone. */
export const dayIn = (at: Date, zone: string) => { const p = parts(at, zone); return `${p.year}-${p.month}-${p.day}`; };
/** The moment when the clock on the wall shows this hour, also in the weeks when the clocks change. */
export function momentOf(day: string, hour: number, zone: string): Date {
  const wall = utc(day) + hour * 3_600_000;
  const shift = (t: number) => { const p = parts(new Date(t), zone); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - t; };
  const first = wall - shift(wall);
  return new Date(wall - shift(first));
}
export const clock = (at: string | Date, zone: string) => new Intl.DateTimeFormat("en-US", { timeZone: zone, weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
