import { useEffect, useState } from 'react';
import {
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import type { Order, OrderFormData } from '../types/order';
import { emptyOrderForm } from '../types/order';
import { BANGALORE_STOPS } from '../types/locations';

interface OrderFormDialogProps {
  open: boolean;
  order: Order | null;
  onClose: () => void;
  onSave: (data: OrderFormData) => Promise<void>;
}

interface FormErrors {
  pickupLatitude?: string;
  pickupLongitude?: string;
  destinationLatitude?: string;
  destinationLongitude?: string;
  requiredCapacity?: string;
  priority?: string;
  requestedTime?: string;
}

const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function validate(form: OrderFormData): FormErrors {
  const errors: FormErrors = {};
  const latFields: (keyof OrderFormData)[] = [
    'pickupLatitude',
    'destinationLatitude',
  ];
  const lonFields: (keyof OrderFormData)[] = [
    'pickupLongitude',
    'destinationLongitude',
  ];

  latFields.forEach((field) => {
    const val = form[field] as number;
    if (val < -90 || val > 90) {
      errors[field as keyof FormErrors] = 'Latitude must be between -90 and 90';
    }
  });
  lonFields.forEach((field) => {
    const val = form[field] as number;
    if (val < -180 || val > 180) {
      errors[field as keyof FormErrors] = 'Longitude must be between -180 and 180';
    }
  });
  if (form.requiredCapacity <= 0) {
    errors.requiredCapacity = 'Required capacity must be greater than 0';
  }
  if (form.priority < 1 || form.priority > 5) {
    errors.priority = 'Priority must be between 1 and 5';
  }
  if (!form.requestedTime) {
    errors.requestedTime = 'Requested time is required';
  } else if (!TIME_PATTERN.test(form.requestedTime)) {
    errors.requestedTime = 'Use 24h HH:MM format (e.g. 09:30)';
  }
  return errors;
}

export default function OrderFormDialog({ open, order, onClose, onSave }: OrderFormDialogProps) {
  const [form, setForm] = useState<OrderFormData>(emptyOrderForm());
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (order) {
        setForm({
          pickupLatitude: order.pickupLatitude,
          pickupLongitude: order.pickupLongitude,
          destinationLatitude: order.destinationLatitude,
          destinationLongitude: order.destinationLongitude,
          requiredCapacity: order.requiredCapacity,
          priority: order.priority,
          requestedTime: order.requestedTime,
          sourceLocationName: order.sourceLocationName,
          destinationLocationName: order.destinationLocationName,
        });
      } else {
        setForm(emptyOrderForm());
      }
      setErrors({});
    }
  }, [open, order]);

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
      <DialogTitle>{order ? 'Edit Order' : 'Add Order'}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <Autocomplete
            freeSolo
            options={BANGALORE_STOPS}
            value={form.sourceLocationName}
            onChange={(_, value) => setForm({ ...form, sourceLocationName: value ?? '' })}
            onInputChange={(_, value) => setForm({ ...form, sourceLocationName: value })}
            renderInput={(params) => (
              <TextField {...params} label="Source" placeholder="e.g. Indiranagar" fullWidth />
            )}
            sx={{ flex: 1 }}
          />
          <Autocomplete
            freeSolo
            options={BANGALORE_STOPS}
            value={form.destinationLocationName}
            onChange={(_, value) =>
              setForm({ ...form, destinationLocationName: value ?? '' })
            }
            onInputChange={(_, value) =>
              setForm({ ...form, destinationLocationName: value })
            }
            renderInput={(params) => (
              <TextField {...params} label="Destination" placeholder="e.g. Hebbal" fullWidth />
            )}
            sx={{ flex: 1 }}
          />
        </Stack>

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Pickup Latitude"
            type="number"
            value={form.pickupLatitude}
            onChange={(e) => setForm({ ...form, pickupLatitude: parseFloat(e.target.value) || 0 })}
            error={!!errors.pickupLatitude}
            helperText={errors.pickupLatitude}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
          <TextField
            label="Pickup Longitude"
            type="number"
            value={form.pickupLongitude}
            onChange={(e) => setForm({ ...form, pickupLongitude: parseFloat(e.target.value) || 0 })}
            error={!!errors.pickupLongitude}
            helperText={errors.pickupLongitude}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField
            label="Destination Latitude"
            type="number"
            value={form.destinationLatitude}
            onChange={(e) =>
              setForm({ ...form, destinationLatitude: parseFloat(e.target.value) || 0 })
            }
            error={!!errors.destinationLatitude}
            helperText={errors.destinationLatitude}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
          <TextField
            label="Destination Longitude"
            type="number"
            value={form.destinationLongitude}
            onChange={(e) =>
              setForm({ ...form, destinationLongitude: parseFloat(e.target.value) || 0 })
            }
            error={!!errors.destinationLongitude}
            helperText={errors.destinationLongitude}
            inputProps={{ step: 0.000001 }}
            fullWidth
          />
        </Stack>
        <TextField
          label="Required Capacity (tons)"
          type="number"
          value={form.requiredCapacity}
          onChange={(e) => setForm({ ...form, requiredCapacity: parseFloat(e.target.value) || 0 })}
          error={!!errors.requiredCapacity}
          helperText={errors.requiredCapacity}
          inputProps={{ min: 0.1, step: 0.1 }}
          fullWidth
        />
        <TextField
          select
          label="Priority"
          value={form.priority}
          onChange={(e) => setForm({ ...form, priority: parseInt(e.target.value, 10) })}
          error={!!errors.priority}
          helperText={errors.priority || '1 = lowest, 5 = highest'}
          fullWidth
        >
          {[1, 2, 3, 4, 5].map((p) => (
            <MenuItem key={p} value={p}>
              {p}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Requested Time"
          type="time"
          value={form.requestedTime}
          onChange={(e) => setForm({ ...form, requestedTime: e.target.value })}
          error={!!errors.requestedTime}
          helperText={
            errors.requestedTime ||
            'Time of day on the operating day (24h). The fleet runs on a single-day schedule.'
          }
          InputLabelProps={{ shrink: true }}
          inputProps={{ step: 60 }}
          fullWidth
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button onClick={handleSubmit} variant="contained" disabled={saving}>
          {order ? 'Save' : 'Add'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
