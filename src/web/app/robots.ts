import type { MetadataRoute } from "next";

import { LANDING_SITE_URL } from "@/lib/landing-data";

const DISALLOW_ADMIN = [
  "/login",
  "/api/",
  "/don-hang",
  "/san-pham",
  "/me-nau",
  "/ton-kho",
  "/giao-hang",
  "/bao-cao",
  "/ban-tai-quay",
  "/hao-hut",
  "/quy-chi-nhanh",
  "/chi-phi",
  "/chi-phi-marketing",
  "/cham-soc-khach-hang",
  "/khach-hang",
  "/tai-khoan",
  "/kho-nguyen-lieu",
  "/dinh-muc-cong-thuc",
];

const ALLOW_PUBLIC = ["/", "/trang-chu", "/llms.txt"];

const AI_AND_SEARCH_BOTS = [
  "Googlebot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "GPTBot",
  "PerplexityBot",
  "Perplexity-User",
  "Claude-SearchBot",
  "ClaudeBot",
  "Google-Extended",
  "*",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: AI_AND_SEARCH_BOTS,
        allow: ALLOW_PUBLIC,
        disallow: DISALLOW_ADMIN,
      },
    ],
    sitemap: `${LANDING_SITE_URL}/sitemap.xml`,
  };
}
