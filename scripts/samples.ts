// Writes the invented files in public/samples: npm run samples
// The random numbers start from a fixed seed, so the files are the same every time.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

let seed = 20261221;
const random = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = <T,>(all: T[]) => all[Math.floor(random() * all.length)];
const between = (a: number, b: number) => a + Math.floor(random() * (b - a + 1));
const START = Date.UTC(2026, 8, 21), DAYS = 91, LAST = 90; // September 21 to December 20, 2026: thirteen whole weeks.
const day = (n: number) => new Date(START + n * 86_400_000).toISOString().slice(0, 10);
const us = (n: number) => { const [y, m, d] = day(n).split("-"); return `${m}/${d}/${y}`; };
const dollars = (cents: number) => (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 });
const quote = (v: string) => (/[",;]/.test(v) ? `"${v}"` : v);

/** Splits an amount over some days, so that the parts add up to exactly the amount. */
function spread(total: number, days: number[]): Map<number, number> {
  const weights = days.map(() => 0.7 + random() * 0.6), all = weights.reduce((a, b) => a + b);
  const parts = days.map((d, i): [number, number] => [d, Math.round((total * weights[i]) / all)]);
  parts[0][1] += total - parts.reduce((s, [, c]) => s + c, 0);
  return new Map(parts);
}
const everyDay = Array.from({ length: DAYS }, (_, i) => i), nextWeek = everyDay.slice(0, 7).map((i) => i + DAYS);

// What each campaign costs and brings. All of it is invented.
type Plan = { tag: string; spend: Map<number, number>; more?: Map<number, number>; leads: number; visits: number; worth: number[]; spelled: string[]; next?: number };
const plans: Record<string, Plan> = {
  replacement: { tag: "roof-replacement", spend: spread(806_000, everyDay), more: spread(63_400, nextWeek), leads: 52, visits: 31, spelled: ["roof-replacement", "roof-replacement", "Roof_Replacement"], next: 4,
    worth: [1_485_000, 1_620_000, 1_190_000, 1_875_000, 1_340_000, 1_565_000, 1_280_000, 1_710_000, 1_455_000, 1_390_000, 1_825_000, 1_240_000, 1_530_000] },
  storm: { tag: "storm-damage", spend: spread(364_000, everyDay), more: spread(27_100, nextWeek), leads: 34, visits: 17, spelled: ["storm-damage", "storm%20damage"], next: 2, worth: [410_000, 985_000, 268_000, 742_000, 355_000] },
  check: { tag: "free-roof-check", spend: spread(507_000, everyDay), more: spread(39_800, nextWeek), leads: 211, visits: 33, spelled: ["free-roof-check", "free-roof-check", "utm_campaign=free-roof-check"], next: 15, worth: [96_000, 1_310_000, 184_000] },
  neighbors: { tag: "neighbors", spend: spread(218_000, everyDay), more: spread(16_500, nextWeek), leads: 53, visits: 11, spelled: ["neighbors-post"], next: 3, worth: [385_000, 640_000] },
  signs: { tag: "yard-sign", spend: new Map([[2, 98_000]]), leads: 17, visits: 9, spelled: ["yard-sign", "Yard Sign"], next: 1, worth: [1_265_000, 420_000] },
  postcard: { tag: "fall-postcard", spend: new Map([[14, 148_000], [49, 148_000]]), leads: 16, visits: 5, spelled: ["fall-postcard"], next: 1, worth: [] },
  truck: { tag: "radio-spot", spend: new Map([[28, 62_500], [35, 62_500]]), leads: 0, visits: 0, spelled: [], worth: [] },
  none: { tag: "", spend: new Map(), leads: 38, visits: 14, spelled: [""], next: 3, worth: [1_150_000, 325_000, 890_000, 215_000] },
};

const FIRST = ["Marguerite", "Dale", "Rosalind", "Curtis", "Imani", "Walter", "Noreen", "Hector", "Priya", "Glenn", "Tamsin", "Leroy", "Odette", "Marvin", "Yolanda", "Clifford"];
const LAST_NAMES = ["Dell", "Whitlock", "Okafor", "Brandt", "Sorrel", "Pruitt", "Halvorsen", "Quill", "Ramirez", "Tate", "Ashby", "Lindqvist", "Moreno", "Fenn"];
type Lead = { day: number; name: string; tag: string; status: string; visit: number | null; won: number | null; worth: number };

const leads: Lead[] = [];
for (const plan of Object.values(plans)) {
  // Postcards and signs bring leads after they are out, ads on every day.
  const starts = plan.spend.size && plan.spend.size < 7 ? [...plan.spend.keys()] : null;
  const arrives = () => (starts ? Math.min(LAST, pick(starts) + 2 + Math.floor(random() ** 1.7 * 34)) : between(0, LAST));
  const mine = Array.from({ length: plan.leads }, (): Lead => ({ day: arrives(), name: `${pick(FIRST)} ${pick(LAST_NAMES)}`, tag: pick(plan.spelled), status: "", visit: null, won: null, worth: 0 })).sort((a, b) => a.day - b.day);
  // A job needs time: only leads from the first ten weeks can have become one.
  const early = mine.filter((l) => l.day < 70), step = early.length / Math.max(plan.worth.length, 1);
  plan.worth.forEach((worth, i) => {
    const l = early[Math.floor((i + 0.2 + random() * 0.6) * step)];
    l.visit = l.day + between(1, 6);
    Object.assign(l, { status: "Won", won: Math.min(LAST, l.visit + between(3, 24)), worth });
  });
  const rest = mine.filter((l) => !l.status);
  for (let left = plan.visits - plan.worth.length; left > 0; left--) {
    const l = pick(rest.filter((r) => r.visit === null && r.day < LAST - 1));
    l.visit = l.day + between(1, 7);
  }
  for (const l of rest) {
    const age = LAST - l.day;
    if (l.visit !== null) l.status = l.visit > LAST ? "Booked" : age > 38 ? "Lost" : pick(["Quoted", "Quoted", "Booked"]);
    else l.status = age > 26 ? "Lost" : age > 6 ? pick(["Contacted", "Contacted", "Lost"]) : pick(["New", "Contacted"]);
  }
  leads.push(...mine);
}
leads.sort((a, b) => a.day - b.day);
const leadFile = (rows: Lead[]) => `${["Lead ID,Created,Customer,Campaign tag,Status,Visit,Won on,Job value", ...rows.map((l, i) => [`HP-${1041 + i}`, day(l.day), l.name, l.tag, l.status, l.visit === null ? "" : day(l.visit), l.won === null ? "" : day(l.won), l.worth ? `$${dollars(l.worth)}` : ""].map(quote).join(","))].join("\r\n")}\r\n`;

const out = join(import.meta.dirname, "../public/samples");
mkdirSync(out, { recursive: true });
const write = (name: string, text: string) => writeFileSync(join(out, name), text);

// 1. A clean export with a title above the header, as Google's reports have.
const google = (part: "spend" | "more", from: number[]) => ["Campaign report", `"${day(from[0])} to ${day(from.at(-1)!)}"`, "Day,Campaign,Campaign tag,Cost", ...from.flatMap((d) => [["Roof replacement", plans.replacement], ["Storm damage", plans.storm]].map(([name, p]) => `${day(d)},${name},${(p as Plan).tag},${((p as Plan)[part]!.get(d)! / 100).toFixed(2)}`))].join("\n") + "\n";
write("google-ads.csv", google("spend", everyDay));
// 2. The office's lead list.
write("leads.csv", leadFile(leads));
// 3. The messy one: kept by hand, with semicolons, other column names, and lines that can't be right.
const where: [string, string, Plan][] = [["Facebook", "Free roof check", plans.check], ["Nextdoor", "Neighbors", plans.neighbors], ["Yard signs", "Yard sign", plans.signs], ["Mail", "Fall postcard", plans.postcard], ["Radio", "Radio spot", plans.truck]];
const messy = everyDay.flatMap((d) => where.filter(([, , p]) => p.spend.has(d)).map(([platform, name, p]) => `${us(d)};${platform};${name};${p.tag.replaceAll("-", "_")};$${dollars(p.spend.get(d)!)}`));
messy.splice(9, 0, "09/31/2026;Facebook;Free roof check;free_roof_check;$54.10");
messy.splice(31, 0, messy[30]);
messy.splice(58, 0, "10/19/2026;Facebook;Free roof check;free_roof_check;n/a");
messy.splice(97, 0, ";Nextdoor;Neighbors;neighbors;$21.75");
messy.splice(120, 0, "11/18/2026;Facebook;Free roof check;free_roof_check;€48.00");
messy.push(`Total;;;;$${dollars(where.reduce((s, [, , p]) => s + [...p.spend.values()].reduce((a, b) => a + b, 0), 0))}`);
write("other-ads FINAL (2).csv", ["Reporting day;Where;Ad name;utm;Amount spent (USD)", ...messy].join("\r\n") + "\r\n");

// 4. One week later: new spend, and the whole lead list again with what has changed since.
const names: [string, string, Plan][] = [["Google", "Roof replacement", plans.replacement], ["Google", "Storm damage", plans.storm], ["Facebook", "Free roof check", plans.check], ["Nextdoor", "Neighbors", plans.neighbors]];
write("ads-week-of-december-21.csv", ["Date,Platform,Campaign,Campaign tag,Cost", ...nextWeek.flatMap((d) => names.map(([platform, name, p]) => `${day(d)},${platform},${name},${p.tag},${(p.more!.get(d)! / 100).toFixed(2)}`))].join("\n") + "\n");
const later = leads.map((l) => ({ ...l }));
for (const l of later.filter((r) => r.status === "Quoted" && r.tag.toLowerCase().includes("replacement")).slice(0, 2)) Object.assign(l, { status: "Won", won: DAYS + between(1, 3), worth: pick([1_410_000, 1_575_000]) });
for (const l of later.filter((r) => r.status === "New")) l.status = "Contacted";
const fresh = Object.values(plans).flatMap((p) => Array.from({ length: p.next ?? 0 }, (): Lead => ({ day: DAYS + between(0, 5), name: `${pick(FIRST)} ${pick(LAST_NAMES)}`, tag: p.spelled[0], status: pick(["New", "Contacted"]), visit: null, won: null, worth: 0 }))).sort((a, b) => a.day - b.day);
write("leads-december-27.csv", leadFile([...later, ...fresh]));
console.log(`${leads.length} leads, ${messy.length} lines in the messy file.`);
