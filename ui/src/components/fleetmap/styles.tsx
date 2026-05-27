import { GlobalStyles } from '@mui/material';

// All map-related global CSS in one place. Mounted once per FleetMap render.
// The component-scoped styles are kept here (rather than colocated with the
// React tree) because the Leaflet markers/popups are rendered into the
// Leaflet pane outside React's DOM, so MUI's `sx` cannot reach them.
export const FleetMapGlobalStyles = (
  <GlobalStyles
    styles={{
      '@keyframes fleetMarkerBounce': {
        '0%, 100%': { transform: 'translateY(0)' },
        '30%': { transform: 'translateY(-6px)' },
        '60%': { transform: 'translateY(-2px)' },
      },
      '@keyframes fleetRouteDash': {
        from: { strokeDashoffset: 32 },
        to: { strokeDashoffset: 0 },
      },
      '.leaflet-container': {
        fontFamily: 'Roboto, sans-serif',
        background: '#f5f7fa',
      },
      '.fleet-marker': {
        background: 'transparent !important',
        border: 'none !important',
        position: 'relative',
      },
      '.fleet-marker-shadow': {
        position: 'absolute',
        inset: 0,
        borderRadius: '50%',
        background:
          'radial-gradient(closest-side, rgba(0,0,0,0.25), rgba(0,0,0,0))',
        filter: 'blur(2px)',
        transform: 'translateY(6px) scale(0.85)',
        zIndex: 0,
      },
      '.fleet-truck-body': {
        position: 'relative',
        width: '44px',
        height: '44px',
        borderRadius: '50%',
        background: '#fff',
        border: '2px solid currentColor',
        boxShadow: '0 4px 12px rgba(15,23,42,0.18)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'transform 0.18s ease, box-shadow 0.18s ease',
        zIndex: 1,
      },
      '.fleet-truck-body svg': {
        width: '24px',
        height: '24px',
        display: 'block',
      },
      '.fleet-pin-body': {
        width: '28px',
        height: '36px',
        filter: 'drop-shadow(0 3px 6px rgba(15,23,42,0.25))',
        transition: 'transform 0.18s ease',
      },
      '.fleet-pin-body svg': {
        width: '100%',
        height: '100%',
        display: 'block',
      },
      '.fleet-marker-label': {
        position: 'absolute',
        left: '50%',
        bottom: '-18px',
        transform: 'translateX(-50%)',
        background: '#fff',
        border: '1px solid #e2e8f0',
        borderRadius: '4px',
        padding: '1px 6px',
        fontSize: '10px',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        boxShadow: '0 1px 2px rgba(15,23,42,0.12)',
        color: '#0f172a',
        pointerEvents: 'none',
      },
      '.fleet-marker-selected .fleet-truck-body': {
        animation: 'fleetMarkerBounce 0.9s ease-in-out',
        boxShadow: '0 6px 18px rgba(15,23,42,0.25), 0 0 0 4px rgba(37,99,235,0.18)',
        transform: 'scale(1.08)',
      },
      '.fleet-marker-selected .fleet-pin-body': {
        animation: 'fleetMarkerBounce 0.9s ease-in-out',
        transform: 'scale(1.15)',
      },
      '.fleet-route-badge-wrapper': {
        background: 'transparent !important',
        border: 'none !important',
      },
      '.fleet-route-badge': {
        background: 'rgba(255,255,255,0.95)',
        color: 'var(--badge-color, #0f172a)',
        border: '1px solid var(--badge-color, #cbd5e1)',
        borderRadius: '999px',
        padding: '2px 8px',
        fontSize: '10px',
        fontWeight: 700,
        whiteSpace: 'nowrap',
        boxShadow: '0 1px 3px rgba(15,23,42,0.15)',
        fontFamily: 'Roboto, sans-serif',
        textAlign: 'center',
        backdropFilter: 'blur(2px)',
      },
      '.fleet-route-path': {
        transition: 'stroke 0.25s ease, stroke-width 0.25s ease, stroke-opacity 0.25s ease',
      },
      '.fleet-route-path-empty.fleet-route-path-selected': {
        animation: 'fleetRouteDash 1.4s linear infinite',
      },
      // Cluster bubbles styled to match the dashboard theme rather than the
      // default green/yellow Leaflet.markercluster colours.
      '.marker-cluster': {
        background: 'rgba(37,99,235,0.18) !important',
        backdropFilter: 'blur(2px)',
      },
      '.marker-cluster div': {
        background: '#2563eb !important',
        color: '#fff !important',
        fontFamily: 'Roboto, sans-serif',
        fontWeight: 700,
        border: '2px solid rgba(255,255,255,0.85)',
      },
      '.marker-cluster span': {
        lineHeight: '30px !important',
      },
    }}
  />
);
