import type { Metadata } from "next";
import { FilesPage } from "@/components/files-page";

export const metadata: Metadata = { title: "Files", description: "Add your ad spend and your leads. Every line that can’t be used is shown with its reason." };

export default function Page() {
  return <FilesPage />;
}
