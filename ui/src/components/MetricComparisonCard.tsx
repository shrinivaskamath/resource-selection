import { Box, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import TrendingDownIcon from '@mui/icons-material/TrendingDown';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import TrendingFlatIcon from '@mui/icons-material/TrendingFlat';

interface MetricComparisonCardProps {
  label: string;
  greedy: number;
  hungarian: number;
  unit?: string;
  /**
   * 'lower-better' means a lower value is desirable (e.g. empty miles).
   * 'higher-better' means a higher value is desirable (e.g. assigned orders).
   */
  optimize?: 'lower-better' | 'higher-better' | 'neutral';
  format?: (n: number) => string;
}

const defaultFormat = (n: number) =>
  n.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export default function MetricComparisonCard({
  label,
  greedy,
  hungarian,
  unit,
  optimize = 'lower-better',
  format = defaultFormat,
}: MetricComparisonCardProps) {
  const delta = hungarian - greedy;
  const isImprovement =
    optimize === 'lower-better' ? delta < 0 : optimize === 'higher-better' ? delta > 0 : false;
  const isRegression =
    optimize === 'lower-better' ? delta > 0 : optimize === 'higher-better' ? delta < 0 : false;

  const deltaColor = isImprovement ? 'success.main' : isRegression ? 'error.main' : 'text.secondary';
  const DeltaIcon = isImprovement
    ? TrendingDownIcon
    : isRegression
      ? TrendingUpIcon
      : TrendingFlatIcon;

  const deltaPct =
    greedy !== 0 ? ((hungarian - greedy) / Math.abs(greedy)) * 100 : 0;

  return (
    <Card elevation={1} sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="overline" color="text.secondary">
          {label}
        </Typography>
        <Stack direction="row" spacing={2} sx={{ mt: 1 }} alignItems="flex-start">
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Greedy
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              {format(greedy)}
              {unit && (
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                  {unit}
                </Typography>
              )}
            </Typography>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="caption" color="secondary.main" sx={{ fontWeight: 600 }}>
              Hungarian
            </Typography>
            <Typography variant="h5" sx={{ fontWeight: 600 }}>
              {format(hungarian)}
              {unit && (
                <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                  {unit}
                </Typography>
              )}
            </Typography>
          </Box>
        </Stack>
        {optimize !== 'neutral' && (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 1 }}>
            <DeltaIcon fontSize="small" sx={{ color: deltaColor }} />
            <Typography variant="caption" sx={{ color: deltaColor, fontWeight: 600 }}>
              {delta > 0 ? '+' : ''}
              {format(delta)}
              {unit ? ` ${unit}` : ''}
              {greedy !== 0 && (
                <Typography component="span" variant="caption" sx={{ ml: 0.5, opacity: 0.85 }}>
                  ({deltaPct > 0 ? '+' : ''}
                  {deltaPct.toFixed(1)}%)
                </Typography>
              )}
            </Typography>
            {isImprovement && <Chip size="small" label="Hungarian wins" color="success" sx={{ ml: 'auto', height: 18 }} />}
            {isRegression && <Chip size="small" label="Greedy wins" color="error" sx={{ ml: 'auto', height: 18 }} />}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}
