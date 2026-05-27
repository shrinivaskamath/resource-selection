import api from './api';
import type {
  AllocationSettings,
  AllocationSettingsUpdate,
} from '../types/settings';

export const settingsService = {
  get: () => api.get<AllocationSettings>('/settings').then((r) => r.data),
  update: (patch: AllocationSettingsUpdate) =>
    api.put<AllocationSettings>('/settings', patch).then((r) => r.data),
  reset: () =>
    api.post<AllocationSettings>('/settings/reset').then((r) => r.data),
};
