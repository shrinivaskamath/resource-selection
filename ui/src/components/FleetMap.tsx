import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Drawer,
  IconButton,
  Tooltip,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import InfoIcon from '@mui/icons-material/Info';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import type { AllocationResponse, Assignment } from '../types/allocation';
import type { Order } from '../types/order';
import type { Truck } from '../types/truck';
import { routingService } from '../services/routingService';
import {
  destinationIcon,
  pickupIcon,
  routeBadgeIcon,
  truckIcon,
} from './fleetmap/icons';
import { DEFAULT_COLORS, colorForOrder } from './fleetmap/colors';
import {
  formatMilesAsKm,
  polylineMidpoint,
  shortOrderId,
  shortTruckId,
} from './fleetmap/utils';
import { FleetMapGlobalStyles } from './fleetmap/styles';
import MapLegend from './fleetmap/MapLegend';
import MapLayerControls, {
  type LayerVisibility,
} from './fleetmap/MapLayerControls';
import AssignmentSidePanel from './fleetmap/AssignmentSidePanel';

const BANGALORE_CENTER: [number, number] = [12.9716, 77.5946];
const DEFAULT_ZOOM = 11;

const DEFAULT_LAYERS: LayerVisibility = {
  trucks: true,
  pickups: true,
  destinations: true,
  emptyMiles: true,
  loadedMiles: true,
  unassigned: true,
};

interface FleetMapProps {
  trucks: Truck[];
  orders: Order[];
  allocation: AllocationResponse | null;
  height?: number | string;
}

interface RouteSegmentDef {
  id: string;
  kind: 'empty' | 'loaded';
  truckId: string;
  orderId: string;
  from: [number, number];
  to: [number, number];
  miles: number;
}

// Side-effect component: when ``focus`` changes, smoothly pan the map to it.
// Lives inside <MapContainer> so it can grab the Leaflet instance via
// ``useMap()`` — that hook is invalid outside the map's React context.
function MapFlyTo({ focus }: { focus: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (!focus) return;
    map.flyTo(focus, Math.max(map.getZoom(), 12), { duration: 0.8 });
  }, [focus, map]);
  return null;
}

export default function FleetMap({
  trucks,
  orders,
  allocation,
  height = 620,
}: FleetMapProps) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  const [layers, setLayers] = useState<LayerVisibility>(DEFAULT_LAYERS);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [roadRoutes, setRoadRoutes] = useState<Record<string, [number, number][]>>({});

  const truckById = useMemo(() => new Map(trucks.map((t) => [t.id, t])), [trucks]);
  const orderById = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);

  const assignmentByOrder = useMemo(() => {
    const m = new Map<string, Assignment>();
    if (!allocation) return m;
    for (const a of allocation.assignments) m.set(a.orderId, a);
    return m;
  }, [allocation]);

  const assignmentByTruck = useMemo(() => {
    const m = new Map<string, Assignment>();
    if (!allocation) return m;
    for (const a of allocation.assignments) m.set(a.truckId, a);
    return m;
  }, [allocation]);

  // Reset the selection when the underlying allocation changes so we don't
  // dangle a pointer at an order that's no longer assigned.
  useEffect(() => {
    setSelectedOrderId(null);
  }, [allocation]);

  const segments = useMemo<RouteSegmentDef[]>(() => {
    if (!allocation) return [];
    return allocation.assignments.flatMap((a) => {
      const truck = truckById.get(a.truckId);
      const order = orderById.get(a.orderId);
      if (!truck || !order) return [];
      return [
        {
          id: `${a.truckId}__${a.orderId}__empty`,
          kind: 'empty' as const,
          truckId: a.truckId,
          orderId: a.orderId,
          from: [truck.currentLatitude, truck.currentLongitude] as [number, number],
          to: [order.pickupLatitude, order.pickupLongitude] as [number, number],
          miles: a.emptyMiles,
        },
        {
          id: `${a.truckId}__${a.orderId}__loaded`,
          kind: 'loaded' as const,
          truckId: a.truckId,
          orderId: a.orderId,
          from: [order.pickupLatitude, order.pickupLongitude] as [number, number],
          to: [order.destinationLatitude, order.destinationLongitude] as [number, number],
          miles: a.loadedMiles,
        },
      ];
    });
  }, [allocation, truckById, orderById]);

  // Fetch OSRM road geometry for every leg whenever the assignment set
  // changes. We keep the previous geometry in state while a refetch is in
  // flight so the map doesn't visibly "snap back" to straight lines.
  useEffect(() => {
    if (segments.length === 0) {
      setRoadRoutes({});
      return;
    }
    let cancelled = false;
    routingService
      .batch(
        segments.map((s) => ({
          id: s.id,
          fromLatitude: s.from[0],
          fromLongitude: s.from[1],
          toLatitude: s.to[0],
          toLongitude: s.to[1],
        })),
      )
      .then((routes) => {
        if (cancelled) return;
        const next: Record<string, [number, number][]> = {};
        for (const [id, route] of Object.entries(routes)) {
          next[id] = route.coordinates as [number, number][];
        }
        setRoadRoutes(next);
      })
      .catch(() => {
        // Silent: straight-line fallback keeps the map functional.
      });
    return () => {
      cancelled = true;
    };
  }, [segments]);

  const selectedAssignment = selectedOrderId
    ? assignmentByOrder.get(selectedOrderId) ?? null
    : null;
  const selectedTruck = selectedAssignment ? truckById.get(selectedAssignment.truckId) ?? null : null;
  const selectedOrderEntity = selectedOrderId ? orderById.get(selectedOrderId) ?? null : null;

  const selectTruck = (truckId: string) => {
    const a = assignmentByTruck.get(truckId);
    if (a) {
      setSelectedOrderId(a.orderId);
      if (isMobile) setMobileDrawerOpen(true);
    }
  };
  const selectOrder = (orderId: string) => {
    if (assignmentByOrder.has(orderId)) {
      setSelectedOrderId(orderId);
      if (isMobile) setMobileDrawerOpen(true);
    }
  };

  // FlyTo target: pickup of the selected order, so the empty + loaded legs
  // are roughly centred in the viewport. We re-derive on every render rather
  // than caching: the dependency is just the selection and its order entity.
  const flyToTarget: [number, number] | null = selectedOrderEntity
    ? [selectedOrderEntity.pickupLatitude, selectedOrderEntity.pickupLongitude]
    : null;

  const mapWidth = isMobile ? '100%' : '75%';
  const sidebarWidth = isMobile ? 0 : '25%';

  const renderSegment = (seg: RouteSegmentDef) => {
    if (seg.kind === 'empty' && !layers.emptyMiles) return null;
    if (seg.kind === 'loaded' && !layers.loadedMiles) return null;

    const positions = roadRoutes[seg.id] ?? [seg.from, seg.to];
    const isSelected = selectedOrderId === seg.orderId;
    const someSelected = selectedOrderId !== null;
    const orderColor = colorForOrder(seg.orderId);

    // Both legs of an assignment share the order's colour. Empty leg is
    // rendered as round dots (zero-length dash + round line cap renders a
    // chain of circles of diameter ``weight``); loaded leg stays solid.
    const isEmpty = seg.kind === 'empty';
    const dashArray = isEmpty ? '0, 12' : undefined;

    let color: string;
    let weight: number;
    let opacity: number;

    if (isSelected) {
      color = orderColor;
      weight = isEmpty ? 6 : 7;
      opacity = 1.0;
    } else if (someSelected) {
      color = DEFAULT_COLORS.fadedRoute;
      weight = isEmpty ? 3 : 3;
      opacity = 0.18;
    } else {
      color = orderColor;
      weight = isEmpty ? 4 : 4;
      opacity = isEmpty ? 0.85 : 0.7;
    }

    const midpoint = polylineMidpoint(positions, BANGALORE_CENTER);
    const badgeLabel = `${shortOrderId(seg.orderId)} · ${formatMilesAsKm(seg.miles)}`;
    const badgeColor = isSelected ? orderColor : color;

    return (
      <Fragment key={seg.id}>
        <Polyline
          positions={positions}
          pathOptions={{
            color,
            weight,
            opacity,
            dashArray,
            // ``lineCap: 'round'`` turns the zero-length dashes above into
            // proper circular dots for the empty leg; on the solid loaded
            // leg it just softens the line endings.
            lineCap: 'round',
            lineJoin: 'round',
            className: `fleet-route-path fleet-route-path-${seg.kind}${
              isSelected ? ' fleet-route-path-selected' : ''
            }`,
          }}
          eventHandlers={{ click: () => selectOrder(seg.orderId) }}
        />
        {(isSelected || !someSelected) && (
          <Marker
            position={midpoint}
            icon={routeBadgeIcon(badgeLabel, badgeColor)}
            interactive={false}
            keyboard={false}
          />
        )}
      </Fragment>
    );
  };

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height,
        borderRadius: 2,
        overflow: 'hidden',
        border: `1px solid ${theme.palette.divider}`,
        display: 'flex',
        background: '#f8fafc',
      }}
    >
      {FleetMapGlobalStyles}

      <Box sx={{ position: 'relative', width: mapWidth, height: '100%' }}>
        <MapContainer
          center={BANGALORE_CENTER}
          zoom={DEFAULT_ZOOM}
          scrollWheelZoom
          style={{ width: '100%', height: '100%' }}
        >
          {/* CartoDB Positron — a near-monochrome basemap that lets routes
              and markers carry the visual weight rather than competing with
              the road network. */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            subdomains={['a', 'b', 'c', 'd']}
            maxZoom={19}
          />

          <MapFlyTo focus={flyToTarget} />

          {layers.trucks && (
            <MarkerClusterGroup
              chunkedLoading
              spiderfyOnMaxZoom
              showCoverageOnHover={false}
              maxClusterRadius={48}
            >
              {trucks.map((truck) => {
                const assignment = assignmentByTruck.get(truck.id);
                const isSelected =
                  assignment != null && assignment.orderId === selectedOrderId;
                return (
                  <Marker
                    key={truck.id}
                    position={[truck.currentLatitude, truck.currentLongitude]}
                    icon={truckIcon({
                      selected: isSelected,
                      label: shortTruckId(truck.id),
                    })}
                    eventHandlers={{ click: () => selectTruck(truck.id) }}
                  >
                    <Popup>
                      <PopupBody
                        title={truck.name}
                        subtitle={shortTruckId(truck.id)}
                        rows={[
                          truck.locationName ? ['Location', truck.locationName] : null,
                          truck.shiftStart && truck.shiftEnd
                            ? ['Shift', `${truck.shiftStart}–${truck.shiftEnd}`]
                            : null,
                          ['Capacity', `${truck.capacity} t`],
                          ['Available', truck.available ? 'Yes' : 'No'],
                          truck.capabilities.length > 0
                            ? ['Capabilities', truck.capabilities.join(', ')]
                            : null,
                          assignment ? ['Assigned to', assignment.orderId] : null,
                        ]}
                      />
                    </Popup>
                  </Marker>
                );
              })}
            </MarkerClusterGroup>
          )}

          {layers.pickups && (
            <MarkerClusterGroup
              chunkedLoading
              spiderfyOnMaxZoom
              showCoverageOnHover={false}
              maxClusterRadius={48}
            >
              {orders
                .filter((o) => layers.unassigned || assignmentByOrder.has(o.id))
                .map((order) => {
                  const assignment = assignmentByOrder.get(order.id);
                  const isAssigned = assignment != null;
                  const isSelected = order.id === selectedOrderId;
                  return (
                    <Marker
                      key={`pickup-${order.id}`}
                      position={[order.pickupLatitude, order.pickupLongitude]}
                      icon={pickupIcon({
                        selected: isSelected,
                        color: isAssigned ? undefined : DEFAULT_COLORS.unassigned,
                      })}
                      eventHandlers={
                        isAssigned ? { click: () => selectOrder(order.id) } : undefined
                      }
                    >
                    <Popup>
                      <PopupBody
                        title={`Pickup — ${shortOrderId(order.id)}`}
                        subtitle={
                          isAssigned
                            ? order.sourceLocationName || undefined
                            : `Unassigned${order.sourceLocationName ? ` · ${order.sourceLocationName}` : ''}`
                        }
                        rows={[
                          ['Priority', `${order.priority}/5`],
                          ['Capacity', `${order.requiredCapacity} t`],
                          order.destinationLocationName
                            ? ['Destination', order.destinationLocationName]
                            : null,
                          assignment ? ['Truck', shortTruckId(assignment.truckId)] : null,
                        ]}
                      />
                    </Popup>
                    </Marker>
                  );
                })}
            </MarkerClusterGroup>
          )}

          {layers.destinations &&
            orders
              .filter((o) => layers.unassigned || assignmentByOrder.has(o.id))
              .map((order) => {
                const assignment = assignmentByOrder.get(order.id);
                const isAssigned = assignment != null;
                return (
                  <Marker
                    key={`dest-${order.id}`}
                    position={[order.destinationLatitude, order.destinationLongitude]}
                    icon={destinationIcon({
                      selected: order.id === selectedOrderId,
                      color: isAssigned ? undefined : DEFAULT_COLORS.unassigned,
                    })}
                    eventHandlers={
                      isAssigned ? { click: () => selectOrder(order.id) } : undefined
                    }
                  >
                    <Popup>
                      <PopupBody
                        title={`Destination — ${shortOrderId(order.id)}`}
                        subtitle={
                          isAssigned
                            ? order.destinationLocationName || undefined
                            : `Unassigned${order.destinationLocationName ? ` · ${order.destinationLocationName}` : ''}`
                        }
                        rows={[
                          ['Priority', `${order.priority}/5`],
                          ['Capacity', `${order.requiredCapacity} t`],
                          order.sourceLocationName
                            ? ['Pickup at', order.sourceLocationName]
                            : null,
                        ]}
                      />
                    </Popup>
                  </Marker>
                );
              })}

          {segments.map(renderSegment)}
        </MapContainer>

        <MapLayerControls value={layers} onChange={setLayers} />
        <MapLegend />

        {isMobile && (
          <Tooltip title="Open assignment detail">
            <IconButton
              onClick={() => setMobileDrawerOpen(true)}
              sx={{
                position: 'absolute',
                bottom: 12,
                left: 12,
                zIndex: 1000,
                background: '#fff',
                boxShadow: '0 4px 12px rgba(15,23,42,0.18)',
                '&:hover': { background: '#f8fafc' },
              }}
            >
              <InfoIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {!isMobile && (
        <Box sx={{ width: sidebarWidth, minWidth: 280, height: '100%' }}>
          <AssignmentSidePanel
            assignment={selectedAssignment}
            truck={selectedTruck}
            order={selectedOrderEntity}
            onClose={() => setSelectedOrderId(null)}
            isMobile={false}
          />
        </Box>
      )}

      {isMobile && (
        <Drawer
          anchor="bottom"
          open={mobileDrawerOpen}
          onClose={() => setMobileDrawerOpen(false)}
          PaperProps={{ sx: { height: '60vh', borderTopLeftRadius: 16, borderTopRightRadius: 16 } }}
        >
          <AssignmentSidePanel
            assignment={selectedAssignment}
            truck={selectedTruck}
            order={selectedOrderEntity}
            onClose={() => {
              setSelectedOrderId(null);
              setMobileDrawerOpen(false);
            }}
            isMobile
          />
        </Drawer>
      )}
    </Box>
  );
}

function PopupBody({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle?: string;
  rows: ([string, string] | null)[];
}) {
  return (
    <Box sx={{ minWidth: 200, fontFamily: 'Roboto, sans-serif' }}>
      <Box sx={{ fontWeight: 700, fontSize: 14, color: '#0f172a', mb: subtitle ? 0 : 0.5 }}>
        {title}
      </Box>
      {subtitle && (
        <Box sx={{ fontSize: 11, color: '#64748b', mb: 0.5 }}>{subtitle}</Box>
      )}
      {rows
        .filter((r): r is [string, string] => r !== null)
        .map(([k, v]) => (
          <Box
            key={k}
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: '#334155',
              py: 0.25,
            }}
          >
            <span>{k}</span>
            <strong style={{ color: '#0f172a' }}>{v}</strong>
          </Box>
        ))}
    </Box>
  );
}
