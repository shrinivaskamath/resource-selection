import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Stack,
  Toolbar,
  Typography,
} from '@mui/material';
import Grid from '@mui/material/Grid2';
import AssignmentIcon from '@mui/icons-material/Assignment';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import AssignmentLateIcon from '@mui/icons-material/AssignmentLate';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import RouteIcon from '@mui/icons-material/Route';
import SpeedIcon from '@mui/icons-material/Speed';
import StraightenIcon from '@mui/icons-material/Straighten';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import PlayArrowIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import FleetMap from '../components/FleetMap';
import MetricCard from '../components/MetricCard';
import { allocationService } from '../services/allocationService';
import { metricsService } from '../services/metricsService';
import { orderService } from '../services/orderService';
import { truckService } from '../services/truckService';
import type { AllocationResponse } from '../types/allocation';
import type { FleetMetrics } from '../types/metrics';
import type { Order } from '../types/order';
import type { Truck } from '../types/truck';

const formatNumber = (n: number): string =>
  n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

const formatPercent = (n: number): string => `${n.toFixed(1)}%`;

const formatTimestamp = (iso: string | null): string => {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
};

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<FleetMetrics | null>(null);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lastAllocation, setLastAllocation] = useState<AllocationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [runningAlgo, setRunningAlgo] = useState<'greedy' | 'hungarian' | null>(null);
  const [lastRun, setLastRun] = useState<AllocationResponse | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [metricsData, trucksData, ordersData, lastData] = await Promise.all([
        metricsService.get(),
        truckService.getAll(),
        orderService.getAll(),
        allocationService.getLast(),
      ]);
      setMetrics(metricsData);
      setTrucks(trucksData);
      setOrders(ordersData);
      setLastAllocation(lastData);
      if (lastData) setLastRun(lastData);
    } catch {
      setError('Failed to load dashboard data. Is the API service running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runAllocation = async (algo: 'greedy' | 'hungarian') => {
    setRunningAlgo(algo);
    setError(null);
    try {
      const result =
        algo === 'greedy'
          ? await allocationService.greedy()
          : await allocationService.hungarian();
      setLastRun(result);
      setLastAllocation(result);
      await loadAll();
    } catch {
      setError(`Failed to run ${algo} allocation.`);
    } finally {
      setRunningAlgo(null);
    }
  };

  const cards = [
    {
      label: 'Total Trucks',
      value: metrics ? formatNumber(metrics.totalTrucks) : '0',
      helper: metrics ? `${metrics.availableTrucks} available` : undefined,
      icon: <LocalShippingIcon fontSize="small" />,
      accent: 'primary' as const,
    },
    {
      label: 'Total Orders',
      value: metrics ? formatNumber(metrics.totalOrders) : '0',
      icon: <AssignmentIcon fontSize="small" />,
      accent: 'primary' as const,
    },
    {
      label: 'Assigned Orders',
      value: metrics ? formatNumber(metrics.assignedOrders) : '0',
      icon: <AssignmentTurnedInIcon fontSize="small" />,
      accent: 'success' as const,
    },
    {
      label: 'Unassigned Orders',
      value: metrics ? formatNumber(metrics.unassignedOrders) : '0',
      icon: <AssignmentLateIcon fontSize="small" />,
      accent: 'warning' as const,
    },
    {
      label: 'Total Empty Miles',
      value: metrics ? formatNumber(metrics.totalEmptyMiles) : '0',
      unit: 'mi',
      icon: <RouteIcon fontSize="small" />,
      accent: 'info' as const,
    },
    {
      label: 'Average Empty Miles',
      value: metrics ? formatNumber(metrics.averageEmptyMiles) : '0',
      unit: 'mi / order',
      icon: <StraightenIcon fontSize="small" />,
      accent: 'info' as const,
    },
    {
      label: 'Total Loaded Miles',
      value: metrics ? formatNumber(metrics.totalLoadedMiles) : '0',
      unit: 'mi',
      icon: <TrendingUpIcon fontSize="small" />,
      accent: 'secondary' as const,
    },
    {
      label: 'Fleet Utilization',
      value: metrics ? formatPercent(metrics.utilizationPercentage) : '0%',
      icon: <SpeedIcon fontSize="small" />,
      accent: 'success' as const,
    },
  ];

  return (
    <Box>
      <Toolbar disableGutters sx={{ mb: 2, gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ flexGrow: 1, minWidth: 240 }}>
          <Typography variant="h5" sx={{ fontWeight: 600 }}>
            Fleet Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Live snapshot of fleet capacity and most recent allocation outcome.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            startIcon={<RefreshIcon />}
            onClick={loadAll}
            disabled={loading || runningAlgo !== null}
          >
            Refresh
          </Button>
          <Button
            variant="contained"
            color="primary"
            startIcon={
              runningAlgo === 'greedy' ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <PlayArrowIcon />
              )
            }
            onClick={() => runAllocation('greedy')}
            disabled={runningAlgo !== null}
          >
            Run Greedy Allocation
          </Button>
          <Button
            variant="contained"
            color="secondary"
            startIcon={
              runningAlgo === 'hungarian' ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <PlayArrowIcon />
              )
            }
            onClick={() => runAllocation('hungarian')}
            disabled={runningAlgo !== null}
          >
            Run Hungarian Allocation
          </Button>
        </Stack>
      </Toolbar>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {metrics && !metrics.hasAllocation && (
        <Alert severity="info" sx={{ mb: 2 }}>
          No allocation has been run yet. Click <strong>Run Greedy</strong> or{' '}
          <strong>Run Hungarian</strong> to compute assignments.
        </Alert>
      )}

      <Grid container spacing={2}>
        {cards.map((card) => (
          <Grid key={card.label} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <MetricCard {...card} loading={loading} />
          </Grid>
        ))}
      </Grid>

      <Paper elevation={1} sx={{ mt: 3, p: 2.5 }}>
        <Box>
          <Typography variant="overline" color="text.secondary">
            Last allocation
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
            {metrics?.lastAlgorithm ? (
              <Chip
                label={metrics.lastAlgorithm.toUpperCase()}
                color={metrics.lastAlgorithm === 'hungarian' ? 'secondary' : 'primary'}
                size="small"
              />
            ) : (
              <Chip label="NONE" size="small" />
            )}
            <Typography variant="body2" color="text.secondary">
              {formatTimestamp(metrics?.lastAllocationAt ?? null)}
            </Typography>
          </Box>
        </Box>

        {lastRun && (
          <Box sx={{ mt: 2 }}>
            <Divider sx={{ mb: 1.5 }} />
            <Typography variant="subtitle2" gutterBottom>
              Latest run result ({lastRun.algorithm})
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Assigned {lastRun.metrics.assignedOrders} of {lastRun.metrics.totalOrders} orders ·
              total empty {formatNumber(lastRun.metrics.totalEmptyMiles)} mi · total loaded{' '}
              {formatNumber(lastRun.metrics.totalLoadedMiles)} mi.
            </Typography>
            {lastRun.assignments.length > 0 && (
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                Example: {lastRun.assignments[0].explanation}
              </Typography>
            )}
          </Box>
        )}
      </Paper>

      <Box sx={{ mt: 3 }}>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1.5 }}
        >
          <Typography variant="h6" sx={{ fontWeight: 600 }}>
            Fleet Map
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {trucks.length} trucks · {orders.length} orders
            {lastAllocation
              ? ` · ${lastAllocation.assignments.length} active routes (${lastAllocation.algorithm})`
              : ' · no active routes'}
          </Typography>
        </Stack>
        <FleetMap trucks={trucks} orders={orders} allocation={lastAllocation} />
      </Box>
    </Box>
  );
}
