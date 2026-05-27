export interface AlgorithmWeights {
  emptyMilesWeight: number;
  capacityPenaltyWeight: number;
  orderTimeWeight: number;
  priorityWeight: number;
}

export interface ConstraintToggles {
  enforceAvailability: boolean;
  enforceCapacity: boolean;
  enforceShiftWindow: boolean;
}

export interface AllocationSettings {
  greedy: AlgorithmWeights;
  hungarian: AlgorithmWeights;
  constraints: ConstraintToggles;
}

export interface AllocationSettingsUpdate {
  greedy?: AlgorithmWeights;
  hungarian?: AlgorithmWeights;
  constraints?: ConstraintToggles;
}

// Mirrors service ``app.services.settings.DEFAULTS``. Used as a local fallback
// while the GET /settings request is in flight and as the target for "Reset".
export const DEFAULT_SETTINGS: AllocationSettings = {
  greedy: {
    emptyMilesWeight: 0.8,
    capacityPenaltyWeight: 0.2,
    orderTimeWeight: 0.0,
    priorityWeight: 0.0,
  },
  hungarian: {
    emptyMilesWeight: 1.0,
    capacityPenaltyWeight: 1.0,
    orderTimeWeight: 0.0,
    priorityWeight: 0.0,
  },
  constraints: {
    enforceAvailability: true,
    enforceCapacity: true,
    enforceShiftWindow: true,
  },
};
