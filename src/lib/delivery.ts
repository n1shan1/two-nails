import { addDays, dayIn, momentOf, monday, period } from "./days";
import { buildEmail } from "./email";
import { unknownNumbers } from "./note";
import { buildReport, span } from "./report";
import { now, type Run, type Workspace } from "./workspace";

/** Monday morning, on the clock of the business. */
export const HOUR = 7;

/** The first Monday at seven after a moment. */
export function nextDue(after: Date, zone: string): { day: string; at: Date } {
  let day = monday(dayIn(after, zone));
  while (momentOf(day, HOUR, zone) <= after) day = addDays(day, 7);
  return { day, at: momentOf(day, HOUR, zone) };
}

/** Why a report can't go out, or null. It is better to say so than to send a page of zeros. */
export function obstacle(ws: Workspace, week: string): string | null {
  const to = addDays(week, 6);
  if (!Object.values(ws.spend).some((s) => s.day >= week && s.day <= to)) return `There is no ad spend for ${period(week, to)}. Add the file for that week, then try again.`;
  if (ws.note !== null) {
    const wrong = unknownNumbers(ws.note, reportFor(ws, week));
    if (wrong.length) return `The note has a figure that isn’t in the report: ${wrong[0].text}. Correct the note, then try again.`;
  }
  return ws.mailDown ? "The mail server didn’t answer. Nothing was sent." : null;
}
const reportFor = (ws: Workspace, week: string) => { const today = dayIn(now(ws), ws.zone); return buildReport(ws, { ...span(ws, addDays(week, 7)), today }); };

/** Tries to send one week's report. A week that has been sent is never sent again, however often this runs. */
export function attempt(ws: Workspace, week: string): Workspace {
  const run = ws.runs.find((r) => r.week === week);
  if (!run || run.email) return ws;
  const why = obstacle(ws, week), at = now(ws).toISOString();
  const next: Run = why ? { ...run, tries: [...run.tries, { at, sent: false, why }] } : { ...run, tries: [...run.tries, { at, sent: true }], email: buildEmail(ws, reportFor(ws, week)) };
  // A note is written for one report. The next one starts from its own numbers.
  return { ...ws, note: why ? ws.note : null, runs: ws.runs.map((r) => (r === run ? next : r)) };
}

/** Moves the sample's clock to a moment and does everything that was due on the way. */
export function skipTo(ws: Workspace, moment: Date): Workspace {
  let state = ws;
  for (;;) {
    const due = nextDue(now(state), state.zone);
    if (due.at > moment) return { ...state, clock: moment.toISOString() };
    const week = addDays(due.day, -7);
    state = { ...state, clock: due.at.toISOString() };
    if (!state.runs.some((r) => r.week === week)) state = attempt({ ...state, runs: [{ week, due: due.at.toISOString(), tries: [] }, ...state.runs] }, week);
  }
}
