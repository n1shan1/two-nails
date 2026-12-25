import { describe, expect, test } from "vitest";
import { parseCsv, toCsv } from "@/lib/csv";
import { guessKind, guessMapping, readRows, readTable } from "@/lib/import";
import { readFile } from "@/lib/sample";
import { normalTag, suggest } from "@/lib/tags";
import { dayOrder, readDay, readMoney, readStatus } from "@/lib/values";
import { addFile, difference } from "@/lib/workspace";
import { loaded, load, oneWeekLater, sampleText } from "./files";

const ZONE = "America/New_York", MESSY = "other-ads FINAL (2).csv";
const read = (text: string, name = "file.csv") => readFile(name, text, ZONE);

describe("CSV", () => {
  test("quotes, line breaks inside a cell, and the line numbers of a spreadsheet", () => {
    const t = parseCsv('\uFEFFa,b\r\n"one, two","say ""hi""\nthere"\r\n\r\n3,4\r\n', () => 0);
    expect(t.header).toEqual(["a", "b"]);
    expect(t.rows).toEqual([{ line: 2, cells: ["one, two", 'say "hi"\nthere'] }, { line: 5, cells: ["3", "4"] }]);
  });
  test.each([[";"], ["\t"], ["|"], [","]])("finds the separator %j", (s) => expect(parseCsv(`day${s}cost\n2026-12-01${s}5`, () => 0).rows[0].cells).toEqual(["2026-12-01", "5"]));
  test("finds the header under a title", () => {
    const t = readTable(sampleText("google-ads.csv"));
    expect(t.header).toEqual(["Day", "Campaign", "Campaign tag", "Cost"]);
    expect(t.skipped).toBe(2);
  });
  test("a file for a spreadsheet can't carry a formula", () => expect(toCsv([["=1+1", "-5", 'a "b"', "@x"]])).toBe('\'=1+1,-5,"a ""b""",\'@x\r\n'));
});

describe("amounts, dates and statuses", () => {
  test.each([["$1,204.50", 120450], ["1204.5", 120450], ["1.204,50", 120450], ["1,204", 120400], ["12,5", 1250], ["1,204,000", 120400000], ["0", 0], [".5", 50], ["USD 40", 4000], ["-0.00", 0]])("%s", (raw, cents) => expect(readMoney(raw)).toEqual({ value: cents }));
  test.each(["", "n/a", "€48.00", "-5", "(12.00)", "1.2.3,4,5", "12 EUR", "abc"])("refuses the amount %j", (raw) => expect(readMoney(raw)).toHaveProperty("why"));
  test.each([["2026-12-01", "2026-12-01"], ["12/01/2026", "2026-12-01"], ["12/1/26", "2026-12-01"], ["Dec 1, 2026", "2026-12-01"], ["Tuesday, December 1, 2026", "2026-12-01"], ["1 Dec 2026", "2026-12-01"], ["2026-12-01 14:30", "2026-12-01"], ["2026-12-01T03:00:00Z", "2026-11-30"]])("%s", (raw, day) => expect(readDay(raw, "month", ZONE)).toEqual({ value: day }));
  test.each(["", "09/31/2026", "2026-02-29", "soon", "13/13/2026"])("refuses the date %j", (raw) => expect(readDay(raw, "month", ZONE)).toHaveProperty("why"));
  test("one clear date in the column decides how all of them are read", () => {
    expect(dayOrder(["03/04/2026", "25/04/2026"])).toEqual({ order: "day", sure: true });
    expect(dayOrder(["03/04/2026", "04/25/2026"])).toEqual({ order: "month", sure: true });
    expect(dayOrder(["03/04/2026"])).toEqual({ order: "month", sure: false });
    expect(dayOrder(["2026-04-03"])).toEqual({ order: "month", sure: true });
  });
  test("statuses in other words", () => {
    expect(readStatus("Closed - Won")).toEqual({ value: "won" });
    expect(readStatus("")).toEqual({ value: "new" });
    expect(readStatus("Purple")).toHaveProperty("why");
  });
});

describe("tags", () => {
  test.each(["Roof_Replacement", "roof%20replacement", "roof+replacement", "https://example.com/?a=1&utm_campaign=roof-replacement#x", " utm_campaign=roof-replacement "])("%s", (raw) => expect(normalTag(raw)).toBe("roof-replacement"));
  test.each(["", "(not set)", "none", "https://example.com/roofs", "%"])("%j is no tag", (raw) => expect(normalTag(raw)).toBe(""));
  test("suggests a likely partner, and nothing when there is none", () => {
    expect(suggest("neighbors-post", ["roof-replacement", "neighbors", "storm-damage"])).toBe("neighbors");
    expect(suggest("roof-replacment", ["roof-replacement", "storm-damage"])).toBe("roof-replacement");
    expect(suggest("storm", ["roof-replacement", "storm-damage"])).toBe("storm-damage");
    expect(suggest("google", ["roof-replacement", "storm-damage"])).toBeNull();
  });
});

describe("columns", () => {
  test("knows renamed columns and what kind of file it is", () => {
    const t = readTable(sampleText(MESSY));
    expect(t.separator).toBe(";");
    expect(guessKind(t.header)).toBe("spend");
    expect(guessMapping(t.header, "spend")).toEqual({ day: 0, platform: 1, campaign: 2, tag: 3, cost: 4 });
    expect(guessKind(readTable(sampleText("leads.csv")).header)).toBe("leads");
  });
  test("a column that no one guessed can be chosen by hand", () => {
    const t = readTable("wann,was,wieviel\n2026-12-01,Dach,5"), result = readRows(t, "spend", { day: 0, campaign: 1, cost: 2, tag: -1, platform: -1 }, { platform: "Other", zone: ZONE });
    expect(result.spend).toMatchObject([{ day: "2026-12-01", tag: "dach", cents: 500 }]);
  });
});

describe("rows", () => {
  test("every line of the messy file is either counted or explained", () => {
    const text = sampleText(MESSY), result = read(text, MESSY);
    expect(result.problems.map((p) => [p.line, p.why])).toEqual([
      [11, "“09/31/2026” isn’t a day in the calendar."], [33, "Exactly the same as line 32."], [60, "“n/a” isn’t an amount."], [99, "The date is missing."], [122, "“€48.00” isn’t in US dollars."], [text.trim().split("\n").length, "This is a total, not a day."],
    ]);
    expect(result.good + result.problems.length).toBe(text.trim().split("\n").length - 1);
    // The total at the end of the file is what remains when the bad lines are gone.
    expect(result.spend.reduce((s, r) => s + r.cents, 0)).toBe(507_000 + 218_000 + 98_000 + 296_000 + 125_000);
  });
  test("several ads of one campaign on one day are added up", () => expect(read("Day,Campaign,Cost\n2026-12-01,Roofs,5\n2026-12-01,Roofs,7").spend).toMatchObject([{ cents: 1200 }]));
  test("a lead can't be won before it came in, and can't be there twice", () => {
    const r = read("Lead ID,Created,Tag,Status,Won on\n1,2026-12-05,a,Won,2026-12-01\n2,2026-12-05,a,New,\n2,2026-12-05,a,Lost,");
    expect(r.problems.map((p) => p.why)).toEqual(["Won before the first contact.", "Lead 2 is already in this file."]);
    expect(r.leads).toHaveLength(1);
  });
  test("a price on a lost lead isn't revenue", () => expect(read("Lead ID,Created,Tag,Status,Job value\n1,2026-12-05,a,Lost,$900").leads[0].cents).toBe(0));
});

describe("the same file twice", () => {
  test.each(["google-ads.csv", "leads.csv", MESSY])("%s changes nothing the second time", (name) => {
    const ws = loaded(), again = readFile(name, sampleText(name), ZONE);
    expect(difference(ws, again)).toEqual({ added: 0, changed: 0, same: again[again.kind].length });
    const after = addFile(ws, again, name);
    expect(after.spend).toEqual(ws.spend);
    expect(after.leads).toEqual(ws.leads);
  });
  test("also for leads without a number, where two equal rows are two leads", () => {
    const text = "Created,Tag,Status\n2026-12-05,a,New\n2026-12-05,a,New\n2026-12-06,a,New", first = read(text), ws = addFile(loaded(), first, "x.csv");
    expect(first.leads).toHaveLength(3);
    expect(difference(ws, read(text))).toEqual({ added: 0, changed: 0, same: 3 });
  });
  test("a newer lead list updates the leads that changed", () => {
    const [, [name, text]] = load(["ads-week-of-december-21.csv", "leads-december-27.csv"]), d = difference(loaded(), readFile(name, text, ZONE));
    expect(d.added).toBe(29);
    expect(d.changed).toBeGreaterThan(2);
    expect(d.changed).toBeLessThan(40);
    expect(Object.keys(oneWeekLater().leads)).toHaveLength(Object.keys(loaded().leads).length + 29);
  });
});
