# Two Nails

Shows which ads bring real jobs, in one weekly report. **Concept project:** Harrow & Pike Roofing, its campaigns, its customers and its numbers are invented, and nothing is really sent.

**The idea:** the campaign with the cheapest leads is often not the one with the cheapest jobs. A roofer marks a straight line by snapping a chalked string between two nails. Here, the left nail is what a lead cost, the right nail is what a won job cost, and the lines cross where the two disagree. A campaign without a job has only one nail, so its string hangs loose.

**Status:** all four steps of the plan are built: import, matching and numbers, report, weekly delivery. Live at https://two-nails.vercel.app since December 25, 2026. twonails.nishantdev.online follows once its two DNS records exist.

## Run it

Node 24 or later. There is no database, no account and no key.

```bash
npm install
npm run dev
```

Open http://localhost:3021.

| Command | What it does |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Types and lint |
| `npm test` | Unit tests: files, dates, amounts, tags, numbers, note, weekly runs |
| `npm run test:e2e` | Builds, then runs the browser tests on port 3141 |
| `LIVE=https://two-nails.vercel.app npx playwright test` | The same tests against the published site. All 41 passed on December 25, 2026 |
| `npm run samples` | Writes the invented files in `public/samples` again. Always the same ones |
| `npm run assets` | Makes the screenshots, the sample PDF, the link preview and the recording again |
| `npm run board` | Draws the plywood again |

`SITE_URL` is the only setting. It is the public address, used for the sitemap and link previews.

## Demo in three minutes

1. **The first page.** Pull a string with the mouse and let go. Choose *Free roof check*: the cheapest leads, the most expensive jobs.
2. **A messy file.** Choose *Read this file*, then *Read it again*. Nothing is counted twice.
3. **Matching.** Open *Matching*. The tag `neighbors-post` fits no campaign. Choose *Match*, and a new string is tied.
4. **Report.** Type "We won 99 jobs" into the note. The number isn't in the report, so it can't be printed. Then print the real one.
5. **Monday email.** Skip ahead to Monday: the email goes out. Skip ahead again: last week's spend is missing, so nothing is sent, and it says why. Add the two files of the next week, choose *Try again*, and it is sent once.

## Rules for the numbers

| Number | Rule |
| --- | --- |
| Cost per lead | Spend divided by matched leads |
| Cost per job | Spend divided by the jobs won from those leads |
| Return | Revenue from those jobs divided by spend |
| All ads | All the money counts, also what brought no lead |
| Nothing to divide by | A dash, never a zero |
| When a job counts | In the week of the lead's first contact, for the campaign of that contact |
| Too fresh to judge | Open leads that are younger than the time half of the jobs took |

Money is whole cents, and days are plain dates, so neither rounding nor a time zone can move them.

## Rules for files

- **Same file twice:** nothing changes. Spend has one record per day, place and campaign. Leads have one per lead number. Without a number, equal lines are told apart by counting them.
- **Newer file:** what changed is updated. Nothing is added up twice.
- **Several ads of one campaign on one day** are added up. Two lines that are exactly the same count once.
- **Dates like 3/4** are read by the order that the rest of the column proves. If nothing proves it, you are asked.
- **A total at the end**, another currency, a missing date or a day that doesn't exist is left out with its reason. These lines can be downloaded.
- **Columns that aren't needed**, such as names and phone numbers, aren't kept.

## How it is built

![Files are read in the browser, matched by campaign tag, and turned into one report that is shown, printed and emailed.](docs/how-it-works.svg)

- **Next.js 16, React 19, plain CSS.** No other packages at run time. `src/lib` has no React in it and holds every rule.
- **Everything runs in the visitor's browser** and is kept in IndexedDB. So anyone can try it with real files, and this site can't lose them.
- **One set of report pages** (`src/components/sheets.tsx`) for the screen, the printer and the first page. The numbers on the first page are calculated from the sample files when the site is built.
- **The strings** are one canvas and no library (`src/components/strings.tsx`). Without JavaScript, or on paper, they are SVG lines.
- **The email** is a table with inline styles, shown in a frame that may run nothing.

## Decisions

- **No database.** The plan for all projects names Supabase. Here a server would only add a place where strangers' customer lists end up. The cost: no two people can share a report, and no real schedule can run.
- **PDF by printing.** The browser makes better pages from the same HTML than a second layout would. The cost: the visitor chooses "Save as PDF" in the print window.
- **No AI.** The plan allowed an optional AI summary that is checked against the report. The note is written from the numbers by plain rules, and the check exists: any text, from a person or a model, may only contain figures from the report. It can't tell whether a correct figure is used in the right sentence.
- **Similar tags are offered, never joined by themselves.** A wrong match would be invisible in the result.
- **The first name was Snapline.** Several software products use it, so it was changed. For "Two Nails", a web search in December 2026 found no software by that name. That isn't a trademark check.

## Measured

On an Apple M2, with a production build, 25 December 2026:

| Check | Result |
| --- | --- |
| Unit tests | 94 pass, one report among them worked out by hand |
| Browser tests | 41 pass: 7 pages at 360, 768 and 1440 px with an accessibility check each, the whole story, printing, the keyboard |
| Sample report as PDF | 5 pages. With 20 campaigns, no more than 7 and nothing cut off |
| Lighthouse, simulated phone, one run | 100 in all four categories on the first page. Tool pages: 91 to 95 for speed, 100 for the rest |

**Not tested:** a real phone, Safari, Firefox, a paper printer, real exports from Google or Meta, and files with more than a few thousand lines.

## Known limits

- US dollars only, and one time zone for each business (New York by default).
- The email isn't sent, and the clock that skips ahead belongs to the sample. With your own files you get the finished email to copy.
- A client version needs a database, a login, a mail service, and connections to the ad accounts.

## License of the fonts

Big Shoulders and Sofia Sans are used under the SIL Open Font License, through `next/font`.
