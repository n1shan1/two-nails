import type { Metadata } from "next";
import Link from "next/link";
import { Footer, Mark } from "@/components/shell";
import { NAME } from "@/content/site";

export const metadata: Metadata = { title: "Where your files go", description: "Your files are read in your own browser and are never uploaded." };

export default function Privacy() {
  return <>
    <header className="top"><Link className="brand" href="/"><Mark />{NAME}</Link></header>
    <main className="tool words"><h1>Where your files go</h1>
      <p>Your files stay on your device. The page reads them itself, and this site has no address that would accept an upload.</p>
      <h2>What is kept</h2>
      <p>For ad spend: the day, where it ran, the campaign, its tag and the amount. For leads: their number, the campaign tag, the status, the days and the job value. Names, phone numbers and other columns are not kept.</p>
      <h2>Where it is kept</h2>
      <p>In this browser’s own storage, on this device. “Delete my files” on the <Link href="/files">Files page</Link> removes it. Clearing this site’s data in the browser does the same.</p>
      <h2>What the server sees</h2>
      <p>Only that a page was opened, as every web server does. There are no cookies, no accounts, no analytics and no code from other companies.</p>
    </main>
    <Footer />
  </>;
}
