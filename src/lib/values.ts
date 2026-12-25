import { dayIn, isDay, toDay } from "./days";

export type Read<T> = { value: T } | { why: string };
export type Order = "month" | "day";
export const STATUSES = ["new", "contacted", "booked", "quoted", "won", "lost"] as const;
export type Status = (typeof STATUSES)[number];

/** "$1,204.50", "1.204,50" and "1204.5" are the same amount, in cents. */
export function readMoney(raw: string): Read<number> {
  if (!raw) return { why: "The amount is missing." };
  if (/[€£¥₹]|\b(EUR|GBP|INR|CAD|AUD)\b/i.test(raw)) return { why: `“${raw}” isn’t in US dollars.` };
  let text = raw.replace(/USD|\$|\s/gi, "");
  const negative = /^\(.*\)$|^-/.test(text);
  text = text.replace(/[()-]/g, "");
  if (!/^\d[\d.,]*$|^\.\d+$/.test(text)) return { why: `“${raw}” isn’t an amount.` };
  const dot = text.lastIndexOf("."), comma = text.lastIndexOf(",");
  // The last sign is the decimal one, unless three digits follow a lone comma: then it groups thousands.
  const decimal = dot > -1 && comma > -1 ? Math.max(dot, comma) : comma > -1 ? (/^\d{1,3}(,\d{3})+$/.test(text) ? -1 : comma) : /^\d{1,3}(\.\d{3}){2,}$/.test(text) ? -1 : dot;
  const grouped = decimal < 0 ? text : text.slice(0, decimal), rest = decimal < 0 ? "" : text.slice(decimal + 1);
  if (!/^\d*$|^\d{1,3}(,\d{3})+$|^\d{1,3}(\.\d{3})+$/.test(grouped)) return { why: `“${raw}” isn’t an amount.` };
  const whole = grouped.replace(/[.,]/g, "");
  const cents = Math.round(Number(`${whole || 0}.${rest || 0}`) * 100);
  return negative && cents ? { why: `“${raw}” is below zero.` } : { value: cents };
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** 3/4 is March 4 or April 3. One date in the column that has a day after the 12th answers it for all of them. */
export function dayOrder(column: string[]): { order: Order; sure: boolean } {
  let day = 0, month = 0;
  for (const raw of column) {
    const m = /^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/.exec(raw);
    if (!m) continue;
    if (+m[1] > 12 && +m[2] <= 12) day++;
    if (+m[2] > 12 && +m[1] <= 12) month++;
  }
  if (day || month) return { order: day > month ? "day" : "month", sure: true };
  const dots = column.some((c) => /^\d{1,2}\.\d{1,2}\.\d{2,4}/.test(c));
  return { order: dots ? "day" : "month", sure: dots || !column.some((c) => /^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(c)) };
}

export function readDay(raw: string, order: Order, zone: string): Read<string> {
  if (!raw) return { why: "The date is missing." };
  const answer = (y: number, m: number, d: number): Read<string> => {
    const year = y < 100 ? 2000 + y : y;
    return isDay(year, m, d) ? { value: toDay(year, m, d) } : { why: `“${raw}” isn’t a day in the calendar.` };
  };
  // A time with its zone can belong to another day where the business is.
  if (/^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)$/.test(raw)) { const at = new Date(raw); if (!Number.isNaN(+at)) return { value: dayIn(at, zone) }; }
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?=$|[T\s])/.exec(raw);
  if (m) return answer(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?=$|[,T\s])/.exec(raw);
  if (m) return order === "day" ? answer(+m[3], +m[2], +m[1]) : answer(+m[3], +m[1], +m[2]);
  m = /^(?:[a-z]{3,9},?\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i.exec(raw);
  if (m) return answer(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  m = /^(\d{1,2})\s+([a-z]{3,9})\.?,?\s+(\d{4})/i.exec(raw);
  if (m) return answer(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
  return { why: `“${raw}” isn’t a date.` };
}

const WORDS: Record<Status, string[]> = {
  new: ["new", "open", "uncontacted", "fresh"],
  contacted: ["contacted", "called", "replied", "working", "in progress", "attempted", "no answer"],
  booked: ["booked", "scheduled", "appointment set", "visit booked", "inspection booked", "appointment"],
  quoted: ["quoted", "estimate sent", "quote sent", "proposal sent", "proposal", "estimate"],
  won: ["won", "sold", "closed won", "job won", "signed", "completed", "customer"],
  lost: ["lost", "closed lost", "dead", "no sale", "unqualified", "canceled", "cancelled", "spam", "not interested"],
};
export function readStatus(raw: string): Read<Status> {
  const word = raw.toLowerCase().replace(/[^a-z]+/g, " ").trim();
  if (!word) return { value: "new" };
  const found = STATUSES.find((s) => WORDS[s].includes(word));
  return found ? { value: found } : { why: `“${raw}” isn’t a status this report knows.` };
}
