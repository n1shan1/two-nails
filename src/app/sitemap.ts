import type { MetadataRoute } from "next";
import { SITE_URL, TOOL } from "@/content/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["", ...TOOL.map(([href]) => href), "/privacy"].map((path) => ({ url: `${SITE_URL}${path}` }));
}
