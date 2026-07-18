'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { Product, ProductVariant, Category } from '@/types'
import { calcTaobaoCost } from '@/lib/taobaoCost'
import { stripDiacritics } from '@/lib/text'
import { LOW_STOCK_THRESHOLD } from '@/lib/stock'
import { useConfirm } from '@/components/admin/useConfirm'
import { usePrompt } from '@/components/admin/usePrompt'
import { useToast } from '@/components/admin/useToast'
import ImageUploader from '@/components/admin/ImageUploader'
import {
  Package, Plus, Pencil, Trash2, Search, Clock, AlertTriangle, ImageOff,
  Percent, Boxes, Save, X, ClipboardList,
} from 'lucide-react'

const fmt = (n: number) => Math.round(n).toLocaleString('vi-VN') + 'đ'

const EXCHANGE_RATE_DEFAULT = 3600 // ¥ → đ, chỉnh theo tỷ giá thực tế lúc nhập hàng
const FEE_PERCENT_DEFAULT = 15     // % phí trung gian/thuế nhập
const SHIPPING_PER_KG_DEFAULT = 25000

type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock'

interface VariantDraft {
  id?: string
  group_name: string
  option_name: string
  price: string
  cost_price: string
  stock: string
}

const emptyProductDraft = {
  id: undefined as string | undefined,
  name: '',
  sku: '',
  taobao_price_cny: '',
  cost_price: '',
  price: '',
  weight: '0.3',
  stock: '',
  origin_url: '',
  cover_image: '',
  images: [] as string[],
  category_id: '',
  is_preorder: false,
  is_bulky: false,
  free_shipping: false,
}

export default function ProductsPage() {
  const router = useRouter()
  const [products, setProducts] = useState<Product[]>([])
  const [variants, setVariants] = useState<ProductVariant[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [stockFilter, setStockFilter] = useState<StockFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [editing, setEditing] = useState<typeof emptyProductDraft | null>(null)
  const [variantDrafts, setVariantDrafts] = useState<VariantDraft[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  // Mặc định công thức giá vốn Taobao lấy từ trang Cài đặt (settings.taobao_*)
  // — hằng số DEFAULT chỉ dùng khi chưa cấu hình gì trong Cài đặt.
  const [taobaoDefaults, setTaobaoDefaults] = useState({
    exchange_rate: String(EXCHANGE_RATE_DEFAULT),
    fee_percent: String(FEE_PERCENT_DEFAULT),
    shipping_per_kg: String(SHIPPING_PER_KG_DEFAULT),
  })
  const { confirm, ConfirmDialog } = useConfirm()
  const { promptValue, PromptDialog } = usePrompt()
  const { showToast, Toast } = useToast()

  const load = async () => {
    setLoading(true)
    const [p, v, s, c] = await Promise.all([
      supabase.from('products').select('*').order('created_at', { ascending: false }),
      supabase.from('product_variants').select('*').order('sort_order'),
      // Bảng settings chỉ tồn tại sau khi chạy refund-cancel-settings-migration.sql
      // — nếu chưa chạy, query lỗi và trả về null, tự rơi về hằng số DEFAULT.
      supabase.from('settings').select('key,value').in('key', ['taobao_exchange_rate', 'taobao_fee_percent', 'taobao_shipping_per_kg']),
      // Bảng categories chỉ tồn tại sau khi chạy categories-migration.sql —
      // nếu chưa chạy, query lỗi và trả về null, phần lọc/gán danh mục tự ẩn.
      supabase.from('categories').select('*').order('sort_order'),
    ])
    setProducts((p.data as unknown as Product[]) || [])
    setVariants((v.data as unknown as ProductVariant[]) || [])
    setCategories((c.data as unknown as Category[]) || [])
    const sMap = Object.fromEntries(s.data?.map(r => [r.key, r.value]) ?? [])
    setTaobaoDefaults({
      exchange_rate: sMap.taobao_exchange_rate || String(EXCHANGE_RATE_DEFAULT),
      fee_percent: sMap.taobao_fee_percent || String(FEE_PERCENT_DEFAULT),
      shipping_per_kg: sMap.taobao_shipping_per_kg || String(SHIPPING_PER_KG_DEFAULT),
    })
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() chỉ setState sau khi await xong dữ liệu từ Supabase, không phải setState đồng bộ ngay trong effect.
  useEffect(() => { load() }, [])

  const variantsOf = (productId: string) => variants.filter(v => v.product_id === productId)

  // Số tồn kho hiển thị: ưu tiên tổng biến thể, rồi tới stock cấp sản phẩm —
  // undefined nếu không theo dõi số lượng (không biến thể, không nhập stock).
  const stockCount = (p: Product): number | undefined => {
    const vs = variantsOf(p.id)
    return vs.length > 0 ? vs.reduce((s, v) => s + v.stock, 0) : (p.stock != null ? p.stock : undefined)
  }

  const stockStatus = (p: Product): 'in_stock' | 'low_stock' | 'out_of_stock' => {
    const total = stockCount(p)
    if (total === undefined) return 'in_stock'
    if (total <= 0) return 'out_of_stock'
    if (total <= LOW_STOCK_THRESHOLD) return 'low_stock'
    return 'in_stock'
  }

  const filtered = useMemo(() => {
    const q = stripDiacritics(query.trim())
    return products.filter(p => {
      if (stockFilter !== 'all' && stockStatus(p) !== stockFilter) return false
      if (categoryFilter === 'none' && p.category_id) return false
      if (categoryFilter !== 'all' && categoryFilter !== 'none' && p.category_id !== categoryFilter) return false
      if (q) {
        const hit = stripDiacritics(p.name).includes(q) || (p.sku && stripDiacritics(p.sku).includes(q))
        if (!hit) return false
      }
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stockStatus phụ thuộc variants, đã liệt kê riêng
  }, [products, query, stockFilter, categoryFilter, variants])

  const allFilteredSelected = filtered.length > 0 && filtered.every(p => selected.has(p.id))
  const toggleSelectAll = () => setSelected(allFilteredSelected ? new Set() : new Set(filtered.map(p => p.id)))
  const toggleSelectOne = (id: string) => setSelected(prev => {
    const s = new Set(prev)
    if (s.has(id)) s.delete(id); else s.add(id)
    return s
  })

  const openNew = () => {
    setEditing({ ...emptyProductDraft })
    setVariantDrafts([])
    setError('')
  }

  const openEdit = (p: Product) => {
    setEditing({
      id: p.id,
      name: p.name,
      sku: p.sku || '',
      taobao_price_cny: p.taobao_price_cny != null ? String(p.taobao_price_cny) : '',
      cost_price: p.cost_price != null ? String(p.cost_price) : '',
      price: p.price != null ? String(p.price) : '',
      weight: String(p.weight ?? 0.3),
      stock: p.stock != null ? String(p.stock) : '',
      origin_url: p.origin_url || '',
      cover_image: p.cover_image || '',
      images: p.images || [],
      category_id: p.category_id || '',
      is_preorder: p.is_preorder,
      is_bulky: !!p.is_bulky,
      free_shipping: !!p.free_shipping,
    })
    setVariantDrafts(variantsOf(p.id).map(v => ({
      id: v.id,
      group_name: v.group_name,
      option_name: v.option_name,
      price: v.price != null ? String(v.price) : '',
      cost_price: v.cost_price != null ? String(v.cost_price) : '',
      stock: String(v.stock ?? 0),
    })))
    setError('')
  }

  // Gợi ý giá vốn tự động theo giá Taobao (¥) × công thức ở Cài đặt — chỉ là
  // gợi ý hiển thị bên dưới ô Giá vốn, admin bấm "Dùng giá này" mới áp vào,
  // vẫn sửa tay giá vốn trực tiếp được bất cứ lúc nào (VD: đã có giá vốn cũ
  // muốn giữ nguyên dù giá Taobao/tỷ giá đổi).
  const suggestedCost = useMemo(() => {
    if (!editing) return null
    const priceCny = Number(editing.taobao_price_cny)
    if (!priceCny) return null
    return calcTaobaoCost({
      priceCny,
      weightKg: Number(editing.weight) || 0,
      exchangeRate: Number(taobaoDefaults.exchange_rate) || EXCHANGE_RATE_DEFAULT,
      feePercent: Number(taobaoDefaults.fee_percent) || 0,
      shippingPerKg: Number(taobaoDefaults.shipping_per_kg) || 0,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ cần tính lại khi 2 giá trị số này đổi, không phải mọi lần setEditing tạo object mới
  }, [editing?.taobao_price_cny, editing?.weight, taobaoDefaults])

  // Lãi hiển thị ngay dưới ô Giá bán — so khớp giá bán với giá vốn để tránh
  // định giá lỗ mà không để ý (dễ xảy ra khi tỷ giá Taobao biến động).
  const profitInfo = useMemo(() => {
    if (!editing) return null
    const cost = Number(editing.cost_price)
    const price = Number(editing.price)
    if (!cost || !price) return null
    const profit = price - cost
    return { profit, pct: (profit / cost) * 100 }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ cần tính lại khi 2 giá trị số này đổi, không phải mọi lần setEditing tạo object mới
  }, [editing?.cost_price, editing?.price])

  const addVariantRow = () => setVariantDrafts(prev => [...prev, { group_name: '', option_name: '', price: '', cost_price: '', stock: '0' }])
  const updateVariantRow = (i: number, patch: Partial<VariantDraft>) =>
    setVariantDrafts(prev => prev.map((v, idx) => idx === i ? { ...v, ...patch } : v))
  const removeVariantRow = (i: number) => setVariantDrafts(prev => prev.filter((_, idx) => idx !== i))

  const handleSave = async () => {
    if (!editing) return
    if (!editing.name.trim()) { setError('Vui lòng nhập tên sản phẩm'); return }
    setSaving(true)
    setError('')

    const payload = {
      name: editing.name.trim(),
      sku: editing.sku || null,
      taobao_price_cny: editing.taobao_price_cny ? Number(editing.taobao_price_cny) : null,
      cost_price: editing.cost_price ? Number(editing.cost_price) : null,
      price: editing.price ? Number(editing.price) : null,
      weight: Number(editing.weight) || 0.3,
      stock: editing.stock === '' ? null : Number(editing.stock),
      origin_url: editing.origin_url || null,
      cover_image: editing.cover_image || null,
      images: editing.images,
      category_id: editing.category_id || null,
      is_preorder: editing.is_preorder,
      is_bulky: editing.is_bulky,
      free_shipping: editing.free_shipping,
    }

    let productId = editing.id
    if (productId) {
      const { error: err } = await supabase.from('products').update(payload).eq('id', productId)
      if (err) { setError(err.message); setSaving(false); return }
    } else {
      const { data, error: err } = await supabase.from('products').insert(payload).select().single()
      if (err || !data) { setError(err?.message || 'Có lỗi xảy ra'); setSaving(false); return }
      productId = data.id
    }

    const existingIds = variantsOf(productId!).map(v => v.id)
    const keptIds = variantDrafts.filter(v => v.id).map(v => v.id!)
    const removedIds = existingIds.filter(id => !keptIds.includes(id))
    if (removedIds.length > 0) {
      await supabase.from('product_variants').delete().in('id', removedIds)
    }

    for (let i = 0; i < variantDrafts.length; i++) {
      const v = variantDrafts[i]
      if (!v.group_name.trim() || !v.option_name.trim()) continue
      const variantPayload = {
        product_id: productId,
        group_name: v.group_name.trim(),
        option_name: v.option_name.trim(),
        price: v.price ? Number(v.price) : null,
        cost_price: v.cost_price ? Number(v.cost_price) : null,
        stock: Number(v.stock) || 0,
        sort_order: i,
      }
      if (v.id) {
        await supabase.from('product_variants').update(variantPayload).eq('id', v.id)
      } else {
        await supabase.from('product_variants').insert(variantPayload)
      }
    }

    setSaving(false)
    setEditing(null)
    load()
  }

  const handleDelete = async (id: string) => {
    if (!(await confirm('Xoá sản phẩm này? Các biến thể cũng sẽ bị xoá.', { danger: true }))) return
    await supabase.from('products').delete().eq('id', id)
    setSelected(prev => { const s = new Set(prev); s.delete(id); return s })
    load()
  }

  const bulkDelete = async () => {
    if (selected.size === 0) return
    if (!(await confirm(`Xoá ${selected.size} sản phẩm đã chọn? Các biến thể cũng sẽ bị xoá.`, { danger: true }))) return
    await supabase.from('products').delete().in('id', Array.from(selected))
    setSelected(new Set())
    load()
  }

  // Đổi giá hàng loạt theo % — dùng khi tăng/giảm giá đồng loạt 1 đợt.
  const bulkAdjustPrice = async () => {
    if (selected.size === 0) return
    const input = await promptValue('Điều chỉnh giá bán bao nhiêu %? (VD: 10 = tăng 10%, -10 = giảm 10%)', { type: 'number' })
    if (input === null) return
    const pct = Number(input)
    if (!pct || Number.isNaN(pct)) { showToast('Số % không hợp lệ'); return }

    const targets = products.filter(p => selected.has(p.id) && p.price != null)
    if (targets.length === 0) { showToast('Không có sản phẩm nào trong lựa chọn có giá bán để điều chỉnh.'); return }
    await Promise.all(targets.map(p =>
      supabase.from('products').update({ price: Math.max(0, Math.round((p.price || 0) * (1 + pct / 100))) }).eq('id', p.id)
    ))
    setSelected(new Set())
    load()
  }

  // Cộng/trừ tồn kho hàng loạt — chỉ áp cho sản phẩm KHÔNG biến thể có theo
  // dõi số lượng; sản phẩm có biến thể phải sửa riêng từng mẫu trong form.
  const bulkAdjustStock = async () => {
    if (selected.size === 0) return
    const input = await promptValue('Cộng/trừ bao nhiêu vào tồn kho? (VD: 10 = cộng thêm 10, -5 = trừ 5)\nChỉ áp dụng cho sản phẩm không biến thể, có theo dõi số lượng.', { type: 'number' })
    if (input === null) return
    const delta = Number(input)
    if (!delta || Number.isNaN(delta)) { showToast('Số lượng không hợp lệ'); return }

    const targets = products.filter(p => selected.has(p.id) && p.stock != null && variantsOf(p.id).length === 0)
    if (targets.length === 0) {
      showToast('Không có sản phẩm nào trong lựa chọn có theo dõi tồn kho cấp sản phẩm (không biến thể).')
      return
    }
    await Promise.all(targets.map(p =>
      supabase.from('products').update({ stock: Math.max(0, (p.stock || 0) + delta) }).eq('id', p.id)
    ))
    setSelected(new Set())
    load()
  }

  return (
    <div>
      {ConfirmDialog}
      {PromptDialog}
      {Toast}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-terracotta flex items-center justify-center flex-shrink-0">
            <Package size={18} className="text-white" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-black leading-tight font-serif">Sản phẩm</h1>
            <p className="text-stone-400 text-sm">{filtered.length}/{products.length} sản phẩm</p>
          </div>
        </div>
        <button onClick={openNew}
          className="flex items-center gap-1.5 bg-terracotta text-white rounded-xl px-4 py-2.5 text-sm font-bold hover:bg-terracotta-dark transition cursor-pointer">
          <Plus size={15} />
          Thêm sản phẩm
        </button>
      </div>

      {/* Thẻ KPI tồn kho — dạng dòng gọn trên mobile, chuyển sang thẻ xếp dọc từ sm trở lên. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 mb-5">
        {([
          { label: 'Tổng',      value: products.length, border: 'border-l-stone-300' },
          { label: 'Còn hàng',  value: products.filter(p => stockStatus(p) === 'in_stock').length, border: 'border-l-green-400' },
          { label: 'Sắp hết',   value: products.filter(p => stockStatus(p) === 'low_stock').length, border: 'border-l-amber-400' },
          { label: 'Hết hàng',  value: products.filter(p => stockStatus(p) === 'out_of_stock').length, border: 'border-l-red-400' },
        ]).map(kpi => (
          <div key={kpi.label} className={`flex items-center justify-between sm:block bg-white border border-stone-100 border-l-4 rounded-lg sm:rounded-xl px-3 py-2 sm:px-3.5 sm:py-2.5 ${kpi.border}`}>
            <div className="text-[10px] sm:text-[11px] font-semibold text-stone-400 uppercase tracking-wide truncate">{kpi.label}</div>
            <div className="text-base sm:text-xl font-black text-stone-800 tabular-nums sm:mt-0.5">{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Tìm kiếm + lọc tồn kho */}
      <div className="bg-stone-50 border border-stone-100 rounded-2xl p-3 mb-5">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
            <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Tìm theo tên hoặc SKU..."
              className="w-full text-sm border border-stone-200 rounded-xl pl-8 pr-3.5 py-2 outline-none focus:border-stone-400 bg-white" />
          </div>
          <select value={stockFilter} onChange={e => setStockFilter(e.target.value as StockFilter)}
            className="text-sm border border-stone-200 rounded-xl px-3 py-2 outline-none focus:border-stone-400 bg-white cursor-pointer">
            <option value="all">Mọi tồn kho</option>
            <option value="in_stock">Còn hàng</option>
            <option value="low_stock">Sắp hết (≤{LOW_STOCK_THRESHOLD})</option>
            <option value="out_of_stock">Hết hàng</option>
          </select>
          {categories.length > 0 && (
            <select value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}
              className="text-sm border border-stone-200 rounded-xl px-3 py-2 outline-none focus:border-stone-400 bg-white cursor-pointer">
              <option value="all">Mọi danh mục</option>
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              <option value="none">Chưa phân loại</option>
            </select>
          )}
        </div>
      </div>

      {/* Thanh thao tác hàng loạt — chỉ hiện khi có dòng được chọn */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 mb-4 bg-terracotta text-white rounded-xl px-4 py-2.5">
          <span className="text-sm font-semibold mr-2">{selected.size} đã chọn</span>
          <button onClick={bulkAdjustPrice}
            className="flex items-center gap-1 text-xs bg-white/10 hover:bg-white/20 rounded-lg px-3 py-1.5 transition cursor-pointer">
            <Percent size={12} /> Đổi giá %
          </button>
          <button onClick={bulkAdjustStock}
            className="flex items-center gap-1 text-xs bg-white/10 hover:bg-white/20 rounded-lg px-3 py-1.5 transition cursor-pointer">
            <Boxes size={12} /> Cộng/trừ kho
          </button>
          <button onClick={bulkDelete}
            className="flex items-center gap-1 text-xs bg-red-500/90 hover:bg-red-500 rounded-lg px-3 py-1.5 transition ml-auto cursor-pointer">
            <Trash2 size={12} /> Xoá
          </button>
          <button onClick={() => setSelected(new Set())} className="text-xs text-white/60 hover:text-white px-2 cursor-pointer">Bỏ chọn</button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden">
        {loading ? (
          <div className="text-center py-12 text-stone-400 text-sm">Đang tải...</div>
        ) : products.length === 0 ? (
          <div className="text-center py-12 text-stone-400 text-sm">Chưa có sản phẩm nào. Nhấn &quot;+ Thêm sản phẩm&quot; để bắt đầu!</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-stone-400 text-sm">Không tìm thấy sản phẩm nào khớp bộ lọc.</div>
        ) : (
          <>
          <label className="md:hidden flex items-center gap-2 px-4 py-3 border-b border-stone-100 text-xs font-semibold text-stone-500 cursor-pointer">
            <input type="checkbox" checked={allFilteredSelected} onChange={toggleSelectAll} className="cursor-pointer" />
            Chọn tất cả ({filtered.length})
          </label>
          <div className="overflow-x-auto bg-stone-100 md:bg-transparent px-1.5 py-2 md:p-0">
            <table className="w-full text-sm block md:table md:min-w-[720px]">
              <thead className="hidden md:table-header-group">
                <tr className="bg-stone-50 border-b-2 border-stone-200">
                  <th className="py-3 px-4 w-8">
                    <input type="checkbox" checked={allFilteredSelected} onChange={toggleSelectAll} className="cursor-pointer" />
                  </th>
                  {['Ảnh', 'Tên sản phẩm', 'SKU', 'Giá vốn', 'Giá bán', 'Tồn kho', 'Trạng thái', ''].map(h => (
                    <th key={h} className="text-left py-3 px-4 text-[11px] uppercase tracking-wide text-stone-400 font-semibold whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="block md:table-row-group">
                {filtered.map(p => {
                  const status = stockStatus(p)
                  return (
                    <tr key={p.id} className={`block md:table-row mb-3 last:mb-0 md:mb-0 rounded-xl md:rounded-none bg-white md:bg-transparent shadow-sm md:shadow-none border md:border-0 border-stone-200 md:border-t md:border-t-stone-50 ${selected.has(p.id) ? 'bg-rose-light/40' : ''}`}>
                      <td className="hidden md:table-cell py-2 px-4">
                        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelectOne(p.id)} className="cursor-pointer" />
                      </td>
                      <td className="flex items-center gap-3 md:table-cell py-2.5 px-4">
                        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelectOne(p.id)} className="cursor-pointer md:hidden flex-shrink-0" />
                        {/* To hơn trên mobile (thẻ card rộng, dư chỗ) so với bảng desktop
                            (hàng dày đặc hơn, cột ảnh chỉ 1 trong nhiều cột). */}
                        <div className="relative w-20 h-20 md:w-16 md:h-16 bg-stone-100 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0">
                          {p.cover_image
                            // Ảnh là link dán tay (Taobao/nguồn khác), không giới hạn domain —
                            // dùng <img> thường thay vì next/image để không bị chặn remotePatterns.
                            // eslint-disable-next-line @next/next/no-img-element
                            ? <img src={p.cover_image} alt={p.name} className="w-full h-full object-cover" />
                            : <ImageOff size={24} className="text-stone-300" />}
                        </div>
                        <div className="min-w-0 md:hidden">
                          <div className="font-semibold truncate">{p.name}</div>
                          {p.sku && <div className="text-stone-400 font-mono text-xs">{p.sku}</div>}
                        </div>
                      </td>
                      <td className="hidden md:table-cell py-2 px-4 font-semibold whitespace-nowrap">{p.name}</td>
                      <td className="hidden md:table-cell py-2 px-4 text-stone-400 font-mono text-xs whitespace-nowrap">{p.sku || '—'}</td>
                      <td className="flex items-center justify-between md:table-cell py-2 px-4 text-stone-500 md:whitespace-nowrap tabular-nums">
                        <span className="text-[10px] uppercase text-stone-400 font-semibold md:hidden">Giá vốn</span>
                        {p.cost_price != null ? fmt(p.cost_price) : '—'}
                      </td>
                      <td className="flex items-center justify-between md:table-cell py-2 px-4 font-bold text-terracotta-dark md:whitespace-nowrap tabular-nums">
                        <span className="text-[10px] uppercase text-stone-400 font-semibold md:hidden">Giá bán</span>
                        {p.price != null ? fmt(p.price) : '—'}
                      </td>
                      <td className="flex items-center justify-between md:table-cell py-2 px-4 md:whitespace-nowrap tabular-nums">
                        <span className="text-[10px] uppercase text-stone-400 font-semibold md:hidden">Tồn kho</span>
                        {stockCount(p) !== undefined
                          ? <span className={`font-semibold ${status === 'out_of_stock' ? 'text-red-600' : status === 'low_stock' ? 'text-amber-600' : 'text-stone-700'}`}>{stockCount(p)}</span>
                          : <span className="text-stone-300">—</span>}
                      </td>
                      <td className="flex items-center justify-between md:table-cell py-2 px-4">
                        <span className="text-[10px] uppercase text-stone-400 font-semibold md:hidden">Trạng thái</span>
                        <span className={`flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full w-fit whitespace-nowrap ${
                          p.is_preorder
                            ? 'bg-orange-50 text-orange-600'
                            : status === 'out_of_stock'
                              ? 'bg-red-50 text-red-700'
                              : status === 'low_stock'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-green-50 text-green-700'
                        }`}>
                          {p.is_preorder ? (
                            <><Clock size={9} /> Đặt trước</>
                          ) : status === 'out_of_stock' ? (
                            'Hết hàng'
                          ) : status === 'low_stock' ? (
                            <><AlertTriangle size={9} /> Sắp hết ({stockCount(p)})</>
                          ) : (
                            'Còn hàng'
                          )}
                        </span>
                      </td>
                      <td className="block md:table-cell py-2 px-4 md:text-right">
                        {/* 3 nút phải nằm trong CHUNG 1 flex container -- mỗi <button> tự nó
                            là display:flex (block), nên nếu để rời rạc trong 1 <td>
                            table-cell, mỗi nút bị đẩy xuống dòng riêng dù cột đủ rộng. Bọc
                            chung 1 div flex-nowrap để cả 3 luôn nằm 1 hàng. */}
                        <div className="flex flex-nowrap items-center justify-end gap-1">
                          <button onClick={() => router.push(`/orders?quickAdd=${p.id}`)}
                            title="Tạo đơn thủ công với sản phẩm này"
                            className="flex items-center gap-1 text-xs bg-stone-100 rounded-lg px-2.5 py-1.5 hover:bg-stone-200 cursor-pointer">
                            <ClipboardList size={11} /> Tạo đơn
                          </button>
                          <button onClick={() => openEdit(p)}
                            className="flex items-center gap-1 text-xs bg-stone-100 rounded-lg px-2.5 py-1.5 hover:bg-stone-200 cursor-pointer">
                            <Pencil size={11} /> Sửa
                          </button>
                          <button onClick={() => handleDelete(p.id)}
                            className="flex items-center text-xs bg-red-50 text-red-600 rounded-lg px-2.5 py-1.5 hover:bg-red-100 cursor-pointer">
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto py-8 px-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-black text-lg">{editing.id ? 'Sửa sản phẩm' : 'Thêm sản phẩm'}</h2>
              <button onClick={() => setEditing(null)} className="text-stone-400 hover:text-stone-700 cursor-pointer">
                <X size={20} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Tên sản phẩm *</label>
                  <input value={editing.name} onChange={e => setEditing({ ...editing, name: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" required />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">SKU</label>
                  <input value={editing.sku} onChange={e => setEditing({ ...editing, sku: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Link Taobao</label>
                  <input value={editing.origin_url} onChange={e => setEditing({ ...editing, origin_url: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                </div>
                {categories.length > 0 && (
                  <div className="col-span-2">
                    <label className="text-xs font-semibold text-stone-500 block mb-1">Danh mục</label>
                    <select value={editing.category_id} onChange={e => setEditing({ ...editing, category_id: e.target.value })}
                      className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400 bg-white cursor-pointer">
                      <option value="">-- Chưa phân loại --</option>
                      {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </div>
                )}
              </div>

              <ImageUploader
                coverImage={editing.cover_image}
                images={editing.images}
                onCoverChange={url => setEditing({ ...editing, cover_image: url })}
                onImagesChange={imgs => setEditing({ ...editing, images: imgs })}
              />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Giá Taobao gốc (¥)</label>
                  <input type="text" inputMode="decimal" value={editing.taobao_price_cny}
                    onChange={e => setEditing({ ...editing, taobao_price_cny: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                  <p className="text-[10px] text-stone-400 mt-1">Tự tính giá vốn theo công thức ở Cài đặt. Bỏ trống nếu muốn tự nhập giá vốn thẳng.</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Cân nặng (kg)</label>
                  <input type="text" inputMode="decimal" value={editing.weight}
                    onChange={e => setEditing({ ...editing, weight: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                  <p className="text-[10px] text-stone-400 mt-1">Dùng tính phí ship GHTK và giá vốn</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Giá vốn</label>
                  <input type="text" inputMode="decimal" value={editing.cost_price}
                    onChange={e => setEditing({ ...editing, cost_price: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                  {suggestedCost != null && String(suggestedCost) !== editing.cost_price && (
                    <p className="text-[11px] text-blue-600 mt-1">
                      Gợi ý: {fmt(suggestedCost)} ·{' '}
                      <button type="button" onClick={() => setEditing({ ...editing, cost_price: String(suggestedCost) })}
                        className="underline hover:no-underline cursor-pointer font-semibold">
                        Dùng giá này
                      </button>
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Giá bán</label>
                  <input type="text" inputMode="decimal" value={editing.price}
                    onChange={e => setEditing({ ...editing, price: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                  {profitInfo && (
                    <p className={`text-[11px] mt-1 ${profitInfo.profit >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                      {profitInfo.profit >= 0 ? '↗' : '↘'} {profitInfo.profit >= 0 ? 'Lãi' : 'Lỗ'} {fmt(Math.abs(profitInfo.profit))} ({Math.abs(profitInfo.pct).toFixed(0)}% so với giá vốn)
                    </p>
                  )}
                </div>
              </div>

              {variantDrafts.length === 0 && (
                <div>
                  <label className="text-xs font-semibold text-stone-500 block mb-1">Tồn kho (không có biến thể)</label>
                  <input type="text" inputMode="numeric" value={editing.stock}
                    onChange={e => setEditing({ ...editing, stock: e.target.value.replace(/\D/g, '') })}
                    placeholder="Để trống nếu không theo dõi số lượng"
                    className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:border-stone-400" />
                </div>
              )}

              <div className="flex items-center gap-4 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={editing.is_preorder}
                    onChange={e => setEditing({ ...editing, is_preorder: e.target.checked })} />
                  Đặt trước (chưa về kho)
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={editing.is_bulky}
                    onChange={e => setEditing({ ...editing, is_bulky: e.target.checked })} />
                  Cồng kềnh (không auto tính ship)
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={editing.free_shipping}
                    onChange={e => setEditing({ ...editing, free_shipping: e.target.checked })} />
                  Freeship
                </label>
              </div>

              <div>
                <label className="text-xs font-semibold text-stone-500 block mb-2">Biến thể (Size / Màu)</label>
                <div className="space-y-2">
                  {variantDrafts.map((v, i) => (
                    <div key={v.id || `new-${i}`} className="flex gap-2 items-start bg-stone-50 rounded-lg p-2">
                      <input value={v.group_name} onChange={e => updateVariantRow(i, { group_name: e.target.value })}
                        placeholder="Nhóm (Size)" className="w-24 border rounded-lg px-2 py-1.5 text-xs outline-none focus:border-stone-400" />
                      <input value={v.option_name} onChange={e => updateVariantRow(i, { option_name: e.target.value })}
                        placeholder="Giá trị (M)" className="w-24 border rounded-lg px-2 py-1.5 text-xs outline-none focus:border-stone-400" />
                      <input type="text" inputMode="decimal" value={v.price} onChange={e => updateVariantRow(i, { price: e.target.value })}
                        placeholder="Giá bán" className="w-24 border rounded-lg px-2 py-1.5 text-xs outline-none focus:border-stone-400" />
                      <input type="text" inputMode="decimal" value={v.cost_price} onChange={e => updateVariantRow(i, { cost_price: e.target.value })}
                        placeholder="Giá vốn" className="w-24 border rounded-lg px-2 py-1.5 text-xs outline-none focus:border-stone-400" />
                      <input type="text" inputMode="numeric" value={v.stock}
                        onChange={e => updateVariantRow(i, { stock: e.target.value.replace(/\D/g, '') })}
                        placeholder="Tồn" className="w-16 border rounded-lg px-2 py-1.5 text-xs outline-none focus:border-stone-400" />
                      <button type="button" onClick={() => removeVariantRow(i)} className="text-red-400 hover:text-red-600 p-1 cursor-pointer">
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                <button type="button" onClick={addVariantRow}
                  className="mt-2 bg-stone-100 border border-stone-200 rounded-lg px-3 py-1.5 text-xs font-semibold hover:bg-stone-200 transition cursor-pointer">
                  + Thêm biến thể
                </button>
              </div>

              {error && <p className="text-red-500 text-xs">{error}</p>}

              <div className="flex gap-3 pt-2">
                <button onClick={handleSave} disabled={saving}
                  className="flex items-center gap-1.5 bg-terracotta text-white font-bold px-6 py-2.5 rounded-lg hover:bg-terracotta-dark transition disabled:opacity-50 cursor-pointer">
                  <Save size={15} />
                  {saving ? 'Đang lưu...' : 'Lưu'}
                </button>
                <button onClick={() => setEditing(null)}
                  className="border border-stone-200 px-6 py-2.5 rounded-lg text-sm hover:bg-stone-50 transition cursor-pointer">
                  Huỷ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
