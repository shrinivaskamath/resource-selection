// Orders are scoped to a single (implicit) day, so requestedTime is just a
// 24-hour HH:MM string (e.g. "08:30") rather than a full ISO timestamp.
export interface Order {
  id: string;
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  requiredCapacity: number;
  priority: number;
  requestedTime: string;
  sourceLocationName: string;
  destinationLocationName: string;
}

export interface OrderFormData {
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  requiredCapacity: number;
  priority: number;
  requestedTime: string;
  sourceLocationName: string;
  destinationLocationName: string;
}

export const emptyOrderForm = (): OrderFormData => {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 12.98,
    destinationLongitude: 77.61,
    requiredCapacity: 5,
    priority: 3,
    requestedTime: `${hh}:${mm}`,
    sourceLocationName: '',
    destinationLocationName: '',
  };
};
