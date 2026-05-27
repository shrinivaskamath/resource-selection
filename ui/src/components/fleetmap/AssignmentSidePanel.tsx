import {
  Box,
  Chip,
  Divider,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import AssignmentIcon from '@mui/icons-material/Assignment';
import RouteIcon from '@mui/icons-material/Route';
import StraightenIcon from '@mui/icons-material/Straighten';
import SpeedIcon from '@mui/icons-material/Speed';
import type { Assignment } from '../../types/allocation';
import type { Order } from '../../types/order';
import type { Truck } from '../../types/truck';
import { colorForOrder } from './colors';
import { formatMilesAsKm, shortOrderId, shortTruckId } from './utils';
import { formatShiftRange } from '../../types/truck';

interface Props {
  assignment: Assignment | null;
  truck: Truck | null;
  order: Order | null;
  onClose: () => void;
  isMobile: boolean;
}

export default function AssignmentSidePanel({
  assignment,
  truck,
  order,
  onClose,
  isMobile,
}: Props) {
  const accent = assignment ? colorForOrder(assignment.orderId) : '#94a3b8';

  return (
    <Box
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        background: '#fff',
        borderLeft: isMobile ? 'none' : '1px solid #e2e8f0',
        borderTop: isMobile ? '1px solid #e2e8f0' : 'none',
        borderTopLeftRadius: isMobile ? 16 : 0,
        borderTopRightRadius: isMobile ? 16 : 0,
      }}
    >
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        sx={{
          px: 2,
          py: 1.25,
          borderBottom: '1px solid #e2e8f0',
          background: assignment
            ? `linear-gradient(135deg, ${accent}22, transparent)`
            : '#f8fafc',
        }}
      >
        <Box
          sx={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: accent,
            boxShadow: `0 0 0 3px ${accent}33`,
          }}
        />
        <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#0f172a' }}>
          {assignment ? 'Assignment detail' : 'No assignment selected'}
        </Typography>
        <Box sx={{ flexGrow: 1 }} />
        {assignment && (
          <IconButton size="small" onClick={onClose} aria-label="Clear selection">
            <CloseIcon fontSize="small" />
          </IconButton>
        )}
      </Stack>

      {!assignment && (
        <Box sx={{ p: 3, textAlign: 'center', color: '#64748b' }}>
          <Typography variant="body2">
            Click a truck, pickup, or route on the map to inspect an assignment.
          </Typography>
        </Box>
      )}

      {assignment && (
        <Box sx={{ p: 2, overflowY: 'auto', flex: 1 }}>
          <Stack spacing={2}>
            <PanelSection
              icon={<LocalShippingIcon fontSize="small" />}
              title="Truck"
              accent={accent}
              primary={shortTruckId(assignment.truckId)}
              secondary={truck?.name ?? assignment.truckId}
              details={
                truck
                  ? ([
                      truck.locationName ? ['Location', truck.locationName] : null,
                      truck.shiftStart && truck.shiftEnd
                        ? ['Shift', formatShiftRange(truck.shiftStart, truck.shiftEnd)]
                        : null,
                      ['Capacity', `${truck.capacity} t`],
                      ['Available', truck.available ? 'Yes' : 'No'],
                      truck.capabilities.length > 0
                        ? ['Capabilities', truck.capabilities.join(', ')]
                        : null,
                    ].filter(Boolean) as [string, string][])
                  : []
              }
            />
            <PanelSection
              icon={<AssignmentIcon fontSize="small" />}
              title="Order"
              accent={accent}
              primary={shortOrderId(assignment.orderId)}
              secondary={assignment.orderId}
              details={
                order
                  ? ([
                      ['Priority', `${order.priority}/5`],
                      ['Capacity required', `${order.requiredCapacity} t`],
                      order.sourceLocationName
                        ? ['Source', order.sourceLocationName]
                        : null,
                      order.destinationLocationName
                        ? ['Destination', order.destinationLocationName]
                        : null,
                    ].filter(Boolean) as [string, string][])
                  : []
              }
            />
            <Divider />
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <Stat
                icon={<RouteIcon fontSize="small" />}
                label="Empty"
                value={formatMilesAsKm(assignment.emptyMiles)}
                accent={accent}
              />
              <Stat
                icon={<StraightenIcon fontSize="small" />}
                label="Loaded"
                value={formatMilesAsKm(assignment.loadedMiles)}
                accent="#1565c0"
              />
              <Stat
                icon={<SpeedIcon fontSize="small" />}
                label="Score"
                value={assignment.score.toFixed(2)}
                accent="#475569"
              />
            </Stack>
            <Box>
              <Typography variant="overline" sx={{ color: '#64748b' }}>
                Algorithm
              </Typography>
              <Chip
                size="small"
                label={assignment.algorithm.toUpperCase()}
                sx={{
                  ml: 1,
                  fontWeight: 700,
                  background: `${accent}1f`,
                  color: accent,
                }}
              />
            </Box>
            {assignment.explanation && (
              <Box>
                <Typography variant="overline" sx={{ color: '#64748b' }}>
                  Decision
                </Typography>
                <Typography variant="body2" sx={{ color: '#0f172a', mt: 0.5 }}>
                  {assignment.explanation}
                </Typography>
              </Box>
            )}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

function PanelSection({
  icon,
  title,
  accent,
  primary,
  secondary,
  details,
}: {
  icon: React.ReactNode;
  title: string;
  accent: string;
  primary: string;
  secondary?: string;
  details: [string, string][];
}) {
  return (
    <Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
        <Box sx={{ color: accent, display: 'flex' }}>{icon}</Box>
        <Typography variant="overline" sx={{ color: '#64748b' }}>
          {title}
        </Typography>
      </Stack>
      <Typography variant="h6" sx={{ fontWeight: 700, color: '#0f172a', lineHeight: 1.2 }}>
        {primary}
      </Typography>
      {secondary && (
        <Typography variant="caption" sx={{ color: '#64748b' }}>
          {secondary}
        </Typography>
      )}
      {details.length > 0 && (
        <Stack sx={{ mt: 1 }} spacing={0.25}>
          {details.map(([k, v]) => (
            <Stack key={k} direction="row" justifyContent="space-between">
              <Typography variant="caption" sx={{ color: '#64748b' }}>
                {k}
              </Typography>
              <Typography variant="caption" sx={{ color: '#0f172a', fontWeight: 600 }}>
                {v}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  );
}

function Stat({
  icon,
  label,
  value,
  accent,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <Box
      sx={{
        flex: '1 1 110px',
        px: 1.25,
        py: 1,
        background: '#f8fafc',
        borderRadius: 1.5,
        border: `1px solid ${accent}33`,
      }}
    >
      <Stack direction="row" alignItems="center" spacing={0.75} sx={{ color: accent }}>
        {icon}
        <Typography variant="caption">{label}</Typography>
      </Stack>
      <Typography variant="body1" sx={{ fontWeight: 700, color: '#0f172a', mt: 0.25 }}>
        {value}
      </Typography>
    </Box>
  );
}
