export interface Product {
  id: string
  name: string
  sku: string | null
  cost_price: number | null
  taobao_price_cny: number | null
  origin_url: string | null
  cover_image: string | null
  images: string[] | null
  weight: number
  price: number | null
  stock: number | null
  is_preorder: boolean
  is_bulky?: boolean
  free_shipping?: boolean
  // Cần chạy categories-migration.sql trước khi dùng — xem file đó.
  category_id?: string | null
  created_at: string
}

// Chỉ dùng để lọc/tìm sản phẩm nhanh trong nội bộ (trang Sản phẩm, form nhập
// đơn tay) — không phải cây danh mục điều hướng công khai như nordichome.
export interface Category {
  id: string
  name: string
  sort_order: number
  created_at: string
}

export interface ProductVariant {
  id: string
  product_id: string
  group_name: string
  option_name: string
  price: number | null
  cost_price: number | null
  stock: number
  weight: number | null
  sku: string | null
  image_url: string | null
  sort_order: number
}

export type SalesChannel = 'facebook' | 'tiktok' | 'shopee' | 'other'

export const SALES_CHANNEL_LABEL: Record<SalesChannel, string> = {
  facebook: 'Facebook',
  tiktok:   'TikTok',
  shopee:   'Shopee',
  other:    'Khác',
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'completed' | 'cancelled'

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending:   'Chờ xử lý',
  confirmed: 'Đã xác nhận',
  shipping:  'Đang giao',
  completed: 'Hoàn tất',
  cancelled: 'Đã huỷ',
}

export type PurchaseStatus = 'not_ordered' | 'ordered' | 'arrived'

export const PURCHASE_STATUS_LABEL: Record<PurchaseStatus, string> = {
  not_ordered: 'Chưa đặt Taobao',
  ordered:     'Đã đặt Taobao',
  arrived:     'Đã về kho',
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  product_name: string
  product_image: string | null
  price: number
  quantity: number
  cost_price: number | null
  origin_url: string | null
  variant_id: string | null
  variant_label: string | null
  purchase_status: PurchaseStatus
  ordered_at: string | null
  arrived_at: string | null
  taobao_tracking_code: string | null
}

export interface Order {
  id: string
  order_code: string
  customer_name: string
  customer_phone: string
  customer_address: string
  customer_district: string | null
  customer_ward: string | null
  customer_note: string | null
  channel: SalesChannel
  payment_method: 'cod' | 'bank'
  payment_status: 'pending' | 'paid'
  status: OrderStatus
  subtotal: number
  total: number
  shipping_fee: number
  shipping_zone: string | null
  total_weight: number | null
  tracking_code: string | null
  revenue: number | null
  cost: number | null
  profit: number | null
  cancel_reason: string | null
  // Cần chạy refund-cancel-settings-migration.sql trước khi dùng — xem file đó.
  refund_amount?: number
  stock_restored?: boolean
  updated_at?: string | null
  created_at: string
}
