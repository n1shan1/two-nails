import type { Metadata } from "next";
import { MondayPage } from "@/components/monday-page";

export const metadata: Metadata = { title: "Monday email", description: "The weekly email, when it goes out, and what happens if it can’t." };

export default function Page() {
  return <MondayPage />;
}
