import Link from "next/link";
import { MAKER, NAME } from "@/content/site";

export const Mark = () => <svg className="mark" viewBox="0 0 64 26" aria-hidden="true"><path d="M8 13 56 13" /><circle cx="8" cy="13" r="7" /><circle cx="56" cy="13" r="7" /></svg>;

export function Footer() {
  return <footer className="foot">
    <div className="stamp"><strong>Concept project</strong><span>{NAME} isn’t for sale. Harrow &amp; Pike Roofing, its campaigns, its customers and its numbers are invented.</span></div>
    <p>Designed and built by <a href={MAKER.href}>{MAKER.name}</a>. <a href={`${MAKER.href}/#contact`}>Ask for something like it</a></p>
    <p><Link href="/privacy">Where your files go</Link></p>
  </footer>;
}
