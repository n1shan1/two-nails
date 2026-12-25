# See which ads bring jobs, not just leads

**Concept project** | Sales system

For a local business, or the small agency that runs its ads: Two Nails puts ad spend beside won jobs and writes one report a week.

[Live demo](https://two-nails.vercel.app) | [60-second recording](demo.webm) | [Sample report as PDF](sample-report.pdf)

![A plywood board. Costs per lead on the left, costs per job on the right, and chalk lines that cross between them.](images/desktop-landing.png)

## The problem

Ad accounts show what a lead costs. They don't know which lead became a job, because that is written down in the office. So a campaign with many cheap leads looks like the best one, even if hardly anybody buys.

## What I built

- An import that reads the files people really have, and explains every line it leaves out
- Matching by campaign tag, with a suggestion when a tag looks like a typing mistake
- A five-page report for the screen and for print, with the agency's logo and color
- A weekly email that goes out once, or says why it didn't

## Try it

1. On the first page, choose **Read this file**, then **Read it again**
2. Open **Matching** and choose **Match**: 53 leads find their campaign
3. Open **Monday email** and skip ahead twice. The second week has no spend file, so nothing is sent

## Key decisions

**Files stay in the browser.** Nobody should have to upload a customer list to try a demo. I gave up shared reports and a real schedule for it.

**What is missing is on the page.** Spend without leads, leads without a campaign and leads that are too fresh each have their own paragraph. The report looks less impressive, and nobody is misled by it.

**A figure must exist.** Every number in the note is compared with the report before it can be printed or sent. That would also stop an AI model from inventing one.

## What went wrong

When the sample moved on by one week, the yard signs dropped out of the 13-week period, because they had been paid for before it. Their leads were still coming in, and the report called them unknown. I saw it in a screenshot, not in a test. Such leads now have their own sentence, and a test.

## Results I measured

| Check | Result | How it was tested |
|---|---|---|
| Same file twice | 0 records added or changed | Three sample files, unit test |
| Bad lines | 6 of 193 left out, each with its reason | The messy sample file |
| Report on paper | 5 pages | PDF from Chromium, 25 December 2026 |
| Speed, simulated phone | 100 for the first page | Lighthouse, one run on an Apple M2 |

## What a client version would add

- Connections to Google Ads and Meta instead of files
- A database with a login for the owner and the agency
- A mail service, and a person who is told when a report fails

## Built with

Next.js, React, TypeScript, plain CSS, canvas and SVG. Vitest and Playwright for the tests.
