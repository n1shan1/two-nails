"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { midDay, period } from "@/lib/days";
import { fullName, tagOf, threads, type Campaign, type LostTag, type Report } from "@/lib/report";
import { cents, list, money, some } from "@/lib/words";
import { Strings } from "./strings";
import { useReport } from "./use-report";
import { useWorkspace } from "./use-workspace";

function Lost({ lost, campaigns, onMatch }: { lost: LostTag; campaigns: Campaign[]; onMatch: (tag: string) => void }) {
  const [to, setTo] = useState(lost.suggestion ?? ""), id = `to-${lost.tag}`, guess = campaigns.find((c) => c.tag === lost.suggestion);
  return <li><div><strong>{lost.raw}</strong><p>{some(lost.leads, "lead")}{lost.jobs ? `, ${some(lost.jobs, "job")} worth ${money(lost.revenue)}` : ""}. {guess ? `It looks like ${fullName(guess)}.` : "Nothing similar was found."}</p></div>
    <div className="pair"><label htmlFor={id}>Belongs to</label><select id={id} value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a campaign</option>{campaigns.map((c) => <option key={c.tag} value={c.tag}>{fullName(c)}</option>)}</select><button type="button" className="button small" disabled={!to} onClick={() => onMatch(to)}>Match</button></div></li>;
}

function Records({ c, report }: { c: Campaign; report: Report }) {
  const { ws } = useWorkspace(), [all, setAll] = useState(false);
  const leads = useMemo(() => Object.values(ws.leads).filter((l) => tagOf(l, ws.matches) === c.tag && l.day >= report.from && l.day <= report.to).sort((a, b) => Number(b.status === "won") - Number(a.status === "won") || b.day.localeCompare(a.day)), [ws, c.tag, report]);
  return <><div className="table" role="region" aria-label={`Leads of ${fullName(c)}`} tabIndex={0}><table><thead><tr><th scope="col">Lead</th><th scope="col">First contact</th><th scope="col">Visit</th><th scope="col">Status</th><th scope="col">Job value</th></tr></thead>
    <tbody>{leads.slice(0, all ? undefined : 15).map((l) => <tr key={l.key}><th scope="row">{l.key.startsWith("row-") ? "No number" : l.key}</th><td>{midDay(l.day)}</td><td>{l.visit ? midDay(l.visit) : "–"}</td><td>{l.status}</td><td>{l.cents ? cents(l.cents) : "–"}</td></tr>)}</tbody></table></div>
    {leads.length > 15 && !all && <button type="button" className="link" onClick={() => setAll(true)}>Show all {some(leads.length, "lead")}</button>}</>;
}

export function MatchPage() {
  const { ws, change } = useWorkspace(), report = useReport(), lines = useMemo(() => threads(report), [report]);
  const campaigns = useMemo(() => [...report.campaigns, ...report.silent], [report]), byHand = Object.entries(ws.matches), [said, setSaid] = useState("");
  const match = (from: LostTag, to: string) => { change((w) => ({ ...w, matches: { ...w.matches, [from.tag]: to } })); setSaid(`${some(from.leads, "lead")} now ${from.leads === 1 ? "belongs" : "belong"} to ${fullName(campaigns.find((c) => c.tag === to)!)}.`); };
  const undo = (tag: string) => { change((w) => { const { [tag]: _, ...matches } = w.matches; void _; return { ...w, matches }; }); setSaid("The match is undone."); };

  if (!campaigns.length) return <main className="tool"><div className="tool-head"><h1>Matching</h1><p>There is no ad spend from {period(report.from, report.to)}. Add a file with spend, and each campaign gets its nail here.</p></div><p className="acts"><Link className="button" href="/files">Add files</Link></p></main>;
  return <main className="tool">
    <div className="tool-head"><h1>Matching</h1><p>A lead belongs to a campaign if both carry the same tag. {some(report.total.leads, "lead")} {report.total.leads === 1 ? "is" : "are"} matched, and {report.unmatched.leads} {report.unmatched.leads === 1 ? "isn’t" : "aren’t"}.</p></div>
    <p role="status" className="done" hidden={!said}>{said}</p>
    {lines.length > 0 && <Strings threads={lines} caption={`${period(report.from, report.to)}. Choose a campaign to see its numbers.`} />}

    {(report.unmatched.tags.length > 0 || byHand.length > 0) && <section className="paper" aria-labelledby="lost-title"><h2 id="lost-title">{report.unmatched.tags.length ? "Tags that fit no campaign" : "Matched by you"}</h2>
      {report.unmatched.tags.length > 0 && <ul className="lost">{report.unmatched.tags.slice(0, 20).map((t) => <Lost key={t.tag} lost={t} campaigns={campaigns} onMatch={(to) => match(t, to)} />)}</ul>}
      {byHand.length > 0 && <>{report.unmatched.tags.length > 0 && <h3>Matched by you</h3>}<ul className="lost">{byHand.map(([from, to]) => <li key={from}><p><strong>{from}</strong> belongs to {fullName(campaigns.find((c) => c.tag === to) ?? { platform: "", name: to })}</p><button type="button" className="link" onClick={() => undo(from)}>Undo<span className="unseen"> the match of {from}</span></button></li>)}</ul></>}
    </section>}

    {report.silent.length > 0 && <p className="aside"><strong>{money(report.unmatched.spend)}</strong> went to {list(report.silent.map(fullName))}, and no lead carries a tag for {report.silent.length === 1 ? "it" : "them"}.</p>}

    <section className="paper" aria-labelledby="records-title"><h2 id="records-title">The leads behind each number</h2>
      <div className="records">{report.campaigns.map((c) => <details key={c.tag}><summary><strong>{fullName(c)}</strong><span>{some(c.leads, "lead")}, {some(c.jobs, "job")}</span></summary><Records c={c} report={report} /></details>)}</div></section>
    <p className="acts"><Link className="button" href="/report">See the report</Link></p>
  </main>;
}
