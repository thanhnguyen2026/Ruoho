import Image from 'next/image'

// Logo thật của thương hiệu (public/logo.jpeg) — nền watercolor cam nhạt kèm
// nền trắng ở góc ảnh. Trên nền sáng (trang đăng nhập) hiện thẳng ảnh vì nền
// trắng của ảnh hoà vào nền card trắng. Trên nền tối (sidebar stone-900,
// `on="dark"`) phải bọc thêm khung nền trắng bo góc, không sẽ lộ viền trắng
// vuông xấu xung quanh vệt watercolor tròn.
export default function Logo({ size = 40, on = 'light' }: { size?: number; on?: 'light' | 'dark' }) {
  const img = (
    <Image
      src="/logo.jpeg"
      alt="Ruoho"
      width={size}
      height={size}
      className="object-cover rounded-lg"
      style={{ width: size, height: size }}
      priority
    />
  )

  if (on === 'dark') {
    return (
      <div className="rounded-lg bg-white p-1 flex-shrink-0" style={{ width: size, height: size }}>
        <Image
          src="/logo.jpeg"
          alt="Ruoho"
          width={size}
          height={size}
          className="object-cover rounded-md w-full h-full"
          priority
        />
      </div>
    )
  }

  return img
}
