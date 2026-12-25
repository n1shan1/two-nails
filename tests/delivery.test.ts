import { expect, test } from "vitest";
import { addDays, momentOf, monday } from "@/lib/days";
import { attempt, nextDue, skipTo } from "@/lib/delivery";
import { unknownNumbers, writeNote } from "@/lib/note";
import { buildReport } from "@/lib/report";
import { now } from "@/lib/workspace";
import { loaded, oneWeekLater } from "./files";

const skip = (ws: ReturnType<typeof loaded>) => skipTo(ws, nextDue(now(ws), ws.zone).at);

test("seven in the morning stays seven when the clocks change", () => {
  expect(momentOf("2026-10-26", 7, "America/New_York").toISOString()).toBe("2026-10-26T11:00:00.000Z");
  expect(momentOf("2026-11-02", 7, "America/New_York").toISOString()).toBe("2026-11-02T12:00:00.000Z");
  expect(monday("2026-12-20")).toBe("2026-12-14");
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
});

test("Monday's report goes out once", () => {
  const ws = skip(loaded());
  expect(ws.clock).toBe("2026-12-21T12:00:00.000Z");
  expect(ws.runs).toHaveLength(1);
  expect(ws.runs[0]).toMatchObject({ week: "2026-12-14", tries: [{ sent: true }] });
  expect(ws.runs[0].email!.subject).toMatch(/^Harrow & Pike Roofing: \d+ leads? and \d+ jobs? from the week of December 14 to December 20, 2026$/);
  expect(attempt(ws, "2026-12-14")).toBe(ws);
  expect(skipTo(ws, new Date("2026-12-21T12:00:00.000Z")).runs).toHaveLength(1);
});

test("without the week's spend it fails, says why, and can be tried again", () => {
  let ws = skip(skip(loaded()));
  expect(ws.runs).toHaveLength(2);
  expect(ws.runs[0]).toMatchObject({ week: "2026-12-21", tries: [{ sent: false, why: "There is no ad spend for December 21 to December 27, 2026. Add the file for that week, then try again." }] });
  expect(ws.runs[0].email).toBeUndefined();
  ws = attempt(ws, "2026-12-21");
  expect(ws.runs[0].tries.map((t) => t.sent)).toEqual([false, false]);
  ws = attempt(oneWeekLater(ws), "2026-12-21");
  expect(ws.runs[0].tries.map((t) => t.sent)).toEqual([false, false, true]);
  expect(ws.runs[0].email!.html).toContain("Harrow &amp; Pike Roofing");
});

test("a dead mail server and a made-up figure stop it too", () => {
  const down = skip({ ...loaded(), mailDown: true });
  expect(down.runs[0].tries[0].why).toContain("mail server");
  expect(attempt({ ...down, mailDown: false }, "2026-12-14").runs[0].email).toBeDefined();
  const wrong = skip({ ...loaded(), note: "We won 99 jobs." });
  expect(wrong.runs[0].tries[0].why).toContain("99");
  const right = attempt({ ...wrong, note: "We won 23 jobs." }, "2026-12-14");
  expect(right.runs[0].email!.html).toContain("We won 23 jobs.");
  expect(right.note).toBeNull();
});

test("skipping three weeks at once tries each Monday", () => expect(skipTo(loaded(), new Date("2027-01-05T12:00:00Z")).runs.map((r) => r.week)).toEqual(["2026-12-28", "2026-12-21", "2026-12-14"]));

test("an email can't be broken by a name in a file", () => {
  const ws = skip({ ...loaded(), business: '<img src=x onerror="alert(1)">' });
  expect(ws.runs[0].email!.html).not.toContain("<img");
});

test("the automatic note is right in every week of the sample", () => {
  const ws = oneWeekLater();
  for (let i = 0; i < 14; i++) {
    const to = addDays("2026-09-27", i * 7), report = buildReport(ws, { from: "2026-09-21", to, today: addDays(to, 1) });
    expect([to, unknownNumbers(writeNote(report), report)]).toEqual([to, []]);
  }
});

