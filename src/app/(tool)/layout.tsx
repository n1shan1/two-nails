import Link from "next/link";
import { preload } from "react-dom";
import { Footer, Mark } from "@/components/shell";
import { ToolNav } from "@/components/tool-nav";
import { WorkspaceProvider } from "@/components/use-workspace";
import { NAME } from "@/content/site";
import { FIRST_FILES } from "@/lib/sample";

export default function ToolLayout({ children }: { children: React.ReactNode }) {
  // A first visit starts with the sample. Asking for its files at once saves a second round trip.
  for (const name of FIRST_FILES) preload(`/samples/${encodeURIComponent(name)}`, { as: "fetch", crossOrigin: "anonymous" });
  return <>
    <header className="top tool-top"><Link className="brand" href="/"><Mark />{NAME}</Link><ToolNav /></header>
    <WorkspaceProvider>{children}</WorkspaceProvider>
    <Footer />
  </>;
}
