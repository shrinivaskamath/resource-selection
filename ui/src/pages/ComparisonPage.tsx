import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Toolbar,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import CompareArrowsIcon from '@mui/icons-material/CompareArrows';
import InsightsIcon from '@mui/icons-material/Insights';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RouteIcon from '@mui/icons-material/Route';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AssignmentExplanationPanel from '../components/AssignmentExplanationPanel';
import MetricComparisonCard from '../components/MetricComparisonCard';
import { comparisonService } from '../services/comparisonService';
import { orderService } from '../services/orderService';
import { truckService } from '../services/truckService';
import type { Assignment } from '../types/allocation';
import type { AllocationComparison } from '../types/comparison';
import type { Order } from '../types/order';
import type { Truck } from '../types/truck';

const COLOR_GREEDY = '#1565c0';
const COLOR_HUNGARIAN = '#ff8f00';
const COLOR_UNASSIGNED = '#9e9e9e';

const fmt = (n: number, digits = 2) =>
  n.toLocaleString('en-IN', { maximumFractionDigits: digits });

const fmtMiles = (n: number) => `${fmt(n)} mi`;

export default function ComparisonPage() {
  const [comparison, setComparison] = useState<AllocationComparison | null>(null);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const run = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [cmp, t, o] = await Promise.all([
        comparisonService.run(),
        truckService.getAll(),
        orderService.getAll(),
      ]);
      setComparison(cmp);
      setTrucks(t);
      setOrders(o);
      // Auto-select an order that has at least one assignment, for the panel.
      const firstAssigned = cmp.perOrder.find(
        (row) => row.greedyTruckId || row.hungarianTruckId,
      );
      setSelectedOrderId(firstAssigned?.orderId ?? null);
    } catch {
      setError('Failed to run comparison. Is the API service running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    run();
  }, [run]);

  const truckById = useMemo(() => new Map(trucks.map((t) => [t.id, t])), [trucks]);
  const orderById = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  const greedyByOrder = useMemo(() => {
    if (!comparison) return new Map<string, Assignment>();
    return new Map(comparison.greedy.assignments.map((a) => [a.orderId, a]));
  }, [comparison]);
  const hungarianByOrder = useMemo(() => {
    if (!comparison) return new Map<string, Assignment>();
    return new Map(comparison.hungarian.assignments.map((a) => [a.orderId, a]));
  }, [comparison]);

  const selectedOrder = selectedOrderId ? orderById.get(selectedOrderId) ?? null : null;
  const selectedGreedy = selectedOrderId ? greedyByOrder.get(selectedOrderId) ?? null : null;
  const selectedHungarian = selectedOrderId
    ? hungarianByOrder.get(selectedOrderId) ?? null
    : null;
  const selectedGreedyTruck = selectedGreedy ? truckById.get(selectedGreedy.truckId) ?? null : null;
  const selectedHungarianTruck = selectedHungarian
    ? truckById.get(selectedHungarian.truckId) ?? null
    : null;

  const summary = comparison?.summary;

  return (
    <Box>
      <Toolbar disableGutters sx={{ mb: 2, gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ flexGrow: 1, minWidth: 240 }}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <CompareArrowsIcon color="primary" />
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              Algorithm Comparison
            </Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Side-by-side benchmark of Greedy vs Hungarian on the current fleet snapshot.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <PlayArrowIcon />}
          onClick={run}
          disabled={loading}
        >
          {comparison ? 'Re-run Comparison' : 'Run Comparison'}
        </Button>
      </Toolbar>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {!comparison && loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {comparison && summary && (
        <>
          <HeadlineSummary summary={summary} />
          <MetricGrid comparison={comparison} />
          <ChartGrid comparison={comparison} />
          <PerOrderTable
            comparison={comparison}
            selectedOrderId={selectedOrderId}
            onSelect={setSelectedOrderId}
          />
          <Box sx={{ mt: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, mb: 1.5 }}>
              Assignment Explanation
              {selectedOrderId && (
                <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                  · order {selectedOrderId}
                </Typography>
              )}
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <AssignmentExplanationPanel
                  title="Greedy"
                  accent="primary"
                  assignment={selectedGreedy}
                  order={selectedOrder}
                  truck={selectedGreedyTruck}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <AssignmentExplanationPanel
                  title="Hungarian"
                  accent="secondary"
                  assignment={selectedHungarian}
                  order={selectedOrder}
                  truck={selectedHungarianTruck}
                />
              </Grid>
            </Grid>
          </Box>
          <BusinessInsights comparison={comparison} />
        </>
      )}
    </Box>
  );
}

// --- Headline summary banner --------------------------------------------------

function HeadlineSummary({ summary }: { summary: AllocationComparison['summary'] }) {
  const winner =
    summary.emptyMileReductionPct > 0
      ? 'hungarian'
      : summary.emptyMileReductionPct < 0
        ? 'greedy'
        : 'tie';
  return (
    <Paper
      elevation={1}
      sx={{
        p: 2.5,
        mb: 2,
        background: 'linear-gradient(90deg, #1565c0 0%, #1976d2 60%, #ff8f00 100%)',
        color: 'common.white',
      }}
    >
      <Grid container spacing={2} alignItems="center">
        <Grid size={{ xs: 12, sm: 4 }}>
          <Typography variant="overline" sx={{ opacity: 0.85 }}>
            Empty Mile Reduction
          </Typography>
          <Stack direction="row" alignItems="baseline" spacing={1}>
            <Typography variant="h3" sx={{ fontWeight: 700 }}>
              {summary.emptyMileReductionPct.toFixed(1)}%
            </Typography>
            <TrendingDownIcon />
          </Stack>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {fmt(summary.greedyTotalEmptyMiles)} mi → {fmt(summary.hungarianTotalEmptyMiles)} mi
          </Typography>
        </Grid>
        <Grid size={{ xs: 6, sm: 4 }}>
          <Typography variant="overline" sx={{ opacity: 0.85 }}>
            Empty Miles Avoided
          </Typography>
          <Stack direction="row" alignItems="baseline" spacing={1}>
            <Typography variant="h3" sx={{ fontWeight: 700 }}>
              {fmt(summary.avoidedEmptyMiles)}
            </Typography>
            <RouteIcon />
          </Stack>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            mi saved by switching from Greedy to Hungarian
          </Typography>
        </Grid>
        <Grid size={{ xs: 6, sm: 4 }}>
          <Typography variant="overline" sx={{ opacity: 0.85 }}>
            Recommendation
          </Typography>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {winner === 'hungarian'
              ? 'Use Hungarian'
              : winner === 'greedy'
                ? 'Greedy is sufficient'
                : 'Either algorithm'}
          </Typography>
          <Typography variant="caption" sx={{ opacity: 0.85 }}>
            {summary.greedyAssigned} / {summary.totalOrders} assigned by greedy ·{' '}
            {summary.hungarianAssigned} / {summary.totalOrders} by hungarian
          </Typography>
        </Grid>
      </Grid>
    </Paper>
  );
}

// --- Metric comparison cards --------------------------------------------------

function MetricGrid({ comparison }: { comparison: AllocationComparison }) {
  const s = comparison.summary;
  const cards: Array<{
    label: string;
    greedy: number;
    hungarian: number;
    unit?: string;
    optimize: 'lower-better' | 'higher-better' | 'neutral';
    format?: (n: number) => string;
  }> = [
    {
      label: 'Assigned Orders',
      greedy: s.greedyAssigned,
      hungarian: s.hungarianAssigned,
      optimize: 'higher-better',
      format: (n) => fmt(n, 0),
    },
    {
      label: 'Unassigned Orders',
      greedy: s.totalOrders - s.greedyAssigned,
      hungarian: s.totalOrders - s.hungarianAssigned,
      optimize: 'lower-better',
      format: (n) => fmt(n, 0),
    },
    {
      label: 'Total Empty Miles',
      greedy: s.greedyTotalEmptyMiles,
      hungarian: s.hungarianTotalEmptyMiles,
      unit: 'mi',
      optimize: 'lower-better',
    },
    {
      label: 'Average Empty Miles',
      greedy: s.greedyAssigned ? s.greedyTotalEmptyMiles / s.greedyAssigned : 0,
      hungarian: s.hungarianAssigned ? s.hungarianTotalEmptyMiles / s.hungarianAssigned : 0,
      unit: 'mi / order',
      optimize: 'lower-better',
    },
    {
      label: 'Total Loaded Miles',
      greedy: s.greedyTotalLoadedMiles,
      hungarian: s.hungarianTotalLoadedMiles,
      unit: 'mi',
      optimize: 'neutral',
    },
    {
      label: 'Fleet Utilization',
      greedy: s.greedyUtilizationPercentage,
      hungarian: s.hungarianUtilizationPercentage,
      unit: '%',
      optimize: 'higher-better',
      format: (n) => fmt(n, 1),
    },
  ];

  return (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      {cards.map((card) => (
        <Grid key={card.label} size={{ xs: 12, sm: 6, md: 4 }}>
          <MetricComparisonCard {...card} />
        </Grid>
      ))}
    </Grid>
  );
}

// --- Charts -------------------------------------------------------------------

function ChartGrid({ comparison }: { comparison: AllocationComparison }) {
  const s = comparison.summary;
  return (
    <Grid container spacing={2} sx={{ mb: 3 }}>
      <Grid size={{ xs: 12, md: 6 }}>
        <ChartCard title="Empty Miles Comparison" subtitle="Lower is better">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={[
                {
                  name: 'Total',
                  Greedy: s.greedyTotalEmptyMiles,
                  Hungarian: s.hungarianTotalEmptyMiles,
                },
                {
                  name: 'Average per order',
                  Greedy: s.greedyAssigned ? s.greedyTotalEmptyMiles / s.greedyAssigned : 0,
                  Hungarian: s.hungarianAssigned
                    ? s.hungarianTotalEmptyMiles / s.hungarianAssigned
                    : 0,
                },
              ]}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} label={{ value: 'miles', angle: -90, position: 'insideLeft' }} />
              <Tooltip formatter={(v: number) => fmtMiles(v)} />
              <Legend />
              <Bar dataKey="Greedy" fill={COLOR_GREEDY} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Hungarian" fill={COLOR_HUNGARIAN} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ChartCard title="Fleet Utilization Comparison" subtitle="Higher is better">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={[
                {
                  name: 'Utilization',
                  Greedy: s.greedyUtilizationPercentage,
                  Hungarian: s.hungarianUtilizationPercentage,
                },
              ]}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} domain={[0, 100]} unit="%" />
              <Tooltip formatter={(v: number) => `${v.toFixed(1)}%`} />
              <Legend />
              <Bar dataKey="Greedy" fill={COLOR_GREEDY} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Hungarian" fill={COLOR_HUNGARIAN} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ChartCard title="Assigned vs Unassigned Orders">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={[
                {
                  name: 'Greedy',
                  Assigned: s.greedyAssigned,
                  Unassigned: s.totalOrders - s.greedyAssigned,
                },
                {
                  name: 'Hungarian',
                  Assigned: s.hungarianAssigned,
                  Unassigned: s.totalOrders - s.hungarianAssigned,
                },
              ]}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} />
              <Tooltip />
              <Legend />
              <Bar dataKey="Assigned" stackId="a" fill={COLOR_GREEDY} radius={[0, 0, 0, 0]} />
              <Bar dataKey="Unassigned" stackId="a" fill={COLOR_UNASSIGNED} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <ChartCard
          title="Total Empty Miles"
          subtitle="Lower is better"
        >
          <ResponsiveContainer width="100%" height={260}>
            <BarChart
              data={[
                {
                  name: 'Empty miles',
                  Greedy: s.greedyTotalEmptyMiles,
                  Hungarian: s.hungarianTotalEmptyMiles,
                },
              ]}
              margin={{ top: 8, right: 16, bottom: 0, left: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
              <XAxis dataKey="name" fontSize={12} />
              <YAxis fontSize={12} unit=" mi" />
              <Tooltip formatter={(v: number) => `${v.toFixed(2)} mi`} />
              <Legend />
              <Bar dataKey="Greedy" fill={COLOR_GREEDY} radius={[4, 4, 0, 0]} />
              <Bar dataKey="Hungarian" fill={COLOR_HUNGARIAN} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </Grid>
    </Grid>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <Paper elevation={1} sx={{ p: 2, height: '100%' }}>
      <Stack direction="row" alignItems="baseline" justifyContent="space-between" sx={{ mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="caption" color="text.secondary">
            {subtitle}
          </Typography>
        )}
      </Stack>
      {children}
    </Paper>
  );
}

// --- Per-order comparison table ----------------------------------------------

function PerOrderTable({
  comparison,
  selectedOrderId,
  onSelect,
}: {
  comparison: AllocationComparison;
  selectedOrderId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <Box sx={{ mt: 1 }}>
      <Typography variant="h6" sx={{ fontWeight: 600, mb: 1.5 }}>
        Per-Order Comparison
      </Typography>
      <Paper elevation={1}>
        <TableContainer sx={{ maxHeight: 480 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                <TableCell>Order ID</TableCell>
                <TableCell>Greedy Truck</TableCell>
                <TableCell>Hungarian Truck</TableCell>
                <TableCell align="right">Greedy Empty</TableCell>
                <TableCell align="right">Hungarian Empty</TableCell>
                <TableCell align="right">Difference</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {comparison.perOrder.map((row) => {
                const diff = row.difference;
                const diffColor =
                  diff == null
                    ? 'text.secondary'
                    : diff > 0.001
                      ? 'success.main'
                      : diff < -0.001
                        ? 'error.main'
                        : 'text.secondary';
                return (
                  <TableRow
                    key={row.orderId}
                    hover
                    selected={row.orderId === selectedOrderId}
                    onClick={() => onSelect(row.orderId)}
                    sx={{ cursor: 'pointer' }}
                  >
                    <TableCell>{row.orderId}</TableCell>
                    <TableCell>
                      {row.greedyTruckId ? (
                        <Chip
                          label={row.greedyTruckId}
                          size="small"
                          color={row.sameAssignment ? 'default' : 'primary'}
                          variant={row.sameAssignment ? 'outlined' : 'filled'}
                        />
                      ) : (
                        <Chip label="—" size="small" />
                      )}
                    </TableCell>
                    <TableCell>
                      {row.hungarianTruckId ? (
                        <Chip
                          label={row.hungarianTruckId}
                          size="small"
                          color={row.sameAssignment ? 'default' : 'secondary'}
                          variant={row.sameAssignment ? 'outlined' : 'filled'}
                        />
                      ) : (
                        <Chip label="—" size="small" />
                      )}
                    </TableCell>
                    <TableCell align="right">
                      {row.greedyEmptyMiles != null ? fmtMiles(row.greedyEmptyMiles) : '—'}
                    </TableCell>
                    <TableCell align="right">
                      {row.hungarianEmptyMiles != null ? fmtMiles(row.hungarianEmptyMiles) : '—'}
                    </TableCell>
                    <TableCell align="right" sx={{ color: diffColor, fontWeight: 600 }}>
                      {diff == null
                        ? '—'
                        : `${diff > 0 ? '+' : ''}${fmtMiles(diff)}`}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        Click a row to load it into the Assignment Explanation panels below. Positive difference
        means Hungarian saves that many empty miles on this order.
      </Typography>
    </Box>
  );
}

// --- Business insights --------------------------------------------------------

function BusinessInsights({ comparison }: { comparison: AllocationComparison }) {
  const s = comparison.summary;

  const changedAssignments = comparison.perOrder.filter(
    (row) =>
      row.greedyTruckId && row.hungarianTruckId && row.greedyTruckId !== row.hungarianTruckId,
  ).length;

  const bestImprovement = comparison.perOrder
    .filter((row) => row.difference != null)
    .sort((a, b) => (b.difference ?? 0) - (a.difference ?? 0))[0];

  const insights: string[] = [];
  if (s.emptyMileReductionPct > 0) {
    insights.push(
      `Switching from Greedy to Hungarian cuts total empty miles from ${fmt(
        s.greedyTotalEmptyMiles,
      )} to ${fmt(s.hungarianTotalEmptyMiles)} — a ${s.emptyMileReductionPct.toFixed(
        1,
      )}% reduction.`,
    );
  } else if (s.emptyMileReductionPct === 0) {
    insights.push(
      'Both algorithms reach the same total empty miles on this fleet snapshot — Greedy is already near-optimal here.',
    );
  } else {
    insights.push(
      'Greedy outperformed Hungarian on this run, which is unusual and typically signals a tie at the global optimum.',
    );
  }

  if (s.avoidedEmptyMiles > 0) {
    insights.push(
      `That is ${fmt(
        s.avoidedEmptyMiles,
      )} empty miles avoided per dispatch cycle by switching to Hungarian.`,
    );
  }

  insights.push(
    `Hungarian re-routed ${changedAssignments} order${
      changedAssignments === 1 ? '' : 's'
    } to a different truck than Greedy would have chosen — that is where the value comes from.`,
  );

  if (bestImprovement && (bestImprovement.difference ?? 0) > 0) {
    insights.push(
      `Largest single-order win: ${bestImprovement.orderId} (${fmtMiles(
        bestImprovement.difference ?? 0,
      )} saved by Hungarian).`,
    );
  }

  if (s.greedyAssigned < s.totalOrders || s.hungarianAssigned < s.totalOrders) {
    insights.push(
      `${s.totalOrders - s.hungarianAssigned} order${
        s.totalOrders - s.hungarianAssigned === 1 ? '' : 's'
      } remain unassigned even under the optimal solver — capacity or availability constraints are the limiter, not the algorithm.`,
    );
  }

  return (
    <Paper
      elevation={1}
      sx={{
        mt: 3,
        p: 2.5,
        borderLeft: 4,
        borderColor: 'secondary.main',
        bgcolor: '#fffdf5',
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1.5 }}>
        <InsightsIcon color="secondary" />
        <Typography variant="h6" sx={{ fontWeight: 600 }}>
          Business Insights
        </Typography>
      </Stack>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {insights.map((line, i) => (
          <li key={i}>
            <Typography variant="body2" sx={{ mb: 0.5 }}>
              {line}
            </Typography>
          </li>
        ))}
      </Box>
    </Paper>
  );
}
