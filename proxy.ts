import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Toàn bộ app này là khu vực admin (không có storefront công khai), nên chặn
// tất cả các trang trừ /login ở tầng server. Route /api/** cố ý loại khỏi
// matcher (xem lib/adminAuth.ts) — nếu để proxy redirect luôn /api thì các
// lệnh gọi fetch() từ client sẽ nhận về HTML trang /login thay vì JSON 401.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  const { pathname } = request.nextUrl
  const isLoginPage = pathname === '/login'

  if (!isLoginPage && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  // ".*\\..*" loại luôn mọi file tĩnh trong /public (logo.jpeg, favicon, v.v.)
  // — thiếu phần này khiến /logo.jpeg lúc chưa đăng nhập bị redirect sang
  // /login, next/image server-side fetch nhận về HTML thay vì ảnh thật rồi
  // báo lỗi "not a valid image" (ảnh vỡ ở trang login, nơi chưa có session).
  matcher: ['/((?!login|api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
