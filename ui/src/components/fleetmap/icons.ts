import L from 'leaflet';

// Inline SVG markers so we don't need a sprite or extra HTTP requests. The
// glyphs are intentionally simple silhouettes so they read well even at
// 28x28 pixels on a busy Positron tile background.

const TRUCK_SVG = `
<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path fill="currentColor" d="M3 6h11v8H3z"/>
  <path fill="currentColor" d="M14 9h4l3 3v2h-7z"/>
  <circle cx="7" cy="17" r="2" fill="#fff"/>
  <circle cx="7" cy="17" r="1.2" fill="#1f1f1f"/>
  <circle cx="17" cy="17" r="2" fill="#fff"/>
  <circle cx="17" cy="17" r="1.2" fill="#1f1f1f"/>
</svg>
`;

// Classic teardrop pin with a hollow centre dot. Used for pickups (blue)
// and destinations (red).
const PIN_SVG = `
<svg viewBox="0 0 24 32" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <path fill="currentColor" d="M12 0c6.6 0 12 5.2 12 11.6 0 7.6-10 19.4-11.4 20.7a0.85 0.85 0 0 1-1.2 0C10 31 0 19.2 0 11.6 0 5.2 5.4 0 12 0z"/>
  <circle cx="12" cy="11" r="4" fill="#fff"/>
</svg>
`;

interface MarkerOptions {
  selected?: boolean;
  label?: string;
  // Optional colour override. Used to render unassigned pickups /
  // destinations in gray instead of the default blue / red.
  color?: string;
}

export const truckIcon = ({ selected, label, color = '#2e7d32' }: MarkerOptions = {}) =>
  L.divIcon({
    className: `fleet-marker fleet-truck-marker${selected ? ' fleet-marker-selected' : ''}`,
    html: `
      <div class="fleet-marker-shadow"></div>
      <div class="fleet-truck-body" style="color:${color}">
        ${TRUCK_SVG}
      </div>
      ${label ? `<div class="fleet-marker-label">${label}</div>` : ''}
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -22],
  });

export const pickupIcon = ({ selected, label, color = '#2563eb' }: MarkerOptions = {}) =>
  L.divIcon({
    className: `fleet-marker fleet-pin-marker${selected ? ' fleet-marker-selected' : ''}`,
    html: `
      <div class="fleet-pin-body" style="color:${color}">${PIN_SVG}</div>
      ${label ? `<div class="fleet-marker-label">${label}</div>` : ''}
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -34],
  });

export const destinationIcon = ({ selected, label, color = '#dc2626' }: MarkerOptions = {}) =>
  L.divIcon({
    className: `fleet-marker fleet-pin-marker${selected ? ' fleet-marker-selected' : ''}`,
    html: `
      <div class="fleet-pin-body" style="color:${color}">${PIN_SVG}</div>
      ${label ? `<div class="fleet-marker-label">${label}</div>` : ''}
    `,
    iconSize: [28, 36],
    iconAnchor: [14, 36],
    popupAnchor: [0, -34],
  });

// White rounded-rectangle badge used to label routes ("T-1 · 8.2 km").
export const routeBadgeIcon = (label: string, color: string) =>
  L.divIcon({
    className: 'fleet-route-badge-wrapper',
    html: `<div class="fleet-route-badge" style="--badge-color:${color}">${label}</div>`,
    iconSize: [60, 22],
    iconAnchor: [30, 11],
  });
