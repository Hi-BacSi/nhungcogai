/**
 * Next.js 15 — cấu hình tối thiểu.
 *
 * Rewrite `/api/*` về `API_URL` để chạy dev cục bộ (api :3001, web :3000).
 * Ở production, reverse proxy Caddy giữ chung domain nên không cần rewrite.
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    const apiUrl = process.env.API_URL || "http://localhost:3001";
    return [
      {
        source: "/api/:path*",
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
