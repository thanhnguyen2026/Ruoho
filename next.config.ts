import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cho phép truy cập dev server qua IP LAN (xem trên điện thoại cùng Wi-Fi) --
  // mặc định Next.js chặn request tài nguyên dev (JS/HMR) từ origin khác
  // localhost vì lý do an toàn, khiến trang tải được HTML nhưng JS không
  // chạy, bấm nút không có phản ứng gì.
  allowedDevOrigins: ["192.168.1.5"],
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "nwjkdkfntmuuexcfgfct.supabase.co" },
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
