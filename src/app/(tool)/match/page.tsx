import type { Metadata } from "next";
import { MatchPage } from "@/components/match-page";

export const metadata: Metadata = { title: "Matching", description: "See which leads belong to which campaign, and match the ones that don’t." };

export default function Page() {
  return <MatchPage />;
}
