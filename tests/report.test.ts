import { describe, expect, test } from "vitest";
import { contrast, readable } from "@/lib/brand";
import { unknownNumbers, writeNote } from "@/lib/note";
import { buildReport, lastWeek, span, threads } from "@/lib/report";
import { readFile } from "@/lib/sample";
import { addFile, emptyWorkspace } from "@/lib/workspace";
import { loaded } from "./files";

const PERIOD = { from: "2026-12-07", to: "2026-12-20", today: "2026-12-21" };
const make = (spend: string, leads: string) => {
  const zone = "America/New_York";
  return addFile(addFile(emptyWorkspace(), readFile("spend.csv", `Day,Campaign,Tag,Platform,Cost\n${spend}`, zone), "spend.csv"), readFile("leads.csv", `Lead ID,Created,Tag,Status,Visit,Won on,Job value\n${leads}`, zone), "leads.csv");
};
const small = () => make(
  "2026-12-07,Roofs,roofs,Google,300\n2026-12-14,Roofs,roofs,Google,300.50\n2026-12-08,Checks,checks,Facebook,90\n2026-12-08,Radio,radio,Radio,50\n2026-12-01,Roofs,roofs,Google,999",
  ["1,2026-12-07,roofs,Won,2026-12-08,2026-12-10,$8000", "2,2026-12-08,roofs,Won,2026-12-09,2026-12-15,$4000", "3,2026-12-15,roofs,Lost,2026-12-16,,", "4,2026-12-16,roofs,New,,,", "5,2026-12-08,checks,Lost,,,", "6,2026-12-08,checks,Contacted,,,", "7,2026-12-19,checks,New,,,", "8,2026-12-10,chekcs,Quoted,2026-12-12,,", "9,2026-12-10,,Won,,2026-12-20,$500", "10,2026-12-01,roofs,Won,,2026-12-02,$9999"].join("\n"),
);

describe("a small example, worked out by hand", () => {
  // Roofs: 300.00 + 300.50 = 600.50 for 4 leads (150.13 each) and 2 jobs (300.25 each) worth 12,000: 19.98 times the spend.
  // Checks: 90.00 for 3 leads (30.00 each) and no job. Radio: 50.00 and no lead. December 1 is outside the period.
  const r = buildReport(small(), PERIOD);
  test("each campaign", () => {
    expect(r.campaigns.map((c) => [c.name, c.spend, c.leads, c.visits, c.jobs, c.revenue, c.open, c.perLead, c.perJob, c.back])).toEqual([
      ["Roofs", 60050, 4, 3, 2, 1_200_000, 1, 15013, 30025, 19.98],
      ["Checks", 9000, 3, 0, 0, 0, 2, 3000, null, 0],
    ]);
    expect(r.campaigns[0].oneMore).toBe(20017);
  });
  test("what matches nothing is shown, not dropped", () => {
    expect(r.silent).toMatchObject([{ name: "Radio", spend: 5000, perLead: null, perJob: null, back: 0 }]);
    expect(r.unmatched).toMatchObject({ spend: 5000, leads: 2, jobs: 1, revenue: 50_000, noTag: { leads: 1, jobs: 1, revenue: 50_000 } });
    expect(r.unmatched.tags).toEqual([{ tag: "chekcs", raw: "chekcs", leads: 1, jobs: 0, revenue: 0, suggestion: "checks" }]);
  });
  test("the totals hold all the money and all matched leads", () => {
    expect(r.total).toMatchObject({ spend: 74050, leads: 7, jobs: 2, revenue: 1_200_000, perLead: 10579, perJob: 37025, back: 16.21 });
    expect([...r.campaigns, ...r.silent].reduce((s, c) => s + c.spend, 0)).toBe(r.total.spend);
  });
  test("the last week, the weeks, and how long a job takes", () => {
    expect(r.week).toMatchObject({ from: "2026-12-14", to: "2026-12-20", spend: 30050, leads: 3, jobs: 0, perJob: null });
    expect(r.campaigns[0].weeks).toEqual([{ monday: "2026-12-07", spend: 30000, leads: 2, jobs: 2, open: 0 }, { monday: "2026-12-14", spend: 30050, leads: 2, jobs: 0, open: 1 }]);
    expect(r.daysToJob).toBe(7); // 3, 7 and 10 days.
    expect(r.young).toBe(2); // Leads 4 and 7. Lead 6 is 13 days old, lead 8 is 11.
  });
  test("a match by hand moves the lead over, and nothing is counted twice", () => {
    const ws = small(), m = buildReport({ ...ws, matches: { chekcs: "checks" } }, PERIOD);
    expect(m.campaigns.find((c) => c.tag === "checks")).toMatchObject({ leads: 4, visits: 1, perLead: 2250 });
    expect(m.unmatched.tags).toEqual([]);
    expect(m.total.leads + m.unmatched.leads).toBe(r.total.leads + r.unmatched.leads);
  });
});

test("leads of a campaign that was paid for before the period aren't called unknown", () => {
  const r = buildReport(make("2026-12-01,Signs,signs,Signs,90\n2026-12-08,Roofs,roofs,Google,50", "1,2026-12-09,signs,Won,,2026-12-15,$700\n2,2026-12-09,roofs,New,,,\n3,2026-12-09,sings,New,,,"), PERIOD);
  expect(r.unmatched.earlier).toEqual({ leads: 1, jobs: 1, revenue: 70_000, names: ["Signs"] });
  expect(r.unmatched.tags.map((t) => t.tag)).toEqual(["sings"]);
  expect(r.unmatched.leads).toBe(2);
});

test("nothing at all is still a report", () => {
  const r = buildReport(emptyWorkspace(), PERIOD);
  expect(r.total).toMatchObject({ spend: 0, leads: 0, perLead: null, perJob: null, back: null });
  expect(threads(r)).toEqual([]);
  expect(writeNote(r)).toContain("no ad spend");
});

test("weeks end on Sunday", () => {
  expect(lastWeek("2026-12-20")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  expect(lastWeek("2026-12-21")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
  expect(lastWeek("2026-12-26")).toEqual({ from: "2026-12-14", to: "2026-12-20" });
});

describe("the sample", () => {
  const ws = loaded(), today = "2026-12-20", r = buildReport(ws, { ...span(ws, today), today });
  test("tells its story", () => {
    expect([r.from, r.to]).toEqual(["2026-09-21", "2026-12-20"]);
    expect(r.campaigns.map((c) => [c.name, c.leads, c.jobs, c.perLead, c.perJob])).toEqual([
      ["Yard sign", 17, 2, 5765, 49000], ["Roof replacement", 52, 13, 15500, 62000], ["Storm damage", 34, 5, 10706, 72800], ["Free roof check", 211, 3, 2403, 169000], ["Fall postcard", 16, 0, 18500, null],
    ]);
    expect(r.silent.map((c) => c.name)).toEqual(["Neighbors", "Radio spot"]);
    expect(r.unmatched).toMatchObject({ spend: 343_000, leads: 91, tags: [{ tag: "neighbors-post", leads: 53, suggestion: "neighbors" }], noTag: { leads: 38, jobs: 4 } });
  });
  test("the picture: the cheapest lead hangs first on the left and last on the right, and no job means no second nail", () => {
    expect(threads(r).map((t) => [t.name, t.left, t.right])).toEqual([["Free roof check", 0, 3], ["Yard sign", 1, 0], ["Storm damage", 2, 2], ["Roof replacement", 3, 1], ["Fall postcard", 4, null]]);
  });
});

describe("the note", () => {
  const ws = loaded(), today = "2026-12-20", r = buildReport(ws, { ...span(ws, today), today });
  test("the written one only uses the report's numbers", () => {
    const note = writeNote(r);
    expect(note).toContain("“Facebook: Free roof check” has the cheapest leads, at $24.03 each, but a job from it costs $1,690.");
    expect(note).toContain("It won 13 jobs");
    expect(unknownNumbers(note, r)).toEqual([]);
  });
  test.each(["We spent $24,140 and won 23 jobs.", "Roof replacement brought 13 jobs since September 21, 2026.", "About $24.1k went out.", "A job costs $620 there.", "Thirteen weeks, five campaigns, two without a lead.", "One of them did well.", "It came back 24×."])("accepts: %s", (t) => expect(unknownNumbers(t, r)).toEqual([]));
  test.each([["We won 27 jobs.", "27"], ["Leads cost $19 each.", "$19"], ["Up 40% on last month.", "40%"], ["It came back 31x.", "31x"], ["Ten jobs came from mail.", "Ten"], ["$1,691 for a job", "$1,691"]])("finds the made-up figure in: %s", (t, wrong) => expect(unknownNumbers(t, r).map((w) => w.text)).toEqual([wrong]));
});

test("a client's color stays readable", () => {
  expect(readable("#1b4fb8")).toBe("#1b4fb8");
  for (const c of ["#ffee00", "#ffffff", "#7fd1c7"]) expect(contrast(readable(c), "#ffffff")).toBeGreaterThanOrEqual(4.5);
});
