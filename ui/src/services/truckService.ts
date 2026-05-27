import api from './api';
import type { Truck, TruckFormData } from '../types/truck';

export const truckService = {
  getAll: () => api.get<Truck[]>('/trucks').then((r) => r.data),
  create: (data: TruckFormData) => api.post<Truck>('/trucks', data).then((r) => r.data),
  update: (id: string, data: TruckFormData) =>
    api.put<Truck>(`/trucks/${id}`, data).then((r) => r.data),
  delete: (id: string) => api.delete(`/trucks/${id}`),
};
