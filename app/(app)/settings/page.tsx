'use client'
import { useEffect, useState } from 'react'
import Image from 'next/image'
import { supabase } from '@/lib/supabase'
import {
  Settings as SettingsIcon, Store, Landmark, Bell, AlertTriangle, MessageCircle,
  Calculator, Save, CheckCircle2,
} from 'lucide-react'

const BANKS: [string, string][] = [
  ['MB',   'MB Bank (MBBank)'],
  ['VCB',  'Vietcombank'],
  ['TCB',  'Techcombank'],
  ['ACB',  'ACB'],
  ['BIDV', 'BIDV'],
  ['ICB',  'VietinBank'],
  ['VPB',  'VPBank'],
  ['STB',  'Sacombank'],
  ['TPB',  'TPBank'],
  ['VBA',  'Agribank'],
  ['HDB',  'HDBank'],
  ['VIB',  'VIB'],
  ['MSB',  'MSB'],
  ['OCB',  'OCB'],
  ['SHB',  'SHB'],
  ['LPB',  'LienVietPostBank'],
  ['SEAB', 'SeABank'],
  ['EIB',  'Eximbank'],
  ['NAB',  'Nam A Bank'],
]

export default function SettingsPage() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const load = async () => {
    const { data } = await supabase.from('settings').select('key,value')
    setSettings(Object.fromEntries(data?.map(r => [r.key, r.value || '']) ?? []))
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() chỉ setState sau khi await xong dữ liệu từ Supabase, không phải setState đồng bộ ngay trong effect.
  useEffect(() => { load() }, [])

  const set = (key: string, value: string) => setSettings(prev => ({ ...prev, [key]: value }))

  const handleSave = async () => {
    setSaving(true)
    for (const [key, value] of Object.entries(settings)) {
      await supabase.from('settings').upsert({ key, value }, { onConflict: 'key' })
    }
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  if (loading) return <div className="text-stone-400 text-sm">Đang tải...</div>

  return (
    <div>
      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-terracotta flex items-center justify-center flex-shrink-0">
          <SettingsIcon size={18} className="text-white" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-black leading-tight font-serif">Cài đặt</h1>
      </div>
      <p className="text-stone-400 text-sm mb-6 ml-[52px]">Ngân hàng nhận thanh toán, cảnh báo tồn kho và công thức tính giá vốn Taobao</p>

      <div className="space-y-6 max-w-2xl">
        {/* Tên cửa hàng */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="flex items-center gap-2 font-bold text-sm mb-4"><Store size={16} className="text-stone-400" /> Tên cửa hàng</h2>
          <input value={settings.site_name || ''} onChange={e => set('site_name', e.target.value)}
            placeholder="Ruoho"
            className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
        </div>

        {/* Liên hệ / nhắc khách */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="flex items-center gap-2 font-bold text-sm mb-1"><MessageCircle size={16} className="text-stone-400" /> Kênh nhắn tin nhắc khách</h2>
          <p className="text-xs text-stone-400 mb-5">Dùng khi bấm &quot;Nhắc khách&quot; ở trang Đơn hàng — copy tin nhắn rồi mở link này để dán.</p>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Link Messenger</label>
              <input value={settings.chat_messenger_url || ''} onChange={e => set('chat_messenger_url', e.target.value)}
                placeholder="https://m.me/..."
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Link Facebook (dự phòng nếu chưa có link Messenger)</label>
              <input value={settings.facebook_url || ''} onChange={e => set('facebook_url', e.target.value)}
                placeholder="https://facebook.com/..."
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
          </div>
        </div>

        {/* Bank account */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="flex items-center gap-2 font-bold text-sm mb-1"><Landmark size={16} className="text-stone-400" /> Tài khoản ngân hàng (QR thanh toán)</h2>
          <p className="text-xs text-stone-400 mb-5">Hiện kèm QR VietQR khi nhắc khách chuyển khoản ở trang Đơn hàng.</p>
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Ngân hàng</label>
              <select value={settings.bank_id || ''} onChange={e => set('bank_id', e.target.value)}
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400">
                <option value="">-- Chọn ngân hàng --</option>
                {BANKS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Số tài khoản</label>
              <input value={settings.bank_account || ''} onChange={e => set('bank_account', e.target.value)}
                placeholder="VD: 1234567890"
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Tên chủ tài khoản</label>
              <input value={settings.bank_holder || ''} onChange={e => set('bank_holder', e.target.value)}
                placeholder="VD: NGUYEN VAN A"
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>

            {settings.bank_id && settings.bank_account && settings.bank_holder && (
              <div className="mt-2 pt-4 border-t border-stone-100">
                <p className="text-xs font-semibold text-stone-500 mb-3">Preview QR (không có số tiền)</p>
                <Image
                  src={`https://img.vietqr.io/image/${settings.bank_id}-${settings.bank_account}-compact2.png?accountName=${encodeURIComponent(settings.bank_holder)}`}
                  alt="VietQR Preview"
                  width={224}
                  height={224}
                  unoptimized
                  className="w-56 rounded-xl border border-stone-200 shadow-sm"
                />
              </div>
            )}
          </div>
        </div>

        {/* Low stock notifications */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="flex items-center gap-2 font-bold text-sm mb-1"><AlertTriangle size={16} className="text-stone-400" /> Cảnh báo tồn kho thấp</h2>
          <p className="text-xs text-stone-400 mb-5">Báo qua Telegram ngay khi có đơn làm tồn kho sản phẩm/biến thể tụt xuống mức sắp hết.</p>
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-stone-700 flex items-center gap-1.5"><Bell size={14} className="text-stone-400" /> Telegram</span>
            <button
              type="button"
              onClick={() => set('notify_low_stock_on', settings.notify_low_stock_on === '1' ? '0' : '1')}
              className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 cursor-pointer ${
                settings.notify_low_stock_on === '1' ? 'bg-green-500' : 'bg-stone-200'
              }`}
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                settings.notify_low_stock_on === '1' ? 'translate-x-6' : 'translate-x-0'
              }`} />
            </button>
          </div>
        </div>

        {/* Công thức giá vốn Taobao */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-stone-100">
          <h2 className="flex items-center gap-2 font-bold text-sm mb-1"><Calculator size={16} className="text-stone-400" /> Công thức tính giá vốn Taobao</h2>
          <p className="text-xs text-stone-400 mb-5">
            Dùng làm mặc định mỗi khi mở form thêm/sửa sản phẩm — vẫn sửa tay được riêng từng sản phẩm. <br />
            Giá vốn = Giá Taobao (¥) × Tỷ giá × (1 + Hệ số phí%) + Giá ship/kg × Cân nặng
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Tỷ giá (1¥ = ? đ)</label>
              <input type="text" inputMode="decimal" value={settings.taobao_exchange_rate || ''}
                onChange={e => set('taobao_exchange_rate', e.target.value)}
                placeholder="VD: 3600"
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Hệ số phí trung gian (%)</label>
              <input type="text" inputMode="decimal" value={settings.taobao_fee_percent || ''}
                onChange={e => set('taobao_fee_percent', e.target.value)}
                placeholder="VD: 15"
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-500 block mb-1">Giá ship TQ-VN (đ/kg)</label>
              <input type="text" inputMode="decimal" value={settings.taobao_shipping_per_kg || ''}
                onChange={e => set('taobao_shipping_per_kg', e.target.value)}
                placeholder="VD: 25000"
                className="w-full border border-stone-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
            </div>
          </div>
        </div>

        <button onClick={handleSave} disabled={saving}
          className="flex items-center gap-1.5 bg-terracotta text-white font-bold px-6 py-2.5 rounded-xl hover:bg-terracotta-dark transition disabled:opacity-50 cursor-pointer">
          {saved ? <CheckCircle2 size={15} /> : <Save size={15} />}
          {saving ? 'Đang lưu...' : saved ? 'Đã lưu!' : 'Lưu cài đặt'}
        </button>
      </div>
    </div>
  )
}
