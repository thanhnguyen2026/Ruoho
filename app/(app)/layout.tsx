'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import { LayoutDashboard, ClipboardList, Package, FolderTree, BarChart3, Settings, Menu, LogOut } from 'lucide-react'
import Logo from '@/components/admin/Logo'

const NAV = [
  { href: '/',           label: 'Tổng quan', icon: LayoutDashboard },
  { href: '/orders',     label: 'Đơn hàng',  icon: ClipboardList },
  { href: '/products',   label: 'Sản phẩm',  icon: Package },
  { href: '/categories', label: 'Danh mục',  icon: FolderTree },
  { href: '/analytics',  label: 'Thống kê',  icon: BarChart3 },
  { href: '/settings',   label: 'Cài đặt',   icon: Settings },
]

export default function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // proxy.ts đã chặn truy cập chưa đăng nhập ở tầng server, nhưng vẫn tự kiểm
  // tra + redirect ở client làm lớp phòng thủ thứ 2 (đồng bộ với AdminLayout
  // của nordichome) — tránh thoáng hiện giao diện admin rồi mới bị đá ra nếu
  // proxy vì lý do gì đó không chặn kịp (vd cache, race lúc session hết hạn).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (!data.session) {
        router.replace('/login')
      } else {
        setEmail(data.session.user.email || '')
        setChecking(false)
      }
    })
    // Bảng settings chỉ tồn tại sau khi chạy refund-cancel-settings-migration.sql
    // — nếu chưa chạy, query lỗi và trả về null, sidebar dùng tên mặc định.
    supabase.from('settings').select('key,value').then(({ data }) => {
      setSettings(Object.fromEntries(data?.map(r => [r.key, r.value || '']) ?? []))
    })
  }, [router])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center text-espresso-light text-sm">
        Đang kiểm tra đăng nhập...
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-cream">
      <div className="md:hidden fixed top-0 left-0 right-0 z-30 h-14 bg-blush border-b border-blush-dark text-espresso flex items-center justify-between px-4">
        <button onClick={() => setSidebarOpen(true)} aria-label="Mở menu" className="cursor-pointer">
          <Menu size={22} />
        </button>
        <span className="flex items-center gap-2 text-sm font-black tracking-wide font-serif">
          <Logo size={26} />
          {(settings.site_name || 'RUOHO').toUpperCase()}
        </span>
        <span className="w-[22px]" />
      </div>

      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} className="md:hidden fixed inset-0 bg-black/50 z-40" />
      )}

      <aside className={`
        w-56 bg-blush text-espresso-light flex flex-col flex-shrink-0
        fixed inset-y-0 left-0 z-50 transition-transform duration-200
        md:static md:translate-x-0
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-4 border-b border-blush-dark">
          <div className="flex items-center gap-3">
            <Logo size={36} />
            <div className="text-sm font-black text-espresso tracking-wide leading-tight font-serif">
              {settings.site_name || 'Ruoho'}
            </div>
          </div>
          <div className="text-[10px] text-espresso-light/70 tracking-[2px] uppercase mt-3">Admin Panel</div>
        </div>
        <nav className="flex-1 p-3 overflow-y-auto">
          {NAV.map(item => {
            const active = item.href === '/' ? pathname === '/' : pathname?.startsWith(item.href)
            return (
              <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm transition mb-1 ${
                  active ? 'bg-terracotta text-white font-semibold shadow-sm' : 'hover:bg-blush-dark hover:text-espresso'
                }`}>
                <item.icon size={16} className="flex-shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-4 border-t border-blush-dark">
          <div className="text-xs text-espresso-light mb-2 truncate">{email}</div>
          <button onClick={handleLogout}
            className="flex items-center gap-1.5 w-full text-left text-xs text-espresso-light hover:text-red-500 transition cursor-pointer">
            <LogOut size={13} />
            Đăng xuất
          </button>
        </div>
      </aside>

      <main className="flex-1 px-2 py-4 pt-20 md:p-8 md:pt-8 overflow-x-hidden min-w-0">
        {children}
      </main>
    </div>
  )
}
