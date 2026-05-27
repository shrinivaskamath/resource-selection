import { useState } from 'react';
import {
  Box,
  Collapse,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  Typography,
} from '@mui/material';
import LayersIcon from '@mui/icons-material/Layers';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ExpandLessIcon from '@mui/icons-material/ExpandLess';

export interface LayerVisibility {
  trucks: boolean;
  pickups: boolean;
  destinations: boolean;
  emptyMiles: boolean;
  loadedMiles: boolean;
  // When false, orders without an active assignment are hidden from the
  // map (both their pickup and destination markers).
  unassigned: boolean;
}

interface Props {
  value: LayerVisibility;
  onChange: (next: LayerVisibility) => void;
}

// Top-left collapsible layer toggles. Defaults to expanded on desktop and
// collapsed on mobile-sized maps, but the user can flip it either way.
export default function MapLayerControls({ value, onChange }: Props) {
  const [open, setOpen] = useState(true);

  const set = (key: keyof LayerVisibility, checked: boolean) =>
    onChange({ ...value, [key]: checked });

  return (
    <Box
      sx={{
        position: 'absolute',
        top: 12,
        right: 12,
        zIndex: 1000,
        background: 'rgba(255,255,255,0.94)',
        backdropFilter: 'blur(8px)',
        borderRadius: 2,
        boxShadow: '0 6px 18px rgba(15,23,42,0.12)',
        border: '1px solid rgba(226,232,240,0.9)',
        overflow: 'hidden',
        minWidth: open ? 200 : 'auto',
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{ px: 1, py: 0.5, cursor: 'pointer' }}
        onClick={() => setOpen((p) => !p)}
      >
        <LayersIcon sx={{ fontSize: 18, color: '#475569' }} />
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#0f172a' }}>
          Layers
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        <IconButton size="small" sx={{ p: 0.25 }}>
          {open ? <ExpandLessIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
        </IconButton>
      </Stack>
      <Collapse in={open}>
        <Stack sx={{ px: 1.25, pb: 1 }}>
          <LayerToggle
            label="Trucks"
            checked={value.trucks}
            onChange={(v) => set('trucks', v)}
          />
          <LayerToggle
            label="Pickups"
            checked={value.pickups}
            onChange={(v) => set('pickups', v)}
          />
          <LayerToggle
            label="Destinations"
            checked={value.destinations}
            onChange={(v) => set('destinations', v)}
          />
          <LayerToggle
            label="Empty miles"
            checked={value.emptyMiles}
            onChange={(v) => set('emptyMiles', v)}
          />
          <LayerToggle
            label="Loaded miles"
            checked={value.loadedMiles}
            onChange={(v) => set('loadedMiles', v)}
          />
          <LayerToggle
            label="Unassigned orders"
            checked={value.unassigned}
            onChange={(v) => set('unassigned', v)}
          />
        </Stack>
      </Collapse>
    </Box>
  );
}

function LayerToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <FormControlLabel
      sx={{ m: 0, py: 0.25 }}
      slotProps={{ typography: { variant: 'body2' } }}
      control={
        <Switch
          size="small"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
        />
      }
      label={label}
    />
  );
}
