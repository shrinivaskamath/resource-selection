import api from './api';
import type { Order, OrderFormData } from '../types/order';

// Orders are scoped to a single day — requestedTime is a 24h HH:MM string and
// can be sent to the API service as-is. No transformation needed.
export const orderService = {
  getAll: () => api.get<Order[]>('/orders').then((r) => r.data),
  create: (data: OrderFormData) =>
    api.post<Order>('/orders', data).then((r) => r.data),
  update: (id: string, data: OrderFormData) =>
    api.put<Order>(`/orders/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/orders/${id}`),
};
