import { period } from "./days";
import { fullName as full, type Campaign, type Report } from "./report";
import { cents, list, money, some, times } from "./words";

/** Every number that the report contains, by kind. */
function numbersIn(report: Report) {
  const amounts = new Set<number>(), counts = new Set<number>(), rates = new Set<number>();
  const take = (n: Partial<Campaign>) => {
    for (const v of [n.spend, n.revenue, n.perLead, n.perJob, n.oneMore]) if (typeof v === "number") amounts.add(v);
    for (const v of [n.leads, n.visits, n.jobs, n.open]) if (typeof v === "number") counts.add(v);
    if (typeof n.back === "number") rates.add(n.back);
  };
  for (const c of [...report.campaigns, ...report.silent]) take(c);
  take(report.total); take(report.week); take(report.unmatched); take(report.unmatched.noTag); take(report.unmatched.earlier); for (const t of report.unmatched.tags) take(t);
  counts.add(report.young).add(report.campaigns.filter((c) => !c.jobs).length).add(Math.max(0, report.campaigns.filter((c) => !c.jobs).length - 1)).add(report.campaigns.length).add(report.silent.length).add(report.campaigns.length + report.silent.length).add(report.campaigns[0]?.weeks.length ?? 0);
  if (report.daysToJob !== null) counts.add(report.daysToJob);
  return { amounts, counts, rates };
}

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const MONTH = "(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)\\.?";
const DATES = new RegExp(`${MONTH} \\d{1,2}(?:, \\d{4})?|\\d{4}-\\d\\d-\\d\\d|\\b20\\d\\d\\b`, "g");
// "one" is missing on purpose: in "one of them" it isn't a figure.
const FIGURES = new RegExp(`\\$\\s?\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:k|m|thousand|million)\\b)?|\\d[\\d,]*(?:\\.\\d+)?(?:\\s?(?:×|x\\b|%|percent\\b|times\\b|dollars\\b|k\\b))?|\\b(?:${WORDS.filter((w) => w !== "one").join("|")})\\b`, "gi");

export type Wrong = { text: string; at: number };

/**
 * Finds figures in a text that the report doesn't contain. It protects the reader from a typing mistake,
 * and from an AI model that makes a number up: only calculated numbers may appear next to calculated numbers.
 */
export function unknownNumbers(text: string, report: Report): Wrong[] {
  const { amounts, counts, rates } = numbersIn(report), wrong: Wrong[] = [];
  const quiet = [...report.campaigns, ...report.silent].reduce((t, c) => t.replaceAll(full(c), (n) => " ".repeat(n.length)), text).replace(DATES, (d) => " ".repeat(d.length));
  for (const m of quiet.matchAll(FIGURES)) {
    const raw = m[0], word = WORDS.indexOf(raw.toLowerCase()), value = word > -1 ? word : Number(raw.replace(/[^\d.]/g, "")), decimals = (/\.(\d+)/.exec(raw)?.[1] ?? "").length;
    let known: boolean;
    if (/%|percent/i.test(raw)) known = false; // The report has no percentages.
    else if (/\$|dollars/i.test(raw)) {
      const scale = /k|thousand/i.test(raw) ? 1e3 : /m\b|million/i.test(raw) ? 1e6 : 1, step = scale / 10 ** decimals * 100;
      known = [...amounts].some((a) => Math.round(a / step) === Math.round((value * scale * 100) / step));
    } else if (/×|x$|times/i.test(raw)) known = [...rates].some((r) => Math.abs(r - value) <= 0.5 / 10 ** decimals + 1e-9);
    else known = !decimals && counts.has(value);
    if (!known) wrong.push({ text: raw, at: m.index });
  }
  return wrong;
}

/** Three or four sentences from the numbers, with no opinion that the numbers don't carry. */
export function writeNote(report: Report): string {
  const { campaigns, total, unmatched } = report, withJobs = campaigns.filter((c) => c.jobs), best = withJobs[0], cheap = campaigns.toSorted((a, b) => a.perLead! - b.perLead!)[0];
  if (!total.spend) return `There is no ad spend from ${period(report.from, report.to)}, so there is nothing to compare yet.`;
  const lines = [`From ${period(report.from, report.to)}, ${money(total.spend)} in ads brought ${some(total.leads, "lead")} and ${some(total.jobs, "job")} worth ${money(total.revenue)}.`];
  if (best && cheap && best !== cheap) {
    lines.push(cheap.perJob === null
      ? `“${full(cheap)}” has the cheapest leads, at ${cents(cheap.perLead)} each, but no job yet.`
      : `“${full(cheap)}” has the cheapest leads, at ${cents(cheap.perLead)} each, but a job from it costs ${money(cheap.perJob)}.`);
    const most = withJobs.toSorted((a, b) => b.jobs - a.jobs)[0];
    lines.push(most === cheap || most.perLead! <= cheap.perLead!
      ? `“${full(best)}” has the lowest cost per job, at ${money(best.perJob)}.`
      : `“${full(most)}” costs ${cents(most.perLead)} for a lead and ${money(most.perJob)} for a job. It won ${some(most.jobs, "job")} and brought back ${times(most.back)} what it cost.`);
  } else if (best) lines.push(`“${full(best)}” has the cheapest leads and the cheapest jobs, at ${money(best.perJob)} each.`);
  const empty = campaigns.filter((c) => !c.jobs && c !== cheap);
  if (empty.length) lines.push(`${empty.length > 3 ? `${some(empty.length, "other campaign")}` : list(empty.map((c) => `“${full(c)}”`))} ${empty.length === 1 ? "has" : "have"} leads but no job yet.`);
  if (report.young) lines.push(`${some(report.young, "lead is", "leads are")} still too fresh to judge.`);
  if (unmatched.spend) lines.push(`${money(unmatched.spend)} went to campaigns that no lead could be matched to.`);
  return lines.join(" ");
}
