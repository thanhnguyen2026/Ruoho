-- Chạy trong SQL Editor của Supabase project Ruoho trước khi dùng tính năng
-- upload ảnh sản phẩm (nút "Chọn ảnh" ở trang Sản phẩm, gọi qua /api/upload).

-- Bucket công khai — ảnh sản phẩm không phải dữ liệu nhạy cảm (khác cost_price/
-- đơn hàng), cần public để hiển thị trực tiếp qua URL trong <img>/<Image>
-- không cần đính token, giống hệt cách nordichome dùng.
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do nothing;

create policy "images bucket public read" on storage.objects
  for select using (bucket_id = 'images');

-- Upload đi qua /api/upload dùng service-role key (supabaseAdmin), tự bỏ qua
-- RLS — nhưng vẫn khai báo policy cho authenticated để phòng khi cần thao tác
-- trực tiếp từ client (vd Supabase Dashboard) mà không qua route.
create policy "images bucket authenticated insert" on storage.objects
  for insert to authenticated with check (bucket_id = 'images');

create policy "images bucket authenticated update" on storage.objects
  for update to authenticated using (bucket_id = 'images');

create policy "images bucket authenticated delete" on storage.objects
  for delete to authenticated using (bucket_id = 'images');
