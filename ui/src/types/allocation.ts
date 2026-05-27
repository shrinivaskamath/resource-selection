export type AllocationAlgorithm = 'greedy' | 'hungarian';

export interface Assignment {
  orderId: string;
  truckId: string;
  algorithm: AllocationAlgorithm;
  emptyMiles: number;
  loadedMiles: number;
  score: number;
  explanation: string;
}

export interface AllocationMetrics {
  algorithm: AllocationAlgorithm;
  totalOrders: number;
  assignedOrders: number;
  unassignedOrders: number;
  totalEmptyMiles: number;
  totalLoadedMiles: number;
  averageEmptyMiles: number;
  averageScore: number;
}

export interface AllocationResponse {
  algorithm: AllocationAlgorithm;
  assignments: Assignment[];
  unassignedOrderIds: string[];
  metrics: AllocationMetrics;
  explanations: string[];
}
