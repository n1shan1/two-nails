import Link from "next/link";
import { Footer, Mark } from "@/components/shell";
import { NAME } from "@/content/site";

export default function NotFound() {
  return <><header className="top"><Link className="brand" href="/"><Mark />{NAME}</Link></header>
    <main className="tool words"><h1>There is no page at this address</h1><p>It may have a typing mistake.</p><p className="acts"><Link className="button" href="/">Go to the first page</Link><Link className="button plain" href="/report">Open the sample report</Link></p></main><Footer /></>;
}
