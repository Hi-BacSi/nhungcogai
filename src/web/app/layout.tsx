import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Những Cô Gái",
  description:
    "Hệ thống quản lý vận hành sữa chua nếp cẩm — Sài Gòn & Bảo Lộc",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
