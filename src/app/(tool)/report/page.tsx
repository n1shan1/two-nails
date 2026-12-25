import type { Metadata } from "next";
import { ReportPage } from "@/components/report-page";

export const metadata: Metadata = { title: "Report", description: "Five pages about what each ad campaign paid for one won job." };

export default function Page() {
  return <ReportPage />;
}
