"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TOOL } from "@/content/site";

export function ToolNav() {
  const path = usePathname();
  return <nav className="tool-nav" aria-label="Main">{TOOL.map(([href, name]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>)}</nav>;
}
