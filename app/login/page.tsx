'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import Logo from '@/components/admin/Logo'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [settings, setSettings] = useState<Record<string, string>>({})

  // Trang đăng nhập tải riêng (ngoài (app)/layout.tsx) nên phải tự lấy tên
  // shop, thay vì để cứng "Quản lý đơn hàng". Bảng settings chỉ tồn tại sau
  // khi chạy refund-cancel-settings-migration.sql — nếu chưa chạy, query lỗi
  // và trả về null, tự rơi về tên mặc định.
  useEffect(() => {
    supabase.from('settings').select('key,value').then(({ data }) => {
      setSettings(Object.fromEntries(data?.map(r => [r.key, r.value || '']) ?? []))
    })
  }, [])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    // Đi qua /api/admin/login (thay vì gọi thẳng supabase.auth ở client) để
    // được chặn dò mật khẩu theo IP — xem lib/rateLimit.ts.
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error || 'Đăng nhập thất bại'); setLoading(false); return }
    // Tải lại cả trang (không dùng router.push) để browser client Supabase
    // đọc lại cookie phiên vừa được server set — session được tạo qua API
    // route này, không qua supabase.auth trực tiếp trên client như trước.
    window.location.href = '/'
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-blush to-cream flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-lg shadow-terracotta/10 p-10 w-full max-w-md border border-blush-dark">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-3">
            <Logo size={56} />
          </div>
          <h1 className="text-2xl font-black font-serif text-espresso">{settings.site_name || 'Ruoho'}</h1>
          <p className="text-espresso-light text-sm mt-1">Đăng nhập để tiếp tục</p>
        </div>
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-espresso-light block mb-1">Email</label>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)}
              autoComplete="email"
              className="w-full border border-blush-dark rounded-lg px-3 py-2.5 text-sm outline-none focus:border-terracotta"
              placeholder="you@example.com" required />
          </div>
          <div>
            <label className="text-xs font-semibold text-espresso-light block mb-1">Mật khẩu</label>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)}
              autoComplete="current-password"
              className="w-full border border-blush-dark rounded-lg px-3 py-2.5 text-sm outline-none focus:border-terracotta"
              placeholder="••••••••" required />
          </div>
          {error && <p className="text-red-500 text-xs">{error}</p>}
          <button type="submit" disabled={loading}
            className="w-full bg-terracotta text-white font-bold py-3 rounded-lg hover:bg-terracotta-dark transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
            {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
          </button>
        </form>
      </div>
    </div>
  )
}
