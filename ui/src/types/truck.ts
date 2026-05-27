export interface Truck {
  id: string;
  name: string;
  currentLatitude: number;
  currentLongitude: number;
  capacity: number;
  available: boolean;
  capabilities: string[];
  locationName: string;
  shiftStart: string;
  shiftEnd: string;
}

export interface TruckFormData {
  name: string;
  currentLatitude: number;
  currentLongitude: number;
  capacity: number;
  available: boolean;
  capabilities: string[];
  locationName: string;
  shiftStart: string;
  shiftEnd: string;
}

export const emptyTruckForm = (): TruckFormData => ({
  name: '',
  currentLatitude: 12.9716,
  currentLongitude: 77.5946,
  capacity: 10,
  available: true,
  capabilities: [],
  locationName: '',
  shiftStart: '08:00',
  shiftEnd: '18:00',
});

// "06:00" -> "6:00 AM", "16:30" -> "4:30 PM", "00:15" -> "12:15 AM".
export const formatShiftTime = (hhmm: string): string => {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return hhmm || '—';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${h12}:${m.toString().padStart(2, '0')} ${period}`;
};

export const formatShiftRange = (start: string, end: string): string => {
  if (!start && !end) return '—';
  return `${formatShiftTime(start)} – ${formatShiftTime(end)}`;
};
