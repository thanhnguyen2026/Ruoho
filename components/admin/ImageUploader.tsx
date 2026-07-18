'use client'
import { useRef, useState } from 'react'
import { ImageOff, Upload, Loader2, ChevronLeft, ChevronRight, X } from 'lucide-react'

interface Props {
  coverImage: string
  images: string[]
  onCoverChange: (url: string) => void
  onImagesChange: (urls: string[]) => void
}

// Ảnh có thể đến từ 2 nguồn: upload file thật (nén qua /api/upload, lưu vào
// Supabase Storage — domain đã khai trong next.config.ts) hoặc dán thẳng URL
// ảnh Taobao/nguồn khác (domain bất kỳ, không kiểm soát được). Dùng <img>
// thường thay vì next/image cho cả 2 trường hợp để không bị chặn bởi
// remotePatterns khi admin dán URL ngoài — nhất quán với products/orders page.
export default function ImageUploader({ coverImage, images, onCoverChange, onImagesChange }: Props) {
  const coverRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)

  const uploadFile = async (file: File): Promise<string | null> => {
    const formData = new FormData()
    formData.append('file', file)
    const res = await fetch('/api/upload', { method: 'POST', body: formData })
    const data = await res.json()
    return data.url || null
  }

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const url = await uploadFile(file)
    if (url) onCoverChange(url)
    setUploading(false)
    e.target.value = ''
  }

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (!files.length) return
    setUploading(true)
    const urls: string[] = []
    for (const file of files) {
      const url = await uploadFile(file)
      if (url) urls.push(url)
    }
    onImagesChange([...images, ...urls])
    setUploading(false)
    e.target.value = ''
  }

  const removeImage = (idx: number) => {
    onImagesChange(images.filter((_, i) => i !== idx))
  }

  const moveImage = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= images.length) return
    const next = [...images]
    ;[next[idx], next[target]] = [next[target], next[idx]]
    onImagesChange(next)
  }

  return (
    <div className="space-y-4">
      {/* Cover image */}
      <div>
        <label className="text-xs font-semibold text-stone-500 block mb-2">Ảnh đại diện (ảnh chính)</label>
        <div className="flex gap-3 items-start">
          <div className="relative w-24 h-24 bg-stone-100 rounded-xl border-2 border-dashed border-stone-200 flex items-center justify-center overflow-hidden flex-shrink-0">
            {coverImage
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={coverImage} alt="Ảnh đại diện" className="w-full h-full object-cover" />
              : <ImageOff size={28} className="text-stone-300" />}
          </div>
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <input ref={coverRef} type="file" accept="image/*" className="hidden" onChange={handleCoverUpload} />
              <button type="button" onClick={() => coverRef.current?.click()} disabled={uploading}
                className="flex items-center gap-1.5 bg-stone-100 border border-stone-200 rounded-lg px-3 py-2 text-xs font-semibold hover:bg-stone-200 transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
                {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                {uploading ? 'Đang upload...' : 'Chọn ảnh đại diện'}
              </button>
              {coverImage && (
                <button type="button" onClick={() => onCoverChange('')}
                  className="text-red-500 text-xs hover:underline cursor-pointer">Xoá</button>
              )}
            </div>
            <input
              value={coverImage}
              onChange={e => onCoverChange(e.target.value)}
              placeholder="hoặc dán URL ảnh (VD: link ảnh Taobao)"
              className="w-full border border-stone-200 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:border-stone-400"
            />
          </div>
        </div>
      </div>

      {/* Gallery images */}
      <div>
        <label className="text-xs font-semibold text-stone-500 block mb-2">Ảnh chi tiết (nhiều ảnh — các góc/màu khác nhau)</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {images.map((img, i) => (
            <div key={i} className="relative w-20 h-20 bg-stone-100 rounded-lg overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt={`Ảnh chi tiết ${i + 1}`} className="w-full h-full object-cover" />
              <button type="button" onClick={() => removeImage(i)}
                className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center shadow-sm cursor-pointer">
                <X size={11} />
              </button>
              <div className="absolute bottom-1 left-1 right-1 flex justify-between gap-1">
                <button type="button" onClick={() => moveImage(i, -1)} disabled={i === 0}
                  className="bg-black/60 text-white rounded w-5 h-5 flex items-center justify-center disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed">
                  <ChevronLeft size={12} />
                </button>
                <button type="button" onClick={() => moveImage(i, 1)} disabled={i === images.length - 1}
                  className="bg-black/60 text-white rounded w-5 h-5 flex items-center justify-center disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed">
                  <ChevronRight size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
        <input ref={galleryRef} type="file" accept="image/*" multiple className="hidden" onChange={handleGalleryUpload} />
        <button type="button" onClick={() => galleryRef.current?.click()} disabled={uploading}
          className="flex items-center gap-1.5 bg-stone-100 border border-stone-200 rounded-lg px-3 py-2 text-xs font-semibold hover:bg-stone-200 transition disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed">
          {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
          {uploading ? 'Đang upload...' : 'Thêm ảnh chi tiết'}
        </button>
      </div>
    </div>
  )
}
