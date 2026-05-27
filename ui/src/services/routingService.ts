import api from './api';
import type { RouteBatchResponse, RouteResult, RouteSegment } from '../types/routing';

export const routingService = {
  batch: (segments: RouteSegment[]): Promise<Record<string, RouteResult>> =>
    api
      .post<RouteBatchResponse>('/routes/batch', { segments })
      .then((response) => response.data.routes),
};
