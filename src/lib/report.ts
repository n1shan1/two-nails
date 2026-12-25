import { addDays, daysBetween, monday } from "./days";
import type { Lead, Spend } from "./import";
import { suggest } from "./tags";
import type { Workspace } from "./workspace";

/** Money is whole cents everywhere. */
export type Numbers = { spend: number; leads: number; visits: number; jobs: number; revenue: number; open: number; perLead: number | null; perJob: number | null; back: number | null };
export type Week = { monday: string; spend: number; leads: number; jobs: number; open: number };
export type Campaign = Numbers & { tag: string; name: string; platform: string; weeks: Week[]; oneMore: number | null };
export type LostTag = { tag: string; raw: string; leads: number; jobs: number; revenue: number; suggestion: string | null };
export type Report = {
  from: string; to: string; today: string;
  /** Campaigns with spend and with leads, the lowest cost per job first. Without a job, they come last. */
  campaigns: Campaign[];
  /** Campaigns with spend and not one matched lead. */
  silent: Campaign[];
  total: Numbers;
  unmatched: { spend: number; leads: number; jobs: number; revenue: number; tags: LostTag[]; noTag: { leads: number; jobs: number; revenue: number };
    /** Leads of campaigns whose spend was before this period, like yard signs that still bring calls. */
    earlier: { leads: number; jobs: number; revenue: number; names: string[] } };
  /** How long it took from the first contact to the job, for half of the jobs. */
  daysToJob: number | null;
  /** Open leads that are younger than that. */
  young: number;
  week: Numbers & { from: string; to: string };
};

/** If there is nothing to divide by, there is no number. The page shows a dash. */
const per = (top: number, bottom: number) => (bottom > 0 ? Math.round(top / bottom) : null);
const visited = (l: Lead) => Boolean(l.visit) || l.status === "booked" || l.status === "quoted" || l.status === "won";
const isOpen = (l: Lead) => l.status !== "won" && l.status !== "lost";
const sum = <T,>(all: T[], of: (one: T) => number) => all.reduce((n, one) => n + of(one), 0);

function count(spend: number, leads: Lead[]): Numbers {
  const jobs = leads.filter((l) => l.status === "won"), revenue = sum(jobs, (j) => j.cents);
  return {
    spend, leads: leads.length, visits: leads.filter(visited).length, jobs: jobs.length, revenue, open: leads.filter(isOpen).length,
    perLead: per(spend, leads.length), perJob: per(spend, jobs.length), back: spend > 0 ? Math.round((revenue / spend) * 100) / 100 : null,
  };
}

/** The tag a lead counts for: its own, or the one a person has matched it with. */
export const tagOf = (lead: Lead, matches: Record<string, string>) => matches[lead.tag] ?? lead.tag;

/** The last whole week, Monday to Sunday. On a Sunday, it's the week that ends today. */
export const lastWeek = (today: string) => { const to = addDays(monday(addDays(today, 1)), -1); return { from: addDays(to, -6), to }; };
export function span(ws: Workspace, today: string, weeks = 13) {
  const { to } = lastWeek(today), first = [...Object.values(ws.spend), ...Object.values(ws.leads)].map((r) => r.day).sort()[0];
  const wanted = addDays(to, 1 - 7 * weeks);
  return { from: first && first > wanted && first <= to ? monday(first) : wanted, to };
}

export function buildReport(ws: Pick<Workspace, "spend" | "leads" | "matches">, { from, to, today }: { from: string; to: string; today: string }): Report {
  const within = (r: { day: string }) => r.day >= from && r.day <= to;
  const spend = Object.values(ws.spend).filter(within), leads = Object.values(ws.leads).filter(within);
  const mondays = Array.from({ length: Math.ceil((daysBetween(monday(from), to) + 1) / 7) }, (_, i) => addDays(monday(from), i * 7));

  const spendBy = Map.groupBy(spend, (s) => s.tag), leadsBy = Map.groupBy(leads, (l) => tagOf(l, ws.matches));
  const all = [...spendBy].map(([tag, rows]): Campaign => {
    const mine = leadsBy.get(tag) ?? [], numbers = count(sum(rows, (s: Spend) => s.cents), mine), last = rows.reduce((a, b) => (b.day > a.day ? b : a));
    return {
      ...numbers, tag, name: last.campaign, platform: last.platform, oneMore: per(numbers.spend, numbers.jobs + 1),
      weeks: mondays.map((m) => { const here = mine.filter((l) => monday(l.day) === m); return { monday: m, spend: sum(rows.filter((s) => monday(s.day) === m), (s) => s.cents), leads: here.length, jobs: here.filter((l) => l.status === "won").length, open: here.filter(isOpen).length }; }),
    };
  });
  const order = (a: Campaign, b: Campaign) => (a.perJob ?? Infinity) - (b.perJob ?? Infinity) || b.spend - a.spend || a.tag.localeCompare(b.tag);
  const campaigns = all.filter((c) => c.leads).sort(order), silent = all.filter((c) => !c.leads).sort(order);

  const before = new Map(Object.values(ws.spend).filter((s) => !spendBy.has(s.tag)).map((s) => [s.tag, s]));
  const lost = [...leadsBy].filter(([tag]) => !spendBy.has(tag)), known = [...spendBy.keys()], old = lost.filter(([tag]) => before.has(tag));
  const add = (rows: Lead[]) => { const n = count(0, rows); return { leads: n.leads, jobs: n.jobs, revenue: n.revenue }; };
  const tags = lost.filter(([tag]) => tag && !before.has(tag)).map(([tag, rows]): LostTag => ({ tag, raw: rows[0].rawTag || tag, ...add(rows), suggestion: suggest(tag, known) }))
    .sort((a, b) => b.leads - a.leads || a.tag.localeCompare(b.tag));
  const lostLeads = lost.flatMap(([, rows]) => rows), matched = [...leadsBy].filter(([tag]) => spendBy.has(tag)).flatMap(([, rows]) => rows);

  const waits = leads.filter((l) => l.status === "won" && l.won).map((l) => daysBetween(l.day, l.won!)).sort((a, b) => a - b);
  const daysToJob = waits.length ? waits[Math.floor((waits.length - 1) / 2)] : null, week = { from: addDays(to, -6), to }, inWeek = (r: { day: string }) => r.day >= week.from;
  return {
    from, to, today, campaigns, silent,
    // All the money counts here, also what brought no lead. It was spent all the same.
    total: count(sum(spend, (s) => s.cents), matched),
    unmatched: { spend: sum(silent, (c) => c.spend), ...add(lostLeads), tags, noTag: add(leadsBy.get("") ?? []),
      earlier: { ...add(old.flatMap(([, rows]) => rows)), names: old.map(([tag]) => { const s = before.get(tag)!; return fullName({ platform: s.platform, name: s.campaign }); }) } },
    daysToJob, young: daysToJob === null ? 0 : leads.filter((l) => isOpen(l) && daysBetween(l.day, today) < daysToJob).length,
    week: { ...count(sum(spend.filter(inWeek), (s) => s.cents), matched.filter(inWeek)), ...week },
  };
}

/** "Google: Storm damage", but "Yard signs" instead of "Yard signs: Yard sign". */
export function fullName({ platform, name }: { platform: string; name: string }): string {
  const a = platform.toLowerCase(), b = name.toLowerCase();
  return a.startsWith(b) ? platform : b.startsWith(a) ? name : `${platform}: ${name}`;
}

/** For the picture: each campaign's place by cost per lead on the left, and by cost per job on the right. */
export type Thread = { tag: string; name: string; platform: string; perLead: number; perJob: number | null; left: number; right: number | null; jobs: number };
export function threads(report: Report, most = 8): Thread[] {
  const shown = report.campaigns.toSorted((a, b) => b.spend - a.spend).slice(0, most);
  const left = shown.toSorted((a, b) => a.perLead! - b.perLead!), right = shown.filter((c) => c.perJob !== null).sort((a, b) => a.perJob! - b.perJob!);
  return left.map((c, i) => ({ tag: c.tag, name: c.name, platform: c.platform, perLead: c.perLead!, perJob: c.perJob, jobs: c.jobs, left: i, right: c.perJob === null ? null : right.indexOf(c) }));
}
