import Link from "next/link";
import { MessyFile } from "@/components/messy-file";
import { Sheets } from "@/components/sheets";
import { Footer, Mark } from "@/components/shell";
import { Strings } from "@/components/strings";
import { NAME, MAKER } from "@/content/site";
import { period } from "@/lib/days";
import { threads } from "@/lib/report";
import { sampleReport, sampleText } from "@/lib/sample-server";
import { money, some } from "@/lib/words";

const { ws, report } = sampleReport();
const cheap = threads(report)[0], left = ws.files.reduce((n, f) => n + f.left, 0);

export default function Home() {
  return <>
    <header className="top">
      <Link className="brand" href="/"><Mark />{NAME}</Link>
      <nav aria-label="Main"><a href="#files">Files</a><a href="#report">Report</a><a href="#questions">Questions</a><Link className="button small" href="/report">Open the sample</Link></nav>
    </header>
    <main>
      <section className="hero">
        <h1>Cheap leads can be your most expensive jobs</h1>
        <div className="hero-text">
          <p>{NAME} puts your ad spend beside the jobs it won. You see what one won job costs in every campaign, in one report a week.</p>
          <p className="acts"><Link className="button" href="/report">Open the sample report</Link><Link className="button plain" href="/files">Try your own files</Link></p>
        </div>
        <Strings threads={threads(report)} caption={`${cheap.platform}’s leads cost least and its jobs cost most. Pull a string, or choose a campaign.`} />
        <p className="hero-note">Invented numbers for Harrow &amp; Pike Roofing, {period(report.from, report.to)}</p>
      </section>

      <section className="sheeted files" id="files" aria-labelledby="files-title">
        <MessyFile text={sampleText("other-ads FINAL (2).csv")}>
          <h2 id="files-title">Bring the files you already have</h2>
          <p>Download the spend from your ad accounts and the leads from wherever you keep them. Column names, separators and date styles are worked out for you. You see every line that can’t be used, and why, before anything is added.</p>
        </MessyFile>
      </section>

      <section className="sheeted report" id="report" aria-labelledby="report-title">
        <div className="lead">
          <h2 id="report-title">Five pages that answer one question</h2>
          <p>Which ads bring real jobs? The report is a web page, an email and a PDF. Put your agency’s logo and color on it.</p>
        </div>
        <div className="strip" role="region" aria-label="The five pages of the sample report" tabIndex={0}><div className="strip-pages" inert><Sheets head={ws} report={report} left={left} /></div></div>
        <p className="acts"><Link className="button" href="/report">Read the whole report</Link></p>
      </section>

      <section className="sheeted honest" aria-labelledby="honest-title">
        <h2 id="honest-title">It says what it doesn’t know</h2>
        <ul>
          <li><strong>{money(report.unmatched.spend)}</strong> went to campaigns that no lead could be matched to. The report shows it instead of hiding it.</li>
          <li><strong>{some(report.unmatched.leads, "lead")}</strong> carry no tag, or one that fits no campaign. If a tag looks like a typing mistake, you decide whether it is one.</li>
          <li><strong>{some(report.young, "lead is", "leads are")}</strong> too fresh to judge. Half of the jobs here took {report.daysToJob} days or more.</li>
          <li><strong>A made-up figure</strong> can’t slip into the note. Every number you type there has to be in the report, or it isn’t sent.</li>
        </ul>
      </section>

      <section className="sheeted week" aria-labelledby="week-title">
        <div className="lead">
          <h2 id="week-title">Monday at seven, or a reason why not</h2>
          <p>A report with zeros in it looks like bad news. So if last week’s spend is missing, nothing goes out. You see the reason, add the file and try again, and it is sent exactly once.</p>
          <p className="acts"><Link className="button plain" href="/monday">Let a week go by</Link></p>
        </div>
        <ol className="log">
          <li data-sent><b>December 21, 7:00 AM</b> Sent to the owner</li>
          <li><b>December 28, 7:00 AM</b> Not sent. There is no ad spend for December 21 to 27</li>
          <li data-sent><b>December 28, 8:10 AM</b> Tried again and sent</li>
        </ol>
      </section>

      <section className="sheeted questions" id="questions" aria-labelledby="questions-title">
        <h2 id="questions-title">Questions</h2>
        <div>
          <details><summary>Where do my files go?</summary><p>Nowhere. They are read by the page itself and stay in your browser. This site has no database and no upload address.</p></details>
          <details><summary>How does it know which ad a lead came from?</summary><p>By the campaign tag. You put it in the ad’s link once, and your form or lead list keeps it. “Roof_Replacement” and “roof%20replacement” count as the same tag.</p></details>
          <details><summary>What about calls and yard signs?</summary><p>Give each its own phone number, link or code, and write that tag beside the lead. Without a tag, a lead is counted, and listed as having no campaign.</p></details>
          <details><summary>Does it connect to Google or Facebook by itself?</summary><p>Not this version. It reads the files that both let you download. For a real client, those connections would be added.</p></details>
          <details><summary>Does the email really go out?</summary><p>Not here. You see the finished email, and the week passes on a clock you can move. Sending needs a mail service and a server, which a demo without accounts doesn’t have.</p></details>
        </div>
      </section>

      <section className="last">
        <h2>Which of your ads would fall?</h2>
        <p className="acts"><Link className="button" href="/files">Try your own files</Link><a className="button plain" href={`${MAKER.href}/#contact`}>Have it built for you</a></p>
      </section>
    </main>
    <Footer />
  </>;
}
