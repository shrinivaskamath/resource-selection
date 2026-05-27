import { Box, Stack, Typography } from '@mui/material';
import { DEFAULT_COLORS } from './colors';

// A neutral grey is used in the legend swatches for the per-order route
// styles, because each order picks its own colour from the palette — we
// can't show all of them here. The caption notes that the actual colour
// varies per order.
const NEUTRAL_SAMPLE = '#475569';

export default function MapLegend() {
  return (
    <Box
      sx={{
        position: 'absolute',
        bottom: 12,
        right: 12,
        zIndex: 1000,
        minWidth: 220,
        px: 1.5,
        py: 1.25,
        borderRadius: 2,
        background: 'rgba(255,255,255,0.92)',
        backdropFilter: 'blur(8px)',
        boxShadow: '0 6px 18px rgba(15,23,42,0.12)',
        border: '1px solid rgba(226,232,240,0.9)',
      }}
    >
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75, color: '#0f172a' }}>
        Legend
      </Typography>
      <Stack spacing={0.5}>
        <LegendDot color={DEFAULT_COLORS.truck} label="Truck" />
        <LegendDot color={DEFAULT_COLORS.pickup} label="Pickup" />
        <LegendDot color={DEFAULT_COLORS.destination} label="Destination" />
        <LegendDot color={DEFAULT_COLORS.unassigned} label="Unassigned order" />
        <LegendLine color={NEUTRAL_SAMPLE} label="Empty miles (per order)" dotted />
        <LegendLine color={NEUTRAL_SAMPLE} label="Loaded miles (per order)" />
      </Stack>
      <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: '#94a3b8' }}>
        Each order has its own route colour.
      </Typography>
    </Box>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <Box
        sx={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: color,
          border: '2px solid #fff',
          boxShadow: '0 0 0 1px rgba(15,23,42,0.15)',
        }}
      />
      <Typography variant="caption" sx={{ color: '#334155' }}>
        {label}
      </Typography>
    </Stack>
  );
}

function LegendLine({
  color,
  label,
  dotted = false,
}: {
  color: string;
  label: string;
  dotted?: boolean;
}) {
  return (
    <Stack direction="row" alignItems="center" spacing={1}>
      <Box
        sx={{
          width: 28,
          height: 0,
          borderTop: `3px ${dotted ? 'dotted' : 'solid'} ${color}`,
        }}
      />
      <Typography variant="caption" sx={{ color: '#334155' }}>
        {label}
      </Typography>
    </Stack>
  );
}
