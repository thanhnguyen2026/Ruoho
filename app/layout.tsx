import type { Metadata } from "next"
import { Playfair_Display } from "next/font/google"
import "./globals.css"

// Serif thanh lịch dùng riêng cho heading/logo -- gợi cảm giác boutique thời
// trang thay vì admin panel trung tính. Body/bảng số liệu vẫn dùng sans
// (--font-sans) để giữ độ dễ đọc.
const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-playfair",
})

export const metadata: Metadata = {
  title: {
    default: "Quản lý đơn hàng",
    template: "%s | Quản lý đơn hàng",
  },
  description: "Theo dõi đơn hàng, nhập hàng Taobao và vận đơn GHTK.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="vi" className={playfair.variable}>
      <body className="font-sans antialiased bg-cream text-espresso">
        {children}
      </body>
    </html>
  )
}
