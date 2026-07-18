-- Schema cho project Supabase MỚI (tách biệt hoàn toàn khỏi nordichome).
-- Chạy trong SQL Editor của project Supabase mới, sau khi đã tạo project
-- và bật Auth email/password cho tài khoản admin (xem README.md mục bootstrap).

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text,
  cost_price numeric,              -- giá vốn cuối (tính từ taobaoCost hoặc nhập tay)
  taobao_price_cny numeric,        -- giá gốc Taobao (¥) để auto tính cost_price
  origin_url text,                 -- link Taobao
  cover_image text,
  images text[],
  weight numeric default 0.3,      -- cân nặng ước tính (kg)
  price numeric,                   -- giá bán đề xuất (tham khảo)
  stock integer,                   -- null = không theo dõi số lượng
  is_preorder boolean default false,
  -- is_bulky/free_shipping: dùng bởi lib/shipping.ts (calcTotalWeight) và
  -- ManualOrderForm khi auto gợi ý phí ship GHTK — không có trong bảng liệt
  -- kê gốc của handoff nhưng bắt buộc phải có để 2 file đó chạy được.
  is_bulky boolean default false,
  free_shipping boolean default false,
  created_at timestamptz default now()
);

-- Biến thể: Size (S/M/L/XL) x Màu
create table product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id) on delete cascade,
  group_name text not null,        -- vd "Size", "Màu"
  option_name text not null,       -- vd "M", "Đỏ"
  price numeric,
  cost_price numeric,
  stock integer default 0,
  weight numeric,
  sku text,
  image_url text,
  sort_order integer default 0
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  customer_district text,
  customer_ward text,
  customer_note text,
  channel text not null default 'facebook',  -- 'facebook' | 'tiktok' | 'shopee' | 'other'
  payment_method text not null default 'cod', -- 'cod' | 'bank'
  payment_status text default 'pending',
  status text not null default 'pending',    -- pending/confirmed/shipping/completed/cancelled
  subtotal numeric not null,
  total numeric not null,
  shipping_fee numeric default 0,
  shipping_zone text,               -- tỉnh, dùng để tính lại phí GHTK
  total_weight numeric,
  tracking_code text,               -- mã vận đơn GHTK
  revenue numeric,
  cost numeric,
  profit numeric,
  cancel_reason text,
  created_at timestamptz default now()
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade,
  product_id uuid references products(id),
  product_name text not null,
  product_image text,
  price numeric not null,
  quantity integer not null,
  cost_price numeric,
  origin_url text,
  variant_id uuid references product_variants(id),
  variant_label text,
  purchase_status text default 'not_ordered',  -- not_ordered | ordered | arrived
  ordered_at timestamptz,
  arrived_at timestamptz,
  taobao_tracking_code text
);

create index order_items_order_id_idx on order_items(order_id);
create index orders_created_at_idx on orders(created_at desc);
create index product_variants_product_id_idx on product_variants(product_id);

-- RLS: không có trong bảng liệt kê gốc của handoff, nhưng bắt buộc phải có.
-- NEXT_PUBLIC_SUPABASE_ANON_KEY nằm trong bundle JS gửi xuống trình duyệt —
-- ai cũng đọc được key này. Nếu không bật RLS, bất kỳ ai biết URL Supabase
-- + anon key đều gọi thẳng REST API đọc/ghi toàn bộ đơn hàng, khách hàng,
-- giá vốn... mà không cần qua app hay đăng nhập. Vì app này không có
-- storefront công khai, chỉ cho phép người đã đăng nhập (authenticated).
alter table products enable row level security;
alter table product_variants enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;

create policy "authenticated full access" on products
  for all to authenticated using (true) with check (true);
create policy "authenticated full access" on product_variants
  for all to authenticated using (true) with check (true);
create policy "authenticated full access" on orders
  for all to authenticated using (true) with check (true);
create policy "authenticated full access" on order_items
  for all to authenticated using (true) with check (true);
