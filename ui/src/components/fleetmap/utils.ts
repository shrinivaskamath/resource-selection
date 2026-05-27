const MILES_PER_KM = 0.621371;

export const milesToKm = (miles: number): number => miles / MILES_PER_KM;

export const formatKm = (km: number): string => {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(km < 10 ? 1 : 0)} km`;
};

export const formatMilesAsKm = (miles: number): string => formatKm(milesToKm(miles));

// "truck-007" -> "T-7". Falls back to the original id if the pattern doesn't
// match (e.g. ad-hoc truck identifiers).
export const shortTruckId = (id: string): string => {
  const match = /^truck-0*(\d+)$/.exec(id);
  return match ? `T-${match[1]}` : id;
};

export const shortOrderId = (id: string): string => {
  const match = /^order-0*(\d+)$/.exec(id);
  return match ? `O-${match[1]}` : id;
};

export const polylineMidpoint = (
  coords: [number, number][],
  bangaloreFallback: [number, number],
): [number, number] => {
  if (coords.length === 0) return bangaloreFallback;
  if (coords.length === 1) return coords[0];
  if (coords.length === 2) {
    return [
      (coords[0][0] + coords[1][0]) / 2,
      (coords[0][1] + coords[1][1]) / 2,
    ];
  }
  return coords[Math.floor(coords.length / 2)];
};
