import { readable } from "@/lib/brand";
import { longDay, period, shortDay } from "@/lib/days";
import { writeNote } from "@/lib/note";
import { fullName as full, threads, type Campaign, type Numbers, type Report } from "@/lib/report";
import { cents, list, money, number, some, times } from "@/lib/words";
import type { Workspace } from "@/lib/workspace";
import { Lines, Sides } from "./strings";

type Head = Pick<Workspace, "business" | "brand" | "note">;
const PAGES = 5;

function Sheet({ n, head, children, title, id }: { n: number; head: Head; children: React.ReactNode; title: string; id: string }) {
  return <section className="sheet" aria-labelledby={id} style={{ "--brand": readable(head.brand.color) } as React.CSSProperties}>
    <h2 id={id} className="sheet-title">{title}</h2>
    <div className="sheet-body">{children}</div>
    <footer className="sheet-foot"><span>{head.business}</span><span>{head.brand.by && `Prepared by ${head.brand.by}`}</span><span>Page {n} of {PAGES}</span></footer>
  </section>;
}

/** Up to four names, so that a business with twenty campaigns still gets a sentence. */
const names = (all: string[]) => list(all.length > 4 ? [...all.slice(0, 3), some(all.length - 3, "other")] : all);

const Row = ({ name, n, quiet, back = true }: { name: React.ReactNode; n: Numbers; quiet?: boolean; back?: boolean }) => <tr data-quiet={quiet || undefined}>
  <th scope="row">{name}</th><td>{money(n.spend)}</td><td>{number(n.leads)}</td><td>{number(n.visits)}</td><td>{number(n.jobs)}</td><td>{money(n.revenue)}</td><td>{cents(n.perLead)}</td><td><strong>{money(n.perJob)}</strong></td><td>{back ? times(n.back) : times(null)}</td>
</tr>;

/** One mark is one lead: filled if it became a job, open if nobody knows yet, pale if it is over. */
function Weeks({ c }: { c: Campaign }) {
  const slot = 48, pitch = 8.6, wide = 5, tall = Math.min(12, Math.max(1, Math.ceil(Math.max(...c.weeks.map((w) => w.leads)) / wide))), height = tall * pitch;
  return <svg className="weeks" viewBox={`0 0 ${slot * c.weeks.length} ${height + 1}`} role="img" aria-label={`${full(c)}: ${c.weeks.map((w) => `${w.leads} in the week of ${shortDay(w.monday)}`).join(", ")}`}>
    <path d={`M0 ${height + 0.5}H${slot * c.weeks.length}`} />
    {c.weeks.map((w, i) => {
      const bars = w.leads > tall * wide; // Too many to draw one by one.
      if (bars) return <rect key={w.monday} className="over" x={i * slot} y={0} width={pitch * wide - 1} height={height} />;
      return Array.from({ length: w.leads }, (_, k) => {
        const kind = k < w.jobs ? "job" : k < w.jobs + w.open ? "open" : "over", x = i * slot + (k % wide) * pitch, y = height - pitch * (Math.floor(k / wide) + 1);
        return kind === "open" ? <rect key={`${i}-${k}`} className="open" x={x + 0.7} y={y + 0.7} width={5.8} height={5.8} /> : <rect key={`${i}-${k}`} className={kind} x={x} y={y} width={7.2} height={7.2} />;
      });
    })}
  </svg>;
}

/** The five pages. The screen, the printer and the first page of the site use the same ones. */
export function Sheets({ head, report, left }: { head: Head; report: Report; left: number }) {
  const { campaigns, silent, total, unmatched } = report, lines = threads(report), withJobs = campaigns.filter((c) => c.jobs);
  const cheap = lines[0], crossed = cheap && withJobs.length > 0 && withJobs[0].tag !== cheap.tag, few = campaigns.filter((c) => c.jobs > 0 && c.jobs < 5), odd = unmatched.tags.reduce((n, t) => n + t.leads, 0);
  return <>
    <Sheet n={1} head={head} id="page-1" title="Where the jobs came from">
      <div className="cover">
        {/* The logo is a picture from the visitor's own computer, so there is nothing to optimize. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {head.brand.logo ? <img src={head.brand.logo} alt={head.brand.by || "Logo"} /> : null}
        <p className="cover-name">{head.business}</p>
        <p>{period(report.from, report.to)}</p>
      </div>
      <p className="cover-sum">You spent {money(total.spend)}. It brought {some(total.leads, "lead")}, {some(total.jobs, "job")} and {money(total.revenue)} in work.</p>
      <p className="cover-note">{head.note ?? writeNote(report)}</p>
      <h3>The last week, {period(report.week.from, report.week.to)}</h3>
      <p>{money(report.week.spend)} went into ads. {report.week.leads ? `${some(report.week.leads, "lead")} came in, and ${some(report.week.visits, "visit")} ${report.week.visits === 1 ? "is" : "are"} booked or done.` : "No lead could be matched to them."} {report.week.jobs ? `${some(report.week.jobs, "job is", "jobs are")} already won.` : report.daysToJob ? `No job yet, which is normal: half of the jobs took ${some(report.daysToJob, "day")} or more.` : "No job yet."}</p>
    </Sheet>

    <Sheet n={2} head={head} id="page-2" title={!cheap ? "Nothing to compare yet" : crossed ? "The cheapest lead isn’t the cheapest job" : "Cheap leads, and cheap jobs too"}>
      {lines.length ? <>
        <p>On the left, the campaign with the cheapest leads is at the top. On the right, the one with the cheapest jobs. A line that falls, in red, belongs to a campaign whose leads look better than its jobs.</p>
        <div className="sheet-lines"><Sides threads={lines}><Lines threads={lines} /></Sides></div>
        {campaigns.some((c) => !c.jobs) && <p>{names(campaigns.filter((c) => !c.jobs).map(full))} {campaigns.filter((c) => !c.jobs).length === 1 ? "has" : "have"} no job yet, so there is no cost per job to show.</p>}
      </> : <p>As soon as one campaign has spend and leads, this page compares what a lead costs with what a job costs.</p>}
    </Sheet>

    <Sheet n={3} head={head} id="page-3" title="Every campaign in numbers">
      <div className="table" role="region" aria-label="Campaign numbers" tabIndex={0}><table>
        <thead><tr><th scope="col">Campaign</th><th scope="col">Spent</th><th scope="col">Leads</th><th scope="col">Visits</th><th scope="col">Jobs</th><th scope="col">Revenue</th><th scope="col">Per lead</th><th scope="col">Per job</th><th scope="col">Return</th></tr></thead>
        <tbody>
          {campaigns.map((c) => <Row key={c.tag} name={full(c)} n={c} />)}
          {silent.map((c) => <Row key={c.tag} name={<>{full(c)} <small>no matched lead</small></>} n={c} quiet />)}
        </tbody>
        <tfoot>
          <Row name="All ads" n={total} />
          <tr data-quiet><th scope="row">Leads without a campaign</th><td>–</td><td>{number(unmatched.leads)}</td><td>–</td><td>{number(unmatched.jobs)}</td><td>{money(unmatched.revenue)}</td><td>–</td><td>–</td><td>–</td></tr>
        </tfoot>
      </table></div>
      <dl className="how">
        <div><dt>Per lead</dt><dd>What was spent, divided by the matched leads.</dd></div>
        <div><dt>Per job</dt><dd>What was spent, divided by the jobs won from those leads.</dd></div>
        <div><dt>Return</dt><dd>Revenue from those jobs, divided by what was spent.</dd></div>
        <div><dt>A dash</dt><dd>There is nothing to divide by.</dd></div>
      </dl>
    </Sheet>

    <Sheet n={4} head={head} id="page-4" title="Every lead, week by week">
      <p className="legend"><span><i className="job" />became a job</span><span><i className="open" />still open</span><span><i className="over" />didn’t become a job</span></p>
      <div className="weekly">{campaigns.slice(0, 8).map((c) => <div key={c.tag}><h3>{full(c)}</h3><p>{some(c.leads, "lead")}, {some(c.jobs, "job")}</p><Weeks c={c} /></div>)}
        {campaigns.length > 0 && <p className="axis"><span>{shortDay(report.from)}</span><span>{shortDay(report.to)}</span></p>}</div>
      {campaigns.length === 0 && <p>No lead could be matched to a campaign in this period.</p>}
      {campaigns.length > 8 && <p>The {some(campaigns.length - 8, "campaign")} with the highest cost per job {campaigns.length === 9 ? "is" : "are"} on page 3 only.</p>}
    </Sheet>

    <Sheet n={5} head={head} id="page-5" title="What these numbers can’t tell you">
      <h3>Some leads are too fresh</h3>
      <p>{report.daysToJob === null ? "No job has a date yet, so nobody can say how long a lead takes to become one." : `Half of the jobs were won within ${some(report.daysToJob, "day")} of the first contact. ${report.young ? `${some(report.young, "open lead is", "open leads are")} younger than that and may still become jobs, so recent weeks look worse than they are.` : "No open lead is younger than that."}`}</p>
      <h3>Some money has no leads</h3>
      <p>{silent.length ? `${money(unmatched.spend)} went to ${names(silent.map(full))}. No lead carries a matching tag. The ads may have brought calls that nobody wrote down.` : "Every campaign has at least one matched lead."}</p>
      <h3>Some leads have no campaign</h3>
      <p>{unmatched.leads ? <>{some(unmatched.noTag.leads, "lead")} came in without a tag, for example by phone or from a neighbor{unmatched.noTag.jobs ? `, and ${some(unmatched.noTag.jobs, "job")} came from them` : ""}. {unmatched.earlier.leads ? `${some(unmatched.earlier.leads, "lead")} belong${unmatched.earlier.leads === 1 ? "s" : ""} to ${names(unmatched.earlier.names)}, which was paid for before this period. ` : ""}{unmatched.tags.length ? `${some(odd, "lead")} ${odd === 1 ? "has" : "have"} a tag that fits no campaign: ${list(unmatched.tags.slice(0, 5).map((t) => `“${t.raw}”`))}${unmatched.tags.length > 5 ? " and others" : ""}.` : ""}</> : "Every lead belongs to a campaign."}</p>
      <h3>Small numbers jump</h3>
      <p>{few.length ? `With one more job, ${list(few.slice(0, 3).map((c) => `${full(c)} would cost ${money(c.oneMore)} per job instead of ${money(c.perJob)}`))}. ${few.length > 3 ? `${some(few.length, "campaign")} have fewer than five jobs.` : "Decide on these after more jobs."}` : "Each campaign with jobs has at least five, so one job more or less changes little."}</p>
      <h3>Where the numbers come from</h3>
      <p>From the files that were added up to {longDay(report.today)}. {left ? `${some(left, "line was", "lines were")} left out, and each was shown with its reason.` : "No line was left out."} A job counts for the campaign of its first contact, in the week of that contact.</p>
    </Sheet>
  </>;
}
