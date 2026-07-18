-- Chạy trong SQL Editor của project Supabase Ruoho để thêm danh mục sản phẩm
-- — chỉ dùng để LỌC/TÌM nhanh trong nội bộ (trang Sản phẩm, form nhập đơn tay)
-- khi catalog nhiều lên, KHÔNG phải cây danh mục điều hướng cho khách như
-- nordichome (không có storefront công khai nên không cần ảnh/thứ tự hiển
-- thị/ẩn-hiện phức tạp).

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sort_order integer default 0,
  created_at timestamptz default now()
);

alter table public.categories enable row level security;

create policy "authenticated full access" on public.categories
  for all to authenticated using (true) with check (true);

-- on delete set null — xoá danh mục không xoá theo sản phẩm, chỉ gỡ gán.
alter table public.products
  add column if not exists category_id uuid references public.categories(id) on delete set null;

create index if not exists products_category_id_idx on public.products(category_id);
