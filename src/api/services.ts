import api from './client';
import {
  ProductionOrder, ProductionStats, ProductionLog,
  RawMaterial, RawMaterialStats, AppNotification,
  Product, StockReport,
} from '../types';

// ─── Production Orders ────────────────────────────────────────
// Endpoint real: /api/factory/production-orders
export const productionService = {
  getOrders: (params: { page?: number; limit?: number; status?: string }) => {
    const qs = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return api.get<{ productionOrders: ProductionOrder[]; pagination: any }>(
      `/api/factory/production-orders${qs ? '?' + qs : ''}`
    );
  },

  getById: (id: string) =>
    api.get<ProductionOrder>(`/api/factory/production-orders/${id}`),

  getLogs: (id: string) =>
    api.get<ProductionLog[]>(`/api/factory/production-orders/${id}/logs`),

  getStats: () =>
    api.get<ProductionStats>('/api/factory/production-orders/stats'),

  start: (id: string) =>
    api.patch<ProductionOrder>(`/api/factory/production-orders/${id}/start`),

  complete: (id: string) =>
    api.patch<ProductionOrder>(`/api/factory/production-orders/${id}/complete`),
};

// ─── Raw Materials ────────────────────────────────────────────
export const rawMaterialService = {
  getAll: (params?: { category?: string; low_stock?: boolean }) => {
    const qs = params
      ? '?' + new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : '';
    return api.get<{ success: boolean; data: RawMaterial[] }>(`/api/factory/raw-materials${qs}`);
  },

  getStats: () =>
    api.get<{ success: boolean; data: RawMaterialStats }>('/api/factory/raw-materials/stats'),

  getLowStock: () =>
    api.get<{ success: boolean; data: RawMaterial[] }>('/api/factory/raw-materials/low-stock'),

  addStock: (id: string, quantity: number, reason: string) =>
    api.post<{ success: boolean; data: any }>(`/api/factory/raw-materials/${id}/add-stock`, { quantity, reason }),
};

// ─── Notifications ────────────────────────────────────────────
export const notificationService = {
  getByRole: (role: string, limit = 50) =>
    api.get<{ success: boolean; notifications: AppNotification[]; unread_count: number }>(
      `/api/notifications/role/${role}?limit=${limit}`
    ),

  markAsRead: (id: string) =>
    api.patch(`/api/notifications/${id}/read`),

  markAllAsRead: (role: string) =>
    api.patch(`/api/notifications/role/${role}/read-all`),

  getUnreadCount: () =>
    api.get<{ count: number }>('/api/notifications/unread/count'),
};

// ─── Inventory / Products ─────────────────────────────────────
// Endpoint real: /api/inventory/products
export const inventoryService = {
  getProducts: (params?: { page?: number; limit?: number; low_stock?: boolean }) => {
    const qs = params
      ? '?' + new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : '';
    return api.get<{ success: boolean; products: Product[]; pagination: any }>(`/api/inventory/products${qs}`);
  },
};

// ─── Stock Reports ────────────────────────────────────────────
// Endpoint real: /api/inventory/products/stock-reports
export const stockReportService = {
  getAll: (params?: { page?: number; limit?: number }) => {
    const qs = params
      ? '?' + new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v !== undefined)
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : '';
    return api.get<{ success: boolean; reports: StockReport[]; pagination: any }>(
      `/api/inventory/products/stock-reports${qs}`
    );
  },

  create: (data: {
    product_id: string;
    needed_quantity: number;
    priority: 'ALTA' | 'MEDIA' | 'BAJA';
    notes?: string;
  }) =>
    api.post<{ success: boolean; report: StockReport }>(
      '/api/inventory/products/stock-reports',
      data
    ),
};