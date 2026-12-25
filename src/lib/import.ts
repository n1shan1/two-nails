import { parseCsv, type Table } from "./csv";
import { normalTag } from "./tags";
import { dayOrder, readDay, readMoney, readStatus, type Order, type Status } from "./values";

export type Kind = "spend" | "leads";
/** One campaign on one day. Several rows of a file for the same day are added up. */
export type Spend = { key: string; day: string; platform: string; campaign: string; tag: string; cents: number };
export type Lead = { key: string; day: string; tag: string; rawTag: string; status: Status; visit: string | null; won: string | null; cents: number };

export type Field = { id: string; label: string; needed: boolean; hint: string; names: string[] };
export const FIELDS: Record<Kind, Field[]> = {
  spend: [
    { id: "day", label: "Day", needed: true, hint: "The day the money was spent", names: ["day", "date", "reporting starts", "reporting day", "start date", "spend date"] },
    { id: "campaign", label: "Campaign", needed: true, hint: "Its name in the ad account", names: ["campaign", "campaign name", "ad name", "ad set name", "ad", "name"] },
    { id: "cost", label: "Cost", needed: true, hint: "In US dollars", names: ["cost", "spend", "amount", "amount spent", "amount spent usd", "cost usd", "spent", "ad spend"] },
    { id: "tag", label: "Campaign tag", needed: false, hint: "The tag in the ad’s link. Without it, the campaign’s name is used", names: ["campaign tag", "tag", "utm campaign", "utm", "tracking tag"] },
    { id: "platform", label: "Where it ran", needed: false, hint: "Google, Facebook, postcards", names: ["platform", "where", "channel", "network", "source", "where it ran", "account"] },
  ],
  leads: [
    { id: "day", label: "First contact", needed: true, hint: "The day the lead came in", names: ["created", "created at", "created on", "first contact", "received", "lead date", "date", "day", "date added"] },
    { id: "tag", label: "Campaign tag", needed: true, hint: "The tag or the link the lead came through", names: ["campaign tag", "tag", "utm campaign", "utm", "campaign", "landing page", "lead source", "source"] },
    { id: "id", label: "Lead number", needed: false, hint: "Keeps a lead from being counted twice", names: ["lead id", "id", "lead number", "lead no", "reference", "record id"] },
    { id: "status", label: "Status", needed: false, hint: "New, contacted, booked, quoted, won or lost", names: ["status", "stage", "lead status", "pipeline stage"] },
    { id: "visit", label: "Visit", needed: false, hint: "The day of the visit", names: ["visit", "visit date", "appointment", "appointment date", "inspection", "inspection date"] },
    { id: "won", label: "Won on", needed: false, hint: "The day the job was won", names: ["won on", "won", "won date", "closed on", "close date", "sold on"] },
    { id: "value", label: "Job value", needed: false, hint: "What the won job is worth, in US dollars", names: ["job value", "value", "revenue", "deal value", "amount", "contract value", "job total"] },
  ],
};

const normalName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const ALL_NAMES = new Set(Object.values(FIELDS).flat().flatMap((f) => f.names));
export const readTable = (text: string): Table => parseCsv(text, (cells) => cells.filter((c) => ALL_NAMES.has(normalName(c))).length);

/** Which column holds what. The number is the column's place, or -1 for "not in this file". */
export type Mapping = Record<string, number>;
export function guessMapping(header: string[], kind: Kind): Mapping {
  const names = header.map(normalName), taken = new Set<number>(), mapping: Mapping = {};
  for (const field of FIELDS[kind]) {
    let at = -1;
    for (const name of field.names) { at = names.findIndex((n, i) => n === name && !taken.has(i)); if (at > -1) break; }
    if (at > -1) taken.add(at);
    mapping[field.id] = at;
  }
  return mapping;
}
/** A file with a status, a visit or a won date is a lead list. */
export function guessKind(header: string[]): Kind {
  const found = (kind: Kind) => { const m = guessMapping(header, kind); return FIELDS[kind].filter((f) => m[f.id] > -1).length; };
  const names = header.map(normalName);
  if (FIELDS.leads.filter((f) => ["id", "status", "visit", "won"].includes(f.id)).some((f) => f.names.some((n) => names.includes(n)))) return "leads";
  return found("spend") >= found("leads") ? "spend" : "leads";
}

export type Problem = { line: number; column: string; value: string; why: string; cells: string[] };
export type Result = { kind: Kind; spend: Spend[]; leads: Lead[]; good: number; problems: Problem[]; unsureDates: boolean; from: string | null; to: string | null };

/** A short, stable mark for a lead that has no number of its own. */
function mark(text: string): string {
  let h = 0xcbf29ce484222325n;
  for (const c of text) h = BigInt.asUintN(64, (h ^ BigInt(c.codePointAt(0)!)) * 0x100000001b3n);
  return h.toString(36);
}

export function readRows(table: Table, kind: Kind, mapping: Mapping, options: { platform: string; zone: string; order?: Order }): Result {
  const cell = (cells: string[], id: string) => (mapping[id] > -1 ? (cells[mapping[id]] ?? "").trim() : "");
  const columnName = (id: string) => (mapping[id] > -1 ? table.header[mapping[id]] : FIELDS[kind].find((f) => f.id === id)!.label);
  const found = dayOrder(table.rows.map((r) => cell(r.cells, "day"))), order = options.order ?? found.order;
  const problems: Problem[] = [], spend = new Map<string, Spend>(), leads = new Map<string, Lead>(), seen = new Map<string, number>(), repeats = new Map<string, number>();
  let good = 0;

  for (const { line, cells } of table.rows) {
    const bad = (id: string, why: string) => { problems.push({ line, column: columnName(id), value: cell(cells, id), why, cells }); };
    // Exports often end with a sum. Counting it would double everything.
    if (cells.some((c) => /^(grand )?totals?:?$/i.test(c))) { bad(kind === "spend" ? "cost" : "day", "This is a total, not a day."); continue; }
    const same = cells.join("\u0000"), twin = seen.get(same);
    if (twin !== undefined && !(kind === "leads" && mapping.id < 0)) { bad("day", `Exactly the same as line ${twin}.`); continue; }
    if (twin === undefined) seen.set(same, line);

    const day = readDay(cell(cells, "day"), order, options.zone);
    if ("why" in day) { bad("day", day.why); continue; }

    if (kind === "spend") {
      const campaign = cell(cells, "campaign"), cents = readMoney(cell(cells, "cost"));
      if (!campaign) { bad("campaign", "The campaign is missing."); continue; }
      if ("why" in cents) { bad("cost", cents.why); continue; }
      const platform = cell(cells, "platform") || options.platform, tag = normalTag(cell(cells, "tag")) || normalTag(campaign);
      const key = `${day.value}|${platform.toLowerCase()}|${tag}`, before = spend.get(key);
      if (before) before.cents += cents.value;
      else spend.set(key, { key, day: day.value, platform, campaign, tag, cents: cents.value });
    } else {
      const status = readStatus(cell(cells, "status"));
      if ("why" in status) { bad("status", status.why); continue; }
      const optional = (id: string) => { const raw = cell(cells, id); return raw ? readDay(raw, order, options.zone) : { value: null }; };
      const visit = optional("visit"), won = optional("won");
      if ("why" in visit) { bad("visit", visit.why); continue; }
      if ("why" in won) { bad("won", won.why); continue; }
      if (won.value && won.value < day.value) { bad("won", "Won before the first contact."); continue; }
      const raw = cell(cells, "value"), cents: ReturnType<typeof readMoney> = raw ? readMoney(raw) : { value: 0 };
      if ("why" in cents) { bad("value", cents.why); continue; }
      const isWon = status.value === "won" || (Boolean(won.value) && mapping.status < 0);
      // Without a lead number, equal rows are told apart by counting them. The same file then gives the same marks again.
      let key = cell(cells, "id");
      if (!key) { const n = repeats.get(same) ?? 0; repeats.set(same, n + 1); key = `row-${mark(`${same}#${n}`)}`; }
      const earlier = leads.get(key);
      if (earlier && cell(cells, "id")) { bad("id", `Lead ${key} is already in this file.`); continue; }
      const rawTag = cell(cells, "tag");
      leads.set(key, { key, day: day.value, tag: normalTag(rawTag), rawTag, status: isWon ? "won" : status.value, visit: visit.value, won: isWon ? won.value : null, cents: isWon ? cents.value : 0 });
    }
    good++;
  }
  const records = kind === "spend" ? [...spend.values()] : [...leads.values()], days = records.map((r) => r.day).sort();
  return { kind, spend: [...spend.values()], leads: [...leads.values()], good, problems, unsureDates: !found.sure, from: days[0] ?? null, to: days.at(-1) ?? null };
}
