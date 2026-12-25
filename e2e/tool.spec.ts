import { expect, test, type Page } from "@playwright/test";
import { pagesIn } from "./pdf";

const csv = (name: string, text: string) => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });
const choose = (page: Page, ...files: ReturnType<typeof csv>[]) => page.locator('input[type="file"]').first().setInputFiles(files);

test("the whole story: a week passes, the report can't go out, the files come, and it goes out once", async ({ page }) => {
  await page.goto("/monday");
  await expect(page.getByRole("heading", { name: "It is Sunday, December 20 at 6:00 PM" })).toBeVisible();
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await expect(page.getByText("Monday, December 21 at 7:00 AM: sent")).toBeVisible();
  await expect(page.frameLocator("iframe").getByRole("heading", { level: 1 })).toHaveText("Last week you spent $1,579 on ads. It brought 24 leads, and no job yet.");
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await expect(page.getByText("Monday, December 28 at 7:00 AM: not sent. There is no ad spend for December 21 to December 27, 2026.")).toBeVisible();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Monday, December 28 at 7:10 AM: not sent.")).toBeVisible();

  await page.getByRole("link", { name: "Add the missing files" }).click();
  await page.getByRole("button", { name: "Read it ads-week-of-december-21.csv" }).click();
  await page.getByRole("button", { name: "Add 28 days of spend" }).click();
  await expect(page.getByText("ads-week-of-december-21.csv: 28 added, 0 updated, 0 left out.")).toBeVisible();
  await page.getByRole("button", { name: "Read it leads-december-27.csv" }).click();
  await page.getByRole("button", { name: /^Add 29 and update \d+$/ }).click();

  await page.getByRole("link", { name: "Monday email" }).click();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Monday, December 28 at 7:20 AM: sent")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  await expect(page.locator(".mail-subject")).toContainText("from the week of December 21 to December 27, 2026");
  // It is all still there after the browser was closed.
  await page.reload();
  await expect(page.getByText("Monday, December 28 at 7:20 AM: sent")).toBeVisible();
});

test("a mail server that is down fails visibly and can be tried again", async ({ page }) => {
  await page.goto("/monday");
  await page.getByLabel("The mail server is down").check();
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await expect(page.getByText("The mail server didn’t answer. Nothing was sent.")).toBeVisible();
  await page.getByLabel("The mail server is down").uncheck();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("7:10 AM: sent")).toBeVisible();
});

test("the same file again adds nothing", async ({ page }) => {
  await page.goto("/files");
  await page.getByRole("button", { name: "Read again other-ads" }).click();
  await expect(page.getByText("0 days of spend are new, 0 changed since the last file, and 187 already there.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Nothing new to add" })).toBeDisabled();
});

test("matching by hand ties a new string, and can be undone", async ({ page }) => {
  await page.goto("/match");
  await expect(page.getByText("330 leads are matched, and 91 aren’t.")).toBeVisible();
  await expect(page.locator(".strings .side").first().getByRole("listitem")).toHaveCount(5);
  await page.getByRole("button", { name: "Match", exact: true }).click();
  await expect(page.getByText("53 leads now belong to Nextdoor: Neighbors.")).toBeVisible();
  await expect(page.getByText("383 leads are matched, and 38 aren’t.")).toBeVisible();
  await expect(page.locator(".strings .side").first().getByRole("listitem")).toHaveCount(6);
  await page.getByRole("button", { name: "Undo the match of neighbors-post" }).click();
  await expect(page.locator(".strings .side").first().getByRole("listitem")).toHaveCount(5);
});

test("each number opens its leads", async ({ page }) => {
  await page.goto("/match");
  await page.getByText("52 leads, 13 jobs").click();
  const rows = page.getByRole("region", { name: "Leads of Google: Roof replacement" }).getByRole("row");
  await expect(rows).toHaveCount(16);
  await expect(rows.filter({ hasText: "won" })).toHaveCount(13);
  await page.getByRole("button", { name: "Show all 52 leads" }).click();
  await expect(rows).toHaveCount(53);
});

test("the report prints on five pages, also with a long note and a logo", async ({ page }) => {
  await page.goto("/report");
  await expect(page.locator(".pages .sheet")).toHaveCount(5);
  expect(pagesIn(await page.pdf({ preferCSSPageSize: true }))).toBe(5);
  await page.getByLabel("Note on page 1").fill("We spent more on search this fall, and it paid off. ".repeat(20));
  await page.getByText("Name, logo and color").click();
  await page.getByLabel("Logo").setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="#0a7"/></svg>') });
  await page.getByLabel("Prepared by").fill("Larkhill Marketing");
  await expect(page.locator(".cover img")).toBeVisible();
  await expect(page.getByText("Prepared by Larkhill Marketing").first()).toBeVisible();
  expect(pagesIn(await page.pdf({ preferCSSPageSize: true }))).toBe(5);
});

test("with twenty campaigns nothing is cut off in print", async ({ page }) => {
  const names = Array.from({ length: 20 }, (_, i) => `Campaign ${String.fromCharCode(65 + i)}`), days = ["2026-12-07", "2026-12-14"];
  await page.goto("/files");
  await page.getByRole("button", { name: "Start with my own files" }).click();
  await page.clock.setFixedTime(new Date("2026-12-21T15:00:00Z"));
  await choose(page, csv("spend.csv", ["Day,Campaign,Cost", ...names.flatMap((n) => days.map((d) => `${d},${n},50`))].join("\n")), csv("leads.csv", ["Lead ID,Created,Campaign,Status", ...names.map((n, i) => `${i},2026-12-08,${n},${i % 2 ? "Won" : "New"}`)].join("\n")));
  await page.getByRole("button", { name: "Add 40 days of spend" }).click();
  await page.getByRole("button", { name: "Add 20 leads" }).click();
  await page.getByRole("link", { name: "Report" }).click();
  await expect(page.locator("#page-3 ~ .sheet-body tbody tr")).toHaveCount(20);
  await page.emulateMedia({ media: "print" });
  expect(await page.locator(".pages").evaluate((p) => [...p.querySelectorAll("*")].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === "hidden").length)).toBe(0);
  expect(pagesIn(await page.pdf({ preferCSSPageSize: true }))).toBeLessThanOrEqual(7);
});

test("a figure that isn't in the report can't be printed or sent", async ({ page }) => {
  await page.goto("/report");
  await page.getByLabel("Note on page 1").fill("We won 99 jobs for $620 each.");
  await expect(page.getByText("99 isn’t in the report. Correct it before you print or send.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Print or save as PDF" })).toBeDisabled();
  await page.getByRole("link", { name: "Monday email" }).click();
  await page.getByRole("button", { name: "Skip ahead to Monday" }).click();
  await expect(page.getByText("The note has a figure that isn’t in the report: 99.")).toBeVisible();
});

test("a light brand color is darkened for text", async ({ page }) => {
  await page.goto("/report");
  await page.getByText("Name, logo and color").click();
  await page.getByLabel("Color").fill("#ffdd00");
  await expect(page.getByText("Text uses a darker shade of it")).toBeVisible();
  await expect(page.locator(".sheet-title").first()).not.toHaveCSS("color", "rgb(255, 221, 0)");
});

test("own files: columns with foreign names, dates that can be read in two ways, and what isn't kept", async ({ page }) => {
  await page.goto("/files");
  await page.getByRole("button", { name: "Start with my own files" }).click();
  await expect(page.getByText("They stay in this browser.")).toBeVisible();
  await choose(page, csv("costs.csv", "wann,was,wieviel,chef\n03/04/2026,Dach,5\n03/05/2026,Dach,7,Bo"));
  await expect(page.getByText("Choose a column for day, campaign, and cost.")).toBeVisible();
  await page.getByLabel("Day", { exact: true }).selectOption({ label: "wann" });
  await page.getByLabel("Campaign", { exact: true }).selectOption({ label: "was" });
  await page.getByLabel("Cost", { exact: true }).selectOption({ label: "wieviel" });
  await expect(page.getByText("Not used and not kept: chef.")).toBeVisible();
  await expect(page.getByText("from March 4 to March 5, 2026")).toBeVisible();
  await page.getByLabel("Dates like 03/04/2026 can be read in two ways").selectOption({ label: "The day comes first" });
  await expect(page.getByText("from April 3 to May 3, 2026")).toBeVisible();
  await page.getByRole("button", { name: "Add 2 days of spend" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("What was added")).toHaveCount(0);
});

test("a wrong kind of file gets an answer, and the bad lines can be downloaded", async ({ page }) => {
  await page.goto("/files");
  await choose(page, csv("book.xlsx", "PK\u0003\u0004"), csv("empty.csv", " "));
  await expect(page.locator(".warn").filter({ hasText: "book.xlsx is a spreadsheet. Save it as CSV first." })).toContainText("empty.csv has no text");
  await page.getByRole("button", { name: "Read again other-ads" }).click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download these lines with their reasons" }).click()]);
  const text = (await (await import("node:fs/promises")).readFile((await file.path())!, "utf8"));
  expect(text.split("\r\n")[1]).toBe("11,“09/31/2026” isn’t a day in the calendar.,09/31/2026,Facebook,Free roof check,free_roof_check,$54.10");
});

test("nothing leaves the browser, and own files are deleted only after a second question", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => { if (r.method() !== "GET") sent.push(r.url()); });
  await page.goto("/files");
  await page.getByRole("button", { name: "Start with my own files" }).click();
  await choose(page, csv("spend.csv", "Day,Campaign,Cost\n2026-12-01,Secret,5"));
  await page.getByRole("button", { name: "Add 1 day of spend" }).click();
  await expect(page.getByText("spend.csv: 1 added")).toBeVisible();
  await page.waitForTimeout(150); // The browser needs about 15 ms to store it.
  await page.reload();
  await page.getByRole("button", { name: "Delete my files" }).click();
  await expect(page.getByText("This deletes your files from this browser.")).toBeVisible();
  await page.getByRole("button", { name: "Delete them" }).click();
  await expect(page.getByText("What was added")).toHaveCount(0);
  expect(sent).toEqual([]);
});

test("the tool works with the keyboard alone", async ({ page }) => {
  await page.goto("/files");
  await page.getByRole("button", { name: "Read it ads-week-of-december-21.csv" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Add 28 days of spend" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".done")).toBeFocused();
  await page.getByRole("link", { name: "Matching", exact: true }).focus();
  await page.keyboard.press("Enter");
  await page.locator(".strings .side button").first().focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".strings figcaption")).toContainText("Facebook: Free roof check");
});
