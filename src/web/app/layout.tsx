import type { Metadata } from "next";
import { LANDING_SITE_URL } from "@/lib/landing-data";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(LANDING_SITE_URL),
  title: "Những Cô Gái",
  description:
    "Hệ thống quản lý vận hành sữa chua nếp cẩm — Sài Gòn & Bảo Lộc",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Corinthia:wght@400;700&display=swap"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
