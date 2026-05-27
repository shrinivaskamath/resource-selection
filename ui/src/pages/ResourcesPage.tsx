import { useCallback, useEffect, useState } from 'react';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Toolbar,
  Typography,
} from '@mui/material';
import ConfirmDeleteDialog from '../components/ConfirmDeleteDialog';
import TruckFormDialog from '../components/TruckFormDialog';
import { truckService } from '../services/truckService';
import type { Truck, TruckFormData } from '../types/truck';
import { formatShiftRange } from '../types/truck';

export default function ResourcesPage() {
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTruck, setEditingTruck] = useState<Truck | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Truck | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTrucks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await truckService.getAll();
      setTrucks(data);
    } catch {
      setError('Failed to load trucks. Is the API service running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrucks();
  }, [loadTrucks]);

  const handleSave = async (data: TruckFormData) => {
    if (editingTruck) {
      await truckService.update(editingTruck.id, data);
    } else {
      await truckService.create(data);
    }
    await loadTrucks();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await truckService.delete(deleteTarget.id);
      setDeleteTarget(null);
      await loadTrucks();
    } catch {
      setError('Failed to delete truck.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Toolbar disableGutters sx={{ mb: 2, gap: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1, fontWeight: 600 }}>
          Fleet Resources
        </Typography>
        <Button startIcon={<RefreshIcon />} onClick={loadTrucks} disabled={loading}>
          Refresh
        </Button>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditingTruck(null);
            setDialogOpen(true);
          }}
        >
          Add Truck
        </Button>
      </Toolbar>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper elevation={1}>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>ID</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Shift</TableCell>
                <TableCell align="right">Capacity</TableCell>
                <TableCell>Available</TableCell>
                <TableCell>Capabilities</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : trucks.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} align="center" sx={{ py: 4 }}>
                    No trucks found. Add a truck or refresh seed data.
                  </TableCell>
                </TableRow>
              ) : (
                trucks.map((truck) => (
                  <TableRow key={truck.id} hover>
                    <TableCell>{truck.id}</TableCell>
                    <TableCell>{truck.name}</TableCell>
                    <TableCell>{truck.locationName || '—'}</TableCell>
                    <TableCell>{formatShiftRange(truck.shiftStart, truck.shiftEnd)}</TableCell>
                    <TableCell align="right">{truck.capacity}</TableCell>
                    <TableCell>
                      <Chip
                        label={truck.available ? 'Yes' : 'No'}
                        color={truck.available ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>
                      {truck.capabilities.length === 0 ? (
                        '—'
                      ) : (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          {truck.capabilities.map((cap) => (
                            <Chip key={cap} label={cap} size="small" variant="outlined" />
                          ))}
                        </Box>
                      )}
                    </TableCell>
                    <TableCell align="center">
                      <IconButton
                        size="small"
                        onClick={() => {
                          setEditingTruck(truck);
                          setDialogOpen(true);
                        }}
                        aria-label="edit"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => setDeleteTarget(truck)}
                        aria-label="delete"
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <TruckFormDialog
        open={dialogOpen}
        truck={editingTruck}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />

      <ConfirmDeleteDialog
        open={!!deleteTarget}
        title="Delete Truck"
        message={`Are you sure you want to delete "${deleteTarget?.name}"?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </Box>
  );
}
