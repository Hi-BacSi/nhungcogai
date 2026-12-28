import type { MetadataRoute } from "next";

import { LANDING_SITE_URL } from "@/lib/landing-data";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/trang-chu", "/llms.txt"],
        disallow: [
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
        ],
      },
    ],
    sitemap: `${LANDING_SITE_URL}/sitemap.xml`,
  };
}
