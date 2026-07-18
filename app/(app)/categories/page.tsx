'use client'
import { useEffect, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { Category } from '@/types'
import { useConfirm } from '@/components/admin/useConfirm'
import { useToast } from '@/components/admin/useToast'
import { FolderTree, Plus, Pencil, Trash2 } from 'lucide-react'

export default function CategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [productCounts, setProductCounts] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [newName, setNewName] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const { confirm, ConfirmDialog } = useConfirm()
  const { showToast, Toast } = useToast()

  const load = async () => {
    setLoading(true)
    const [c, p] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order').order('created_at'),
      supabase.from('products').select('category_id'),
    ])
    setCategories((c.data as unknown as Category[]) || [])
    const counts: Record<string, number> = {}
    p.data?.forEach(row => {
      if (row.category_id) counts[row.category_id] = (counts[row.category_id] || 0) + 1
    })
    setProductCounts(counts)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- load() chỉ setState sau khi await xong dữ liệu từ Supabase, không phải setState đồng bộ ngay trong effect.
  useEffect(() => { load() }, [])

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const name = newName.trim()
    if (!name) return
    setAdding(true)
    const { error } = await supabase.from('categories').insert({ name, sort_order: categories.length })
    setAdding(false)
    if (error) { showToast(error.message); return }
    setNewName('')
    load()
  }

  const startEdit = (c: Category) => { setEditingId(c.id); setEditingName(c.name) }

  const saveEdit = async () => {
    if (!editingId) return
    const name = editingName.trim()
    if (!name) { setEditingId(null); return }
    await supabase.from('categories').update({ name }).eq('id', editingId)
    setEditingId(null)
    load()
  }

  const handleDelete = async (c: Category) => {
    const count = productCounts[c.id] || 0
    const msg = count > 0
      ? `Xoá danh mục "${c.name}"? ${count} sản phẩm đang gán danh mục này sẽ chuyển về "Chưa phân loại".`
      : `Xoá danh mục "${c.name}"?`
    if (!(await confirm(msg, { danger: true }))) return
    await supabase.from('categories').delete().eq('id', c.id)
    load()
  }

  return (
    <div>
      {ConfirmDialog}
      {Toast}

      <div className="flex items-center gap-3 mb-1">
        <div className="w-10 h-10 rounded-xl bg-terracotta flex items-center justify-center flex-shrink-0">
          <FolderTree size={18} className="text-white" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-black leading-tight font-serif">Danh mục</h1>
      </div>
      <p className="text-stone-400 text-sm mb-6 ml-[52px]">
        Chỉ dùng để lọc/tìm sản phẩm nhanh ở trang Sản phẩm và khi nhập đơn tay — không hiển thị cho khách.
      </p>

      <form onSubmit={handleAdd} className="flex gap-2 mb-5 max-w-md">
        <input value={newName} onChange={e => setNewName(e.target.value)}
          placeholder="Tên danh mục mới (VD: Áo, Quần, Váy...)"
          className="flex-1 text-sm border border-stone-200 rounded-xl px-3.5 py-2 outline-none focus:border-stone-400 bg-white" />
        <button type="submit" disabled={adding || !newName.trim()}
          className="flex items-center gap-1.5 bg-terracotta text-white rounded-xl px-4 py-2 text-sm font-bold hover:bg-terracotta-dark transition disabled:opacity-50 cursor-pointer">
          <Plus size={15} /> Thêm
        </button>
      </form>

      <div className="bg-white rounded-2xl shadow-sm border border-stone-100 overflow-hidden max-w-md">
        {loading ? (
          <div className="text-center py-12 text-stone-400 text-sm">Đang tải...</div>
        ) : categories.length === 0 ? (
          <div className="text-center py-12 text-stone-400 text-sm">Chưa có danh mục nào.</div>
        ) : (
          <div className="divide-y divide-stone-100">
            {categories.map(c => (
              <div key={c.id} className="flex items-center gap-2 px-4 py-3">
                {editingId === c.id ? (
                  <input value={editingName} onChange={e => setEditingName(e.target.value)}
                    onBlur={saveEdit}
                    onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingId(null) }}
                    autoFocus
                    className="flex-1 text-sm border border-stone-300 rounded-lg px-2 py-1 outline-none focus:border-stone-400" />
                ) : (
                  <span className="flex-1 text-sm font-semibold">{c.name}</span>
                )}
                <span className="text-xs text-stone-400 tabular-nums">{productCounts[c.id] || 0} sản phẩm</span>
                <button onClick={() => startEdit(c)} className="text-stone-400 hover:text-stone-700 p-1.5 cursor-pointer">
                  <Pencil size={13} />
                </button>
                <button onClick={() => handleDelete(c)} className="text-stone-400 hover:text-red-600 p-1.5 cursor-pointer">
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
