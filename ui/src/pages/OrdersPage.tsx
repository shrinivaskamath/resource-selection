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
import OrderFormDialog from '../components/OrderFormDialog';
import { orderService } from '../services/orderService';
import type { Order, OrderFormData } from '../types/order';
import { formatShiftTime } from '../types/truck';

const priorityColor = (p: number): 'default' | 'warning' | 'error' => {
  if (p >= 4) return 'error';
  if (p >= 3) return 'warning';
  return 'default';
};

export default function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await orderService.getAll();
      setOrders(data);
    } catch {
      setError('Failed to load orders. Is the API service running?');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleSave = async (data: OrderFormData) => {
    if (editingOrder) {
      await orderService.update(editingOrder.id, data);
    } else {
      await orderService.create(data);
    }
    await loadOrders();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await orderService.delete(deleteTarget.id);
      setDeleteTarget(null);
      await loadOrders();
    } catch {
      setError('Failed to delete order.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Box>
      <Toolbar disableGutters sx={{ mb: 2, gap: 2 }}>
        <Typography variant="h5" sx={{ flexGrow: 1, fontWeight: 600 }}>
          Delivery Orders
        </Typography>
        <Button startIcon={<RefreshIcon />} onClick={loadOrders} disabled={loading}>
          Refresh
        </Button>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => {
            setEditingOrder(null);
            setDialogOpen(true);
          }}
        >
          Add Order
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
                <TableCell>Source</TableCell>
                <TableCell>Destination</TableCell>
                <TableCell align="right">Capacity</TableCell>
                <TableCell>Priority</TableCell>
                <TableCell>Requested Time</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 6 }}>
                    <CircularProgress size={32} />
                  </TableCell>
                </TableRow>
              ) : orders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    No orders found. Add an order or refresh seed data.
                  </TableCell>
                </TableRow>
              ) : (
                orders.map((order) => (
                  <TableRow key={order.id} hover>
                    <TableCell>{order.id}</TableCell>
                    <TableCell>{order.sourceLocationName || '—'}</TableCell>
                    <TableCell>{order.destinationLocationName || '—'}</TableCell>
                    <TableCell align="right">{order.requiredCapacity}</TableCell>
                    <TableCell>
                      <Chip
                        label={order.priority}
                        color={priorityColor(order.priority)}
                        size="small"
                      />
                    </TableCell>
                    <TableCell>{formatShiftTime(order.requestedTime)}</TableCell>
                    <TableCell align="center">
                      <IconButton
                        size="small"
                        onClick={() => {
                          setEditingOrder(order);
                          setDialogOpen(true);
                        }}
                        aria-label="edit"
                      >
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => setDeleteTarget(order)}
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

      <OrderFormDialog
        open={dialogOpen}
        order={editingOrder}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />

      <ConfirmDeleteDialog
        open={!!deleteTarget}
        title="Delete Order"
        message={`Are you sure you want to delete order "${deleteTarget?.id}"?`}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        loading={deleting}
      />
    </Box>
  );
}
