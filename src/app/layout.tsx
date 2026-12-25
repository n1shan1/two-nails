import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Sofia_Sans } from "next/font/google";
import { DESCRIPTION, NAME, SITE_URL, TITLE } from "@/content/site";
import "./globals.css";

const big = Big_Shoulders({ variable: "--font-big", subsets: ["latin"], axes: ["opsz"] });
const text = Sofia_Sans({ variable: "--font-text", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s | ${NAME}` },
  description: DESCRIPTION,
  openGraph: { siteName: NAME, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#e3c38c" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="en-US" className={`${big.variable} ${text.variable}`}><body>{children}</body></html>;
}
