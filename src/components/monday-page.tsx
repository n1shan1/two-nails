"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { addDays, clock, dayIn, period } from "@/lib/days";
import { attempt, nextDue, obstacle, skipTo } from "@/lib/delivery";
import { buildEmail } from "@/lib/email";
import { buildReport, lastWeek, span } from "@/lib/report";
import { NEXT_FILES } from "@/lib/sample";
import { now, type Run } from "@/lib/workspace";
import { useWorkspace } from "./use-workspace";

export function MondayPage() {
  const { ws, change } = useWorkspace(), time = now(ws), due = nextDue(time, ws.zone), [chosen, setChosen] = useState<string | null>(null);
  const draft = useMemo(() => { const today = dayIn(now(ws), ws.zone); return buildEmail(ws, buildReport(ws, { ...span(ws, today), today })); }, [ws]);
  const run = ws.runs.find((r) => r.week === chosen && r.email), email = run?.email ?? draft, week = lastWeek(dayIn(time, ws.zone)).from, said = ws.runs.some((r) => r.week === week), why = run || said ? null : obstacle(ws, week);
  const spendMissing = ws.runs.some((r) => !r.email && r.tries.at(-1)?.why?.startsWith("There is no ad spend")), nextAdded = NEXT_FILES.every((n) => ws.files.some((f) => f.name === n));
  // Trying again takes a person a few minutes, so the sample's clock moves a little too.
  const retry = (r: Run) => { change((w) => attempt(w.clock ? { ...w, clock: new Date(+now(w) + 10 * 60_000).toISOString() } : w, r.week)); setChosen(r.week); };

  return <main className="tool monday-tool">
    <div className="tool-head"><h1>Monday email</h1><p>{ws.sample ? "The sample has its own clock, so you don’t have to wait for a Monday. Nothing is really sent." : "This is the email your report would become. A demo has no mail service, so nothing is sent. Copy the text, or send the PDF yourself."}</p></div>

    {ws.sample && <section className="paper schedule" aria-labelledby="clock-title">
      <h2 id="clock-title">It is {clock(time, ws.zone)}</h2>
      <p>The next report is due on {clock(due.at, ws.zone)}, and goes to {ws.recipient}.</p>
      <p className="acts"><button type="button" className="button" onClick={() => { change((w) => skipTo(w, nextDue(now(w), w.zone).at)); setChosen(addDays(due.day, -7)); }}>Skip ahead to Monday</button>
        <label className="check"><input type="checkbox" checked={ws.mailDown} onChange={(e) => change((w) => ({ ...w, mailDown: e.target.checked }))} />The mail server is down</label></p>
      <div role="status">{ws.runs.length > 0 && <ol className="log">{ws.runs.map((r) => <li key={r.week} data-sent={Boolean(r.email) || undefined}>
        <b>{period(r.week, addDays(r.week, 6))}</b>
        {r.tries.map((t, i) => <span key={i} className="try">{clock(t.at, ws.zone)}: {t.sent ? "sent" : `not sent. ${t.why}`}</span>)}
        <span className="acts">{r.email ? <button type="button" className="link" aria-pressed={chosen === r.week} onClick={() => setChosen(r.week)}>Show this email</button> : <><button type="button" className="button small" onClick={() => retry(r)}>Try again</button>{spendMissing && !nextAdded && <Link href="/files">Add the missing files</Link>}</>}</span>
      </li>)}</ol>}</div>
    </section>}

    <section className="mail" aria-labelledby="mail-title"><h2 id="mail-title">{run ? "The email that was sent" : ws.sample ? "The next email, as it looks now" : "Your email"}</h2>
      <p className="mail-subject"><strong>Subject</strong> {email.subject}</p>
      {why && <p className="warn">As it is now, this email wouldn’t go out. {why}</p>}
      <iframe title="The email" sandbox="" srcDoc={email.html} />
      <p className="acts"><button type="button" className="button plain" onClick={() => void navigator.clipboard?.writeText(`${email.subject}\n\n${email.text}`)}>Copy the text</button></p></section>
  </main>;
}
