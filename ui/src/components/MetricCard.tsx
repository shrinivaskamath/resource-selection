import { Box, Card, CardContent, Skeleton, Typography } from '@mui/material';
import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: ReactNode;
  unit?: string;
  helper?: string;
  icon?: ReactNode;
  loading?: boolean;
  accent?: 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info';
}

const accentColor = (
  accent: NonNullable<MetricCardProps['accent']>,
): string => {
  switch (accent) {
    case 'primary':
      return 'primary.main';
    case 'secondary':
      return 'secondary.main';
    case 'success':
      return 'success.main';
    case 'warning':
      return 'warning.main';
    case 'error':
      return 'error.main';
    case 'info':
      return 'info.main';
    default:
      return 'primary.main';
  }
};

export default function MetricCard({
  label,
  value,
  unit,
  helper,
  icon,
  loading = false,
  accent = 'primary',
}: MetricCardProps) {
  return (
    <Card
      elevation={1}
      sx={{
        height: '100%',
        borderTop: 3,
        borderColor: accentColor(accent),
        transition: 'transform 120ms ease, box-shadow 120ms ease',
        '&:hover': { transform: 'translateY(-2px)', boxShadow: 4 },
      }}
    >
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
          {icon && (
            <Box sx={{ color: accentColor(accent), display: 'flex' }}>{icon}</Box>
          )}
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ letterSpacing: 0.5, lineHeight: 1.2 }}
          >
            {label}
          </Typography>
        </Box>
        {loading ? (
          <Skeleton variant="text" width="60%" height={42} />
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.75 }}>
            <Typography variant="h4" component="div" sx={{ fontWeight: 600 }}>
              {value}
            </Typography>
            {unit && (
              <Typography variant="body2" color="text.secondary">
                {unit}
              </Typography>
            )}
          </Box>
        )}
        {helper && !loading && (
          <Typography variant="caption" color="text.secondary">
            {helper}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}
