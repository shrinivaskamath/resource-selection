import api from './api';
import type { FleetMetrics } from '../types/metrics';

export const metricsService = {
  get: () => api.get<FleetMetrics>('/metrics').then((r) => r.data),
};
