// ─── Producción ───────────────────────────────────────────────
export type ProductionStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';

export interface ProductionItem {
  id: string;
  production_order_id: string;
  product_id: string;
  product_name: string;
  sku: string;
  quantity: number;
  produced_quantity: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
}

export interface ProductionOrder {
  id: string;
  order_id: string;
  order_number: string;
  status: ProductionStatus;
  priority: Priority;
  notes?: string;
  order_notes?: string;
  customer_name: string;
  customer_email?: string;
  customer_phone?: string;
  shipping_address?: string;
  total?: number;
  item_count?: number;
  items: ProductionItem[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
  assigned_to?: string;
}

export interface ProductionStats {
  total_orders: number;
  pending_orders: number;
  in_progress_orders: number;
  completed_orders: number;
  cancelled_orders: number;
  urgent_orders: number;
  avg_production_time_minutes: number;
}

export interface ProductionLog {
  id: string;
  production_order_id: string;
  user_id?: string;
  user_email?: string;
  action: string;
  notes?: string;
  created_at: string;
}

// ─── Materias primas ──────────────────────────────────────────
export type RawMaterialCategory = 'PIEDRA' | 'BOLSA' | 'CARBON' | 'AROMA' | 'OTRO';
export type StockStatus = 'OK' | 'STOCK_BAJO' | 'SIN_STOCK';

export interface RawMaterial {
  id: string;
  sku: string;
  name: string;
  category: RawMaterialCategory;
  unit: string;
  stock: number;
  min_stock: number;
  produced: number;
  consumed: number;
  disponible?: number;
  stock_status: StockStatus;
  active: boolean;
  notes?: string;
  updated_at: string;
}

export interface RawMaterialStats {
  total: number;
  sin_stock: number;
  stock_bajo: number;
  ok: number;
  total_produced: number;
  total_consumed: number;
}

// ─── Notificaciones ───────────────────────────────────────────
export interface AppNotification {
  id: string;
  user_id?: string;
  role?: string;
  type: string;
  title: string;
  message?: string;
  data?: any;
  link?: string;
  read_at?: string;
  created_at: string;
}

// ─── Inventario / Productos ───────────────────────────────────
export interface Product {
  id: string;
  name: string;
  sku: string;
  stock: number;
  min_stock: number;
  price?: number;
  category?: string;
  active: boolean;
}

export type ReportPriority = 'ALTA' | 'MEDIA' | 'BAJA';
export type ReportStatus = 'PENDIENTE' | 'LEIDO' | 'RESUELTO' | 'RECHAZADO';

export interface StockReport {
  id: string;
  product_id: string;
  product_name: string;
  current_stock: number;
  needed_quantity: number;
  priority: ReportPriority;
  status: ReportStatus;
  notes?: string;
  admin_notes?: string;
  created_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
}

// ─── Auth ─────────────────────────────────────────────────────
export interface User {
  id: string;
  email: string;
  role: 'FACTORY' | 'ADMIN';
  name?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  loading: boolean;
}

// ─── Pagination ───────────────────────────────────────────────
export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}