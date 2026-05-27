import type { AllocationResponse } from './allocation';

export interface PerOrderDiff {
  orderId: string;
  greedyTruckId: string | null;
  hungarianTruckId: string | null;
  greedyEmptyMiles: number | null;
  hungarianEmptyMiles: number | null;
  difference: number | null;
  sameAssignment: boolean;
}

export interface ComparisonSummary {
  totalOrders: number;
  availableTrucks: number;
  greedyAssigned: number;
  hungarianAssigned: number;
  greedyTotalEmptyMiles: number;
  hungarianTotalEmptyMiles: number;
  greedyTotalLoadedMiles: number;
  hungarianTotalLoadedMiles: number;
  greedyUtilizationPercentage: number;
  hungarianUtilizationPercentage: number;
  emptyMileReductionPct: number;
  avoidedEmptyMiles: number;
}

export interface AllocationComparison {
  greedy: AllocationResponse;
  hungarian: AllocationResponse;
  perOrder: PerOrderDiff[];
  summary: ComparisonSummary;
}
