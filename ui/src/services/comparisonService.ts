import api from './api';
import type { AllocationComparison } from '../types/comparison';

export const comparisonService = {
  run: () => api.post<AllocationComparison>('/allocation/compare').then((r) => r.data),
};
