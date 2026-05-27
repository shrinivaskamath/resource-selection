export interface RouteSegment {
  id: string;
  fromLatitude: number;
  fromLongitude: number;
  toLatitude: number;
  toLongitude: number;
}

export interface RouteResult {
  coordinates: [number, number][];
  distanceMeters: number;
  durationSeconds: number;
  isFallback: boolean;
}

export interface RouteBatchResponse {
  routes: Record<string, RouteResult>;
}
