import type { MetadataRoute } from "next";

import { LANDING_SITE_URL } from "@/lib/landing-data";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${LANDING_SITE_URL}/`,
      lastModified: new Date("2026-12-28"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${LANDING_SITE_URL}/trang-chu`,
      lastModified: new Date("2026-12-28"),
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];
}
