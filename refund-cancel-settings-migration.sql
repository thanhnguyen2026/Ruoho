-- Chạy trong SQL Editor của project Supabase Ruoho trước khi dùng các tính
-- năng mới ở đợt cập nhật giao diện admin (đồng bộ với nordichome):
--   1. Huỷ đơn có nhập lý do + số tiền hoàn (nếu đơn đã thanh toán) + tự khôi
--      phục tồn kho — cần refund_amount/stock_restored/updated_at.
--   2. Nhắc khách chuyển khoản có kèm thông tin ngân hàng + link Messenger —
--      cần bảng settings key-value (giống nordichome).

-- orders.cancel_reason đã có sẵn từ schema gốc, chỉ thêm 3 cột còn thiếu.
alter table public.orders
  add column if not exists refund_amount numeric not null default 0,
  add column if not exists stock_restored boolean not null default false,
  add column if not exists updated_at timestamptz;

-- Bảng cấu hình key-value dùng chung (bank_id, bank_account, bank_holder,
-- chat_messenger_url, facebook_url, site_name, logo_url...) — đọc bằng
-- supabase.from('settings').select('key,value') rồi gộp thành object, y hệt
-- pattern nordichome đang dùng.
create table if not exists public.settings (
  key text primary key,
  value text
);

alter table public.settings enable row level security;

create policy "authenticated full access" on public.settings
  for all to authenticated using (true) with check (true);
