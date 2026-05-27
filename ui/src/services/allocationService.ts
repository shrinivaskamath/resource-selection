import api from './api';
import type { AllocationResponse } from '../types/allocation';

export const allocationService = {
  greedy: () => api.post<AllocationResponse>('/allocation/greedy').then((r) => r.data),
  hungarian: () =>
    api.post<AllocationResponse>('/allocation/hungarian').then((r) => r.data),
  getLast: () =>
    api.get<AllocationResponse | null>('/allocation/last').then((r) => r.data),
};
