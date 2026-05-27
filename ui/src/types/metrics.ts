export interface FleetMetrics {
  totalTrucks: number;
  availableTrucks: number;
  totalOrders: number;
  hasAllocation: boolean;
  lastAlgorithm: 'greedy' | 'hungarian' | null;
  lastAllocationAt: string | null;
  assignedOrders: number;
  unassignedOrders: number;
  totalEmptyMiles: number;
  averageEmptyMiles: number;
  totalLoadedMiles: number;
  utilizationPercentage: number;
}
