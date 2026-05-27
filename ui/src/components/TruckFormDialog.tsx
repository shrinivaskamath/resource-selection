import { useEffect, useState } from 'react';
import {
  Autocomplete,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
} from '@mui/material';
import type { Truck, TruckFormData } from '../types/truck';
import { emptyTruckForm } from '../types/truck';
import { BANGALORE_STOPS } from '../types/locations';

const CAPABILITY_OPTIONS = ['refrigerated', 'hazmat', 'oversized', 'express', 'liftgate'];
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

interface TruckFormDialogProps {
  open: boolean;
  truck: Truck | null;
  onClose: () => void;
  onSave: (data: TruckFormData) => Promise<void>;
}

interface FormErrors {
  name?: string;
  currentLatitude?: string;
  currentLongitude?: string;
  capacity?: string;
  shiftStart?: string;
  shiftEnd?: string;
}

function validate(form: TruckFormData): FormErrors {
  const errors: FormErrors = {};
  if (!form.name.trim()) errors.name = 'Name is required';
  if (form.currentLatitude < -90 || form.currentLatitude > 90) {
    errors.currentLatitude = 'Latitude must be between -90 and 90';
  }
  if (form.currentLongitude < -180 || form.currentLongitude > 180) {
    errors.currentLongitude = 'Longitude must be between -180 and 180';
  }
  if (form.capacity <= 0) errors.capacity = 'Capacity must be greater than 0';
  if (!TIME_PATTERN.test(form.shiftStart)) errors.shiftStart = 'Use 24h HH:MM';
  if (!TIME_PATTERN.test(form.shiftEnd)) errors.shiftEnd = 'Use 24h HH:MM';
  return errors;
}

export default function TruckFormDialog({ open, truck, onClose, onSave }: TruckFormDialogProps) {
  const [form, setForm] = useState<TruckFormData>(emptyTruckForm());
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (truck) {
        setForm({
          name: truck.name,
          currentLatitude: truck.currentLatitude,
          currentLongitude: truck.currentLongitude,
          capacity: truck.capacity,
          available: truck.available,
          capabilities: truck.capabilities,
          locationName: truck.locationName,
          shiftStart: truck.shiftStart,
          shiftEnd: truck.shiftEnd,
        });
      } else {
        setForm(emptyTruckForm());
      }
      setErrors({});
    }
  }, [open, truck]);

  const handleSubmit = async () => {
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }
    setSaving(true);
    try {
      await onSave(form);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{truck ? 'Edit Truck' : 'Add Truck'}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        <TextField
          label="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          error={!!errors.name}
          helperText={errors.name}
          required
          fullWidth
        />

        <Autocomplete
          freeSolo
          options={BANGALORE_STOPS}
          value={form.locationName}
          onChange={(_, value) => setForm({ ...form, locationName: value ?? '' })}
          onInputChange={(_, value) => setForm({ ...form, locationName: value })}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Location"
              placeholder="e.g. Indiranagar"
              fullWidth
            />
          )}
        />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Shift start"
            type="time"
            value={form.shiftStart}
            onChange={(e) => setForm({ ...form, shiftStart: e.target.value })}
            error={!!errors.shiftStart}
            helperText={errors.shiftStart || '24h HH:MM'}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
          <TextField
            label="Shift end"
            type="time"
            value={form.shiftEnd}
            onChange={(e) => setForm({ ...form, shiftEnd: e.target.value })}
            error={!!errors.shiftEnd}
            helperText={errors.shiftEnd || '24h HH:MM'}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
          />
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Current Latitude"
            type="number"
            value={form.currentLatitude}
            onChange={(e) => setForm({ ...form, currentLatitude: parseFloat(e.target.value) || 0 })}
            error={!!errors.currentLatitude}
            helperText={errors.currentLatitude || 'Bangalore: ~12.85 – 13.10'}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
          <TextField
            label="Current Longitude"
            type="number"
            value={form.currentLongitude}
            onChange={(e) => setForm({ ...form, currentLongitude: parseFloat(e.target.value) || 0 })}
            error={!!errors.currentLongitude}
            helperText={errors.currentLongitude || 'Bangalore: ~77.45 – 77.75'}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
        </Stack>

        <TextField
          label="Capacity (tons)"
          type="number"
          value={form.capacity}
          onChange={(e) => setForm({ ...form, capacity: parseFloat(e.target.value) || 0 })}
          error={!!errors.capacity}
          helperText={errors.capacity}
          inputProps={{ min: 0.1, step: 0.1 }}
          fullWidth
        />
        <FormControlLabel
          control={
            <Switch
              checked={form.available}
              onChange={(e) => setForm({ ...form, available: e.target.checked })}
            />
          }
          label="Available"
        />
        <Autocomplete
          multiple
          options={CAPABILITY_OPTIONS}
          value={form.capabilities}
          onChange={(_, value) => setForm({ ...form, capabilities: value })}
          renderInput={(params) => (
            <TextField {...params} label="Capabilities" placeholder="Select capabilities" />
          )}
          renderTags={(value, getTagProps) =>
            value.map((option, index) => (
              <Chip label={option} size="small" {...getTagProps({ index })} key={option} />
            ))
          }
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" disabled={saving}>
          {truck ? 'Save' : 'Add'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
