// ============================
// MAP MODULE — Leaflet.js
// Delhi NCR live map with truck markers
// ============================

const MapModule = (() => {
    let map;
    let markers = new Map();
    let routeLines = new Map();
    let warehouseMarkers = [];
    let selectedVehicleId = null;

    const ROUTE_COLORS = {
        in_transit: '#06d6a0',
        delayed: '#ef4444',
        at_risk: '#fbbf24',
        delivered: '#4a5478'
    };

    function init() {
        map = L.map('map', {
            center: DELHI_NCR.center,
            zoom: DELHI_NCR.zoom,
            zoomControl: false,
            attributionControl: false
        });

        // Dark map tiles
        L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
            maxZoom: 19,
            subdomains: 'abcd'
        }).addTo(map);

        // Zoom control bottom-right
        L.control.zoom({ position: 'bottomright' }).addTo(map);

        // Attribution
        L.control.attribution({ position: 'bottomright', prefix: false })
            .addAttribution('© <a href="https://carto.com/">CARTO</a> · <a href="https://osm.org/">OSM</a>')
            .addTo(map);

        // Add warehouse markers
        addWarehouses();

        return map;
    }

    function addWarehouses() {
        LOCATIONS.warehouses.forEach(wh => {
            const icon = L.divIcon({
                className: 'warehouse-marker-wrapper',
                html: `<div class="warehouse-marker" title="${wh.name}">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                        <polyline points="9 22 9 12 15 12 15 22"></polyline>
                    </svg>
                </div>`,
                iconSize: [28, 28],
                iconAnchor: [14, 14]
            });

            const marker = L.marker([wh.lat, wh.lng], { icon }).addTo(map);
            marker.bindPopup(`
                <div class="tooltip-popup">
                    <div class="popup-header">
                        <strong>🏭 ${wh.name}</strong>
                    </div>
                    <div class="popup-row"><span class="popup-label">ID</span><span class="popup-value">${wh.id}</span></div>
                    <div class="popup-row"><span class="popup-label">Capacity</span><span class="popup-value">${wh.capacity} units</span></div>
                </div>
            `, { className: 'dark-popup' });
            warehouseMarkers.push(marker);
        });
    }

    function createTruckIcon(vehicle) {
        return L.divIcon({
            className: 'truck-marker-wrapper',
            html: `<div class="truck-marker ${vehicle.status}" title="${vehicle.id}">🚛</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16]
        });
    }

    function updateVehicles(vehicles) {
        vehicles.forEach(vehicle => {
            const existing = markers.get(vehicle.id);

            if (existing) {
                // Smooth move
                existing.setLatLng([vehicle.lat, vehicle.lng]);
                existing.setIcon(createTruckIcon(vehicle));
            } else {
                // Create new marker
                const marker = L.marker([vehicle.lat, vehicle.lng], {
                    icon: createTruckIcon(vehicle),
                    zIndexOffset: vehicle.status === 'delayed' ? 1000 : vehicle.status === 'at_risk' ? 500 : 0
                }).addTo(map);

                marker.on('click', () => {
                    selectedVehicleId = vehicle.id;
                    if (window.AppController) {
                        AppController.showVehicleDetail(vehicle.id);
                    }
                });

                marker.bindPopup(() => createVehiclePopup(vehicle), { className: 'dark-popup', maxWidth: 280 });
                markers.set(vehicle.id, marker);
            }
        });

        // Remove markers for vehicles no longer in list
        markers.forEach((marker, id) => {
            if (!vehicles.find(v => v.id === id)) {
                map.removeLayer(marker);
                markers.delete(id);
            }
        });
    }

    function createVehiclePopup(vehicle) {
        const statusColors = {
            in_transit: 'background:rgba(6,214,160,0.2);color:#06d6a0',
            delayed: 'background:rgba(239,68,68,0.2);color:#ef4444',
            at_risk: 'background:rgba(251,191,36,0.2);color:#fbbf24',
            delivered: 'background:rgba(74,84,120,0.2);color:#8892b0'
        };
        const statusLabel = vehicle.status.replace('_', ' ').toUpperCase();
        const eta = new Date(vehicle.eta);
        const etaStr = eta.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

        return `
            <div class="tooltip-popup">
                <div class="popup-header">
                    <strong>🚛 ${vehicle.id}</strong>
                    <span class="popup-status" style="${statusColors[vehicle.status]}">${statusLabel}</span>
                </div>
                <div class="popup-row"><span class="popup-label">Driver</span><span class="popup-value">${vehicle.driver}</span></div>
                <div class="popup-row"><span class="popup-label">Vehicle</span><span class="popup-value">${vehicle.name}</span></div>
                <div class="popup-row"><span class="popup-label">To</span><span class="popup-value">${vehicle.destination.name}</span></div>
                <div class="popup-row"><span class="popup-label">Speed</span><span class="popup-value">${vehicle.speed} km/h</span></div>
                <div class="popup-row"><span class="popup-label">ETA</span><span class="popup-value">${etaStr}</span></div>
                <div class="popup-row"><span class="popup-label">Fuel</span><span class="popup-value">${vehicle.fuel_level}%</span></div>
                <div class="popup-row"><span class="popup-label">Risk Score</span><span class="popup-value" style="color:${vehicle.risk_score > 60 ? '#ef4444' : vehicle.risk_score > 35 ? '#fbbf24' : '#06d6a0'}">${Math.round(vehicle.risk_score)}/100</span></div>
                ${vehicle.delay_minutes > 0 ? `<div class="popup-row"><span class="popup-label">Delay</span><span class="popup-value" style="color:#ef4444">+${vehicle.delay_minutes} min</span></div>` : ''}
            </div>
        `;
    }

    function updateRoutes(vehicles, routes) {
        // Clear old routes
        routeLines.forEach(line => map.removeLayer(line));
        routeLines.clear();

        vehicles.forEach(v => {
            const waypoints = routes.get(v.id);
            if (!waypoints || v.status === 'delivered') return;

            const color = ROUTE_COLORS[v.status] || ROUTE_COLORS.in_transit;
            const weight = v.id === selectedVehicleId ? 4 : 2.5;
            const opacity = v.id === selectedVehicleId ? 0.9 : 0.5;

            const polyline = L.polyline(waypoints, {
                color: color,
                weight: weight,
                opacity: opacity,
                dashArray: '10 6',
                className: 'route-path'
            }).addTo(map);

            routeLines.set(v.id, polyline);
        });
    }

    function focusVehicle(vehicleId) {
        selectedVehicleId = vehicleId;
        const marker = markers.get(vehicleId);
        if (marker) {
            map.setView(marker.getLatLng(), 14, { animate: true, duration: 0.8 });
            marker.openPopup();
        }
    }

    function resetView() {
        selectedVehicleId = null;
        map.setView(DELHI_NCR.center, DELHI_NCR.zoom, { animate: true, duration: 0.8 });
    }

    function getMap() { return map; }

    return { init, updateVehicles, updateRoutes, focusVehicle, resetView, getMap };
})();
