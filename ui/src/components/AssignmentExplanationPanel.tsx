import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import type { Assignment } from '../types/allocation';
import type { Order } from '../types/order';
import type { Truck } from '../types/truck';

interface AssignmentExplanationPanelProps {
  title: string;
  accent: 'primary' | 'secondary';
  assignment: Assignment | null;
  order: Order | null;
  truck: Truck | null;
}

const fmtMiles = (n: number) => `${n.toFixed(2)} mi`;
const fmtCoord = (lat: number, lon: number) =>
  `(${lat.toFixed(4)}, ${lon.toFixed(4)})`;

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 500, textAlign: 'right' }}>
        {value}
      </Typography>
    </Stack>
  );
}

export default function AssignmentExplanationPanel({
  title,
  accent,
  assignment,
  order,
  truck,
}: AssignmentExplanationPanelProps) {
  return (
    <Card
      elevation={1}
      sx={{
        height: '100%',
        borderLeft: 4,
        borderColor: `${accent}.main`,
      }}
    >
      <CardContent>
        <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          {assignment && (
            <Chip
              size="small"
              label={assignment.algorithm.toUpperCase()}
              color={accent}
            />
          )}
        </Stack>

        {!assignment || !order ? (
          <Alert severity="info" sx={{ mt: 1 }}>
            No assignment for this order under {title.toLowerCase()}.
          </Alert>
        ) : (
          <Stack spacing={1} divider={<Divider flexItem />}>
            <Row
              label="Assigned Truck"
              value={truck ? `${truck.name} (${truck.id})` : assignment.truckId}
            />
            <Row
              label="Pickup Location"
              value={fmtCoord(order.pickupLatitude, order.pickupLongitude)}
            />
            <Row
              label="Destination Location"
              value={fmtCoord(order.destinationLatitude, order.destinationLongitude)}
            />
            <Row
              label="Empty Distance"
              value={
                <Typography
                  component="span"
                  variant="body2"
                  sx={{ color: 'warning.main', fontWeight: 600 }}
                >
                  {fmtMiles(assignment.emptyMiles)}
                </Typography>
              }
            />
            <Row
              label="Loaded Distance"
              value={
                <Typography
                  component="span"
                  variant="body2"
                  sx={{ color: 'primary.main', fontWeight: 600 }}
                >
                  {fmtMiles(assignment.loadedMiles)}
                </Typography>
              }
            />
            <Row
              label="Capacity Match"
              value={
                truck
                  ? `${order.requiredCapacity} / ${truck.capacity} tons (${(
                      (order.requiredCapacity / truck.capacity) *
                      100
                    ).toFixed(0)}% used)`
                  : `${order.requiredCapacity} tons required`
              }
            />
            <Row
              label="Final Score"
              value={
                <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                  {assignment.score.toFixed(2)}
                </Typography>
              }
            />
            <Box>
              <Typography variant="caption" color="text.secondary">
                Decision explanation
              </Typography>
              <Typography variant="body2" sx={{ mt: 0.5, lineHeight: 1.5 }}>
                {assignment.explanation}
              </Typography>
            </Box>
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
