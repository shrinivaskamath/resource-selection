import { useCallback, useEffect, useMemo, useState } from 'react';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import RuleIcon from '@mui/icons-material/Rule';
import SaveIcon from '@mui/icons-material/Save';
import TuneIcon from '@mui/icons-material/Tune';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Divider,
  FormControlLabel,
  Snackbar,
  Stack,
  Switch,
  TextField,
  Toolbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { settingsService } from '../services/settingsService';
import type {
  AlgorithmWeights,
  AllocationSettings,
  ConstraintToggles,
} from '../types/settings';
import { DEFAULT_SETTINGS } from '../types/settings';

type AlgoKey = 'greedy' | 'hungarian';
type WeightKey = keyof AlgorithmWeights;
type ConstraintKey = keyof ConstraintToggles;

const ALGO_LABEL: Record<AlgoKey, string> = {
  greedy: 'Greedy',
  hungarian: 'Hungarian',
};

const ALGO_BLURB: Record<AlgoKey, string> = {
  greedy:
    'Assigns one order at a time (highest priority first) to the truck with the lowest weighted score. Default weights are distance-dominant (0.8 / 0.2 / 0 / 0).',
  hungarian:
    'Solves a global cost-matrix assignment that minimises the total weighted cost across the whole fleet. Default weights treat empty miles and capacity equally (1.0 / 1.0 / 0 / 0).',
};

const WEIGHT_FIELDS: ReadonlyArray<{
  key: WeightKey;
  label: string;
  symbol: string;
  term: string;
  helper: (defaultValue: number) => string;
}> = [
  {
    key: 'emptyMilesWeight',
    label: 'Empty miles weight',
    symbol: 'e',
    term: 'emptyMiles',
    helper: (d) =>
      `Default ${d}. Higher = prefer trucks closer to the pickup (units: miles).`,
  },
  {
    key: 'capacityPenaltyWeight',
    label: 'Capacity penalty weight',
    symbol: 'c',
    term: 'capacityPenalty',
    helper: (d) =>
      `Default ${d}. Higher = prefer right-sized trucks; penalises wasted tons.`,
  },
  {
    key: 'orderTimeWeight',
    label: 'Order-time weight',
    symbol: 't',
    term: 'timePenalty',
    helper: (d) =>
      `Default ${d}. Multiplied by hours since the truck's shift start (0–24). Higher = prefer trucks earlier in their shift.`,
  },
  {
    key: 'priorityWeight',
    label: 'Priority weight',
    symbol: 'p',
    term: 'priorityPenalty',
    helper: (d) =>
      `Default ${d}. Multiplied by (5 − order.priority), so range 0..4. Higher = bias toward higher-priority orders.`,
  },
];

const weightsEqual = (a: AlgorithmWeights, b: AlgorithmWeights): boolean =>
  a.emptyMilesWeight === b.emptyMilesWeight &&
  a.capacityPenaltyWeight === b.capacityPenaltyWeight &&
  a.orderTimeWeight === b.orderTimeWeight &&
  a.priorityWeight === b.priorityWeight;

const constraintsEqual = (
  a: ConstraintToggles,
  b: ConstraintToggles,
): boolean =>
  a.enforceAvailability === b.enforceAvailability &&
  a.enforceCapacity === b.enforceCapacity &&
  a.enforceShiftWindow === b.enforceShiftWindow;

const settingsEqual = (
  a: AllocationSettings,
  b: AllocationSettings,
): boolean =>
  weightsEqual(a.greedy, b.greedy) &&
  weightsEqual(a.hungarian, b.hungarian) &&
  constraintsEqual(a.constraints, b.constraints);

interface WeightFieldProps {
  label: string;
  value: number;
  onChange: (next: number) => void;
  error?: string;
  helperText: string;
}

function WeightField({ label, value, onChange, error, helperText }: WeightFieldProps) {
  return (
    <TextField
      label={label}
      type="number"
      value={Number.isFinite(value) ? value : ''}
      onChange={(e) => {
        const parsed = parseFloat(e.target.value);
        onChange(Number.isFinite(parsed) ? parsed : 0);
      }}
      inputProps={{ min: 0, step: 0.1 }}
      error={!!error}
      helperText={error || helperText}
      fullWidth
    />
  );
}

interface FormulaPreviewProps {
  weights: AlgorithmWeights;
}

function FormulaPreview({ weights }: FormulaPreviewProps) {
  return (
    <Box
      sx={{
        mb: 2,
        p: 1.5,
        borderRadius: 1,
        bgcolor: '#f1f5f9',
        fontFamily: 'monospace',
        fontSize: 13,
        lineHeight: 1.7,
      }}
    >
      <span>score = </span>
      {WEIGHT_FIELDS.map((field, idx) => {
        const value = weights[field.key];
        const greyed = value === 0;
        return (
          <Box
            component="span"
            key={field.key}
            sx={{
              color: greyed ? 'text.disabled' : 'text.primary',
              fontWeight: greyed ? 400 : 600,
            }}
          >
            {idx > 0 ? ' + ' : ''}
            {value}
            {' \u00b7 '}
            {field.term}
          </Box>
        );
      })}
    </Box>
  );
}

type WeightErrors = Partial<Record<WeightKey, string>>;

interface WeightCardProps {
  algo: AlgoKey;
  weights: AlgorithmWeights;
  defaults: AlgorithmWeights;
  errors: WeightErrors;
  onChange: (next: AlgorithmWeights) => void;
  onResetSection: () => void;
}

function WeightCard({
  algo,
  weights,
  defaults,
  errors,
  onChange,
  onResetSection,
}: WeightCardProps) {
  const sectionDirty = !weightsEqual(weights, defaults);
  return (
    <Card elevation={1}>
      <CardContent>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1 }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <TuneIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {ALGO_LABEL[algo]} weights
            </Typography>
          </Stack>
          <Tooltip title={sectionDirty ? 'Reset to defaults' : 'Already at defaults'}>
            <span>
              <Button
                size="small"
                onClick={onResetSection}
                disabled={!sectionDirty}
              >
                Reset section
              </Button>
            </span>
          </Tooltip>
        </Stack>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {ALGO_BLURB[algo]}
        </Typography>

        <FormulaPreview weights={weights} />

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
            gap: 2,
          }}
        >
          {WEIGHT_FIELDS.map((field) => (
            <WeightField
              key={field.key}
              label={field.label}
              value={weights[field.key]}
              onChange={(v) => onChange({ ...weights, [field.key]: v })}
              error={errors[field.key]}
              helperText={field.helper(defaults[field.key])}
            />
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}

const CONSTRAINT_FIELDS: ReadonlyArray<{
  key: ConstraintKey;
  label: string;
  description: string;
}> = [
  {
    key: 'enforceAvailability',
    label: 'Enforce availability',
    description:
      'When OFF, trucks marked unavailable can still be assigned to orders.',
  },
  {
    key: 'enforceCapacity',
    label: 'Enforce capacity',
    description:
      'When OFF, a truck whose capacity is below the order’s requirement can still serve it.',
  },
  {
    key: 'enforceShiftWindow',
    label: 'Enforce shift window',
    description:
      'When OFF, a truck whose shift does not cover the order’s requested time can still serve it.',
  },
];

interface ConstraintsCardProps {
  toggles: ConstraintToggles;
  defaults: ConstraintToggles;
  onChange: (next: ConstraintToggles) => void;
  onResetSection: () => void;
}

function ConstraintsCard({
  toggles,
  defaults,
  onChange,
  onResetSection,
}: ConstraintsCardProps) {
  const sectionDirty = !constraintsEqual(toggles, defaults);
  const anyDisabled =
    !toggles.enforceAvailability ||
    !toggles.enforceCapacity ||
    !toggles.enforceShiftWindow;
  return (
    <Card elevation={1}>
      <CardContent>
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          sx={{ mb: 1 }}
        >
          <Stack direction="row" alignItems="center" spacing={1}>
            <RuleIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              Feasibility constraints
            </Typography>
          </Stack>
          <Tooltip title={sectionDirty ? 'Reset to defaults' : 'Already at defaults'}>
            <span>
              <Button
                size="small"
                onClick={onResetSection}
                disabled={!sectionDirty}
              >
                Reset section
              </Button>
            </span>
          </Tooltip>
        </Stack>

        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          These are hard checks applied to every candidate (truck, order) pair
          before scoring. Disabling a check removes that line from the
          feasibility test entirely — useful for what-if analysis only.
        </Typography>

        {anyDisabled && (
          <Alert
            severity="warning"
            icon={<WarningAmberIcon fontSize="small" />}
            sx={{ mb: 2 }}
          >
            One or more feasibility checks are turned off. The allocator may
            produce assignments that would violate basic operational rules.
          </Alert>
        )}

        <Stack spacing={1.5}>
          {CONSTRAINT_FIELDS.map((field) => (
            <Box
              key={field.key}
              sx={{
                display: 'flex',
                alignItems: { xs: 'flex-start', sm: 'center' },
                justifyContent: 'space-between',
                flexDirection: { xs: 'column', sm: 'row' },
                gap: 1,
              }}
            >
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {field.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {field.description}
                </Typography>
              </Box>
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Switch
                    checked={toggles[field.key]}
                    onChange={(e) =>
                      onChange({ ...toggles, [field.key]: e.target.checked })
                    }
                  />
                }
                label={toggles[field.key] ? 'Enforced' : 'Ignored'}
                labelPlacement="start"
              />
            </Box>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}

interface SettingsErrors {
  greedy: WeightErrors;
  hungarian: WeightErrors;
}

const NO_ERRORS: SettingsErrors = { greedy: {}, hungarian: {} };

function validate(settings: AllocationSettings): {
  ok: boolean;
  errors: SettingsErrors;
} {
  const result: SettingsErrors = { greedy: {}, hungarian: {} };
  let ok = true;
  for (const algo of ['greedy', 'hungarian'] as const) {
    for (const field of WEIGHT_FIELDS) {
      const value = settings[algo][field.key];
      if (!Number.isFinite(value) || value < 0) {
        result[algo][field.key] = 'Must be a non-negative number';
        ok = false;
      }
    }
  }
  return { ok, errors: result };
}

export default function SettingsPage() {
  const [serverState, setServerState] = useState<AllocationSettings>(DEFAULT_SETTINGS);
  const [draft, setDraft] = useState<AllocationSettings>(DEFAULT_SETTINGS);
  const [errors, setErrors] = useState<SettingsErrors>(NO_ERRORS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const dirty = useMemo(() => !settingsEqual(draft, serverState), [draft, serverState]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await settingsService.get();
      setServerState(data);
      setDraft(data);
      setErrors(NO_ERRORS);
    } catch {
      setLoadError('Failed to load settings. Is the API service running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    const { ok, errors: next } = validate(draft);
    setErrors(next);
    if (!ok) return;
    setSaving(true);
    try {
      const saved = await settingsService.update(draft);
      setServerState(saved);
      setDraft(saved);
      setToast('Settings saved. Re-run an allocation to see the effect.');
    } catch {
      setToast('Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetAll = async () => {
    setSaving(true);
    try {
      const saved = await settingsService.reset();
      setServerState(saved);
      setDraft(saved);
      setErrors(NO_ERRORS);
      setToast('Settings restored to defaults.');
    } catch {
      setToast('Failed to reset settings.');
    } finally {
      setSaving(false);
    }
  };

  const resetWeightSection = (algo: AlgoKey) => {
    setDraft({ ...draft, [algo]: { ...DEFAULT_SETTINGS[algo] } });
    setErrors({ ...errors, [algo]: {} });
  };

  const resetConstraintsSection = () => {
    setDraft({ ...draft, constraints: { ...DEFAULT_SETTINGS.constraints } });
  };

  return (
    <Box>
      <Toolbar disableGutters sx={{ mb: 2, gap: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1, fontWeight: 600 }}>
          Allocation Settings
        </Typography>
        <Button
          startIcon={<RestartAltIcon />}
          onClick={handleResetAll}
          disabled={loading || saving}
        >
          Reset all to defaults
        </Button>
        <Button
          variant="contained"
          startIcon={<SaveIcon />}
          onClick={handleSave}
          disabled={!dirty || loading || saving}
        >
          {saving ? 'Saving…' : 'Save'}
        </Button>
      </Toolbar>

      <Alert severity="info" sx={{ mb: 2 }}>
        Settings live in memory on the API service and reset when the server
        restarts. After saving, re-run a Greedy or Hungarian allocation from
        the Dashboard to see the new weights / constraints take effect.
      </Alert>

      {loadError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setLoadError(null)}>
          {loadError}
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={32} />
        </Box>
      ) : (
        <Stack spacing={2}>
          <ConstraintsCard
            toggles={draft.constraints}
            defaults={DEFAULT_SETTINGS.constraints}
            onChange={(next) => setDraft({ ...draft, constraints: next })}
            onResetSection={resetConstraintsSection}
          />
          <WeightCard
            algo="greedy"
            weights={draft.greedy}
            defaults={DEFAULT_SETTINGS.greedy}
            errors={errors.greedy}
            onChange={(next) => setDraft({ ...draft, greedy: next })}
            onResetSection={() => resetWeightSection('greedy')}
          />
          <WeightCard
            algo="hungarian"
            weights={draft.hungarian}
            defaults={DEFAULT_SETTINGS.hungarian}
            errors={errors.hungarian}
            onChange={(next) => setDraft({ ...draft, hungarian: next })}
            onResetSection={() => resetWeightSection('hungarian')}
          />

          <Divider sx={{ mt: 1 }} />
          <Typography variant="caption" color="text.secondary">
            Tip: setting a weight to 0 disables that term. For example, Greedy
            with <code>emptyMilesWeight = 1</code> and all other weights at 0
            becomes a pure nearest-truck assignment. Setting
            <code> priorityWeight</code> above zero is the easiest way to make
            Hungarian actually prefer higher-priority orders.
          </Typography>
        </Stack>
      )}

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      />
    </Box>
  );
}
