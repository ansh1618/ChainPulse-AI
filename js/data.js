// ============================
// DELHI NCR SUPPLY CHAIN DATA
// Realistic dummy data for demo
// ============================

const DELHI_NCR = {
    center: [28.6139, 77.2090],
    zoom: 11,
    bounds: { north: 28.85, south: 28.35, east: 77.55, west: 76.85 }
};

// Key locations in Delhi NCR
const LOCATIONS = {
    warehouses: [
        { id: 'WH-01', name: 'Gurgaon Hub', lat: 28.4595, lng: 77.0266, capacity: 500 },
        { id: 'WH-02', name: 'Noida Central', lat: 28.5355, lng: 77.3910, capacity: 350 },
        { id: 'WH-03', name: 'Manesar Depot', lat: 28.3590, lng: 76.9330, capacity: 420 },
    ],
    destinations: [
        { name: 'Connaught Place', lat: 28.6315, lng: 77.2167 },
        { name: 'Saket', lat: 28.5245, lng: 77.2066 },
        { name: 'Dwarka', lat: 28.5921, lng: 77.0460 },
        { name: 'Rohini', lat: 28.7495, lng: 77.0565 },
        { name: 'Lajpat Nagar', lat: 28.5700, lng: 77.2400 },
        { name: 'Karol Bagh', lat: 28.6519, lng: 77.1905 },
        { name: 'Janakpuri', lat: 28.6289, lng: 77.0817 },
        { name: 'Greater Noida', lat: 28.4744, lng: 77.5040 },
        { name: 'Faridabad', lat: 28.4089, lng: 77.3178 },
        { name: 'Vasant Kunj', lat: 28.5197, lng: 77.1570 },
        { name: 'Pitampura', lat: 28.7025, lng: 77.1355 },
        { name: 'Nehru Place', lat: 28.5491, lng: 77.2533 },
        { name: 'Indirapuram', lat: 28.6410, lng: 77.3750 },
        { name: 'Rajouri Garden', lat: 28.6492, lng: 77.1226 },
        { name: 'Mayur Vihar', lat: 28.5930, lng: 77.2975 },
        { name: 'Ghaziabad City', lat: 28.6692, lng: 77.4538 },
        { name: 'Sohna Road', lat: 28.4150, lng: 77.0650 },
        { name: 'Sector 62 Noida', lat: 28.6270, lng: 77.3650 },
    ]
};

const DRIVER_NAMES = [
    'Rajesh Kumar', 'Suresh Yadav', 'Amit Sharma', 'Vikram Singh',
    'Deepak Verma', 'Manoj Tiwari', 'Sanjay Gupta', 'Ravi Chauhan',
    'Pradeep Jha', 'Arun Mishra', 'Naveen Rawat', 'Mukesh Pandey',
    'Ashok Nair', 'Ramesh Soni', 'Karan Mehra', 'Pankaj Dubey',
    'Vikas Thakur', 'Ajay Patel', 'Rohit Saxena', 'Dinesh Bhatt'
];

const VEHICLE_TYPES = ['Tata Ace', 'Mahindra Bolero Pickup', 'Ashok Leyland Dost', 'Eicher Pro', 'BharatBenz MDT'];

// Generate vehicles
function generateVehicles(count = 20) {
    const statuses = ['in_transit', 'in_transit', 'in_transit', 'delayed', 'at_risk', 'delivered', 'in_transit', 'in_transit'];
    const vehicles = [];

    for (let i = 0; i < count; i++) {
        const origin = LOCATIONS.warehouses[Math.floor(Math.random() * LOCATIONS.warehouses.length)];
        const dest = LOCATIONS.destinations[Math.floor(Math.random() * LOCATIONS.destinations.length)];
        const status = statuses[Math.floor(Math.random() * statuses.length)];
        const progress = status === 'delivered' ? 1 : Math.random() * 0.85 + 0.1;

        // Interpolate position between origin and dest
        const lat = origin.lat + (dest.lat - origin.lat) * progress + (Math.random() - 0.5) * 0.02;
        const lng = origin.lng + (dest.lng - origin.lng) * progress + (Math.random() - 0.5) * 0.02;

        const baseSpeed = status === 'delayed' ? 5 + Math.random() * 15 : 25 + Math.random() * 45;
        const delayMin = status === 'delayed' ? Math.floor(15 + Math.random() * 60) : status === 'at_risk' ? Math.floor(5 + Math.random() * 20) : 0;

        vehicles.push({
            id: `DL-${String(i + 1).padStart(3, '0')}`,
            name: VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)],
            driver: DRIVER_NAMES[i % DRIVER_NAMES.length],
            status: status,
            lat: lat,
            lng: lng,
            speed: Math.round(baseSpeed),
            fuel_level: Math.round(20 + Math.random() * 75),
            capacity_used: Math.round(40 + Math.random() * 55),
            heading: Math.random() * 360,
            origin: origin,
            destination: dest,
            progress: progress,
            delay_minutes: delayMin,
            risk_score: status === 'delayed' ? 60 + Math.random() * 35 :
                        status === 'at_risk' ? 40 + Math.random() * 25 :
                        Math.random() * 30,
            eta: generateETA(status, delayMin),
            last_updated: new Date().toISOString()
        });
    }
    return vehicles;
}

function generateETA(status, delay) {
    const now = new Date();
    let minutes;
    if (status === 'delivered') {
        minutes = -Math.floor(Math.random() * 30);
    } else if (status === 'delayed') {
        minutes = 30 + delay + Math.floor(Math.random() * 30);
    } else {
        minutes = 10 + Math.floor(Math.random() * 60);
    }
    return new Date(now.getTime() + minutes * 60000).toISOString();
}

// Generate shipments
function generateShipments(vehicles) {
    return vehicles.map((v, i) => ({
        id: `SHP-${String(i + 1).padStart(4, '0')}`,
        vehicle_id: v.id,
        origin: v.origin,
        destination: v.destination,
        status: v.status === 'in_transit' ? 'in_transit' :
                v.status === 'delayed' ? 'delayed' :
                v.status === 'at_risk' ? 'in_transit' : 'delivered',
        priority: ['low', 'normal', 'normal', 'high', 'critical'][Math.floor(Math.random() * 5)],
        eta: v.eta,
        delay_minutes: v.delay_minutes,
        risk_score: v.risk_score,
        items: Math.floor(5 + Math.random() * 50),
        weight_kg: Math.floor(100 + Math.random() * 2000),
        value_inr: Math.floor(10000 + Math.random() * 500000)
    }));
}

// Generate route waypoints (with realistic curves)
function generateRoute(origin, destination) {
    const points = [];
    const steps = 8 + Math.floor(Math.random() * 6);

    for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const lat = origin.lat + (destination.lat - origin.lat) * t + (Math.random() - 0.5) * 0.015 * Math.sin(t * Math.PI);
        const lng = origin.lng + (destination.lng - origin.lng) * t + (Math.random() - 0.5) * 0.015 * Math.sin(t * Math.PI);
        points.push([lat, lng]);
    }
    return points;
}

// Generate alerts
function generateAlerts(vehicles) {
    const alertTypes = [
        { type: 'delay', severity: 'critical', titleFn: (v) => `Severe delay: ${v.id}`, msgFn: (v) => `${v.driver}'s delivery to ${v.destination.name} is delayed by ${v.delay_minutes} min. Traffic congestion on route.` },
        { type: 'traffic', severity: 'warning', titleFn: (v) => `Heavy traffic detected`, msgFn: (v) => `Route to ${v.destination.name} shows 3x normal congestion. Consider alternate route via NH-48.` },
        { type: 'weather', severity: 'warning', titleFn: (v) => `Weather advisory`, msgFn: (v) => `Moderate rain expected in ${v.destination.name} area. Visibility may be reduced to 500m.` },
        { type: 'risk', severity: 'critical', titleFn: (v) => `Risk score escalated: ${v.id}`, msgFn: (v) => `Risk score for ${v.id} reached ${Math.round(v.risk_score)}. Multiple risk factors detected.` },
        { type: 'fuel', severity: 'warning', titleFn: (v) => `Low fuel: ${v.id}`, msgFn: (v) => `${v.id} fuel level at ${v.fuel_level}%. Nearest fuel station: ${(1 + Math.random() * 4).toFixed(1)} km ahead.` },
        { type: 'delivery', severity: 'info', titleFn: (v) => `Delivery completed: ${v.id}`, msgFn: (v) => `${v.driver} completed delivery at ${v.destination.name}. On-time delivery.` },
        { type: 'route_change', severity: 'info', titleFn: (v) => `Route optimized: ${v.id}`, msgFn: (v) => `AI rerouted ${v.id} via alternate path. Estimated savings: ${5 + Math.floor(Math.random() * 15)} min.` },
        { type: 'geofence', severity: 'warning', titleFn: (v) => `Geofence alert: ${v.id}`, msgFn: (v) => `${v.id} deviated from planned route near ${v.destination.name}. Monitoring.` },
    ];

    const alerts = [];
    const now = Date.now();

    // Generate 12-15 alerts spread over last 30 min
    for (let i = 0; i < 14; i++) {
        const v = vehicles[Math.floor(Math.random() * vehicles.length)];
        const alertDef = alertTypes[Math.floor(Math.random() * alertTypes.length)];
        const minutesAgo = Math.floor(Math.random() * 30);

        alerts.push({
            id: `ALT-${String(i + 1).padStart(4, '0')}`,
            type: alertDef.type,
            severity: alertDef.severity,
            title: alertDef.titleFn(v),
            message: alertDef.msgFn(v),
            vehicle_id: v.id,
            created_at: new Date(now - minutesAgo * 60000).toISOString(),
            acknowledged: Math.random() > 0.7
        });
    }

    return alerts.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
}

// Compute KPIs
function computeKPIs(vehicles, shipments) {
    const total = shipments.length;
    const delivered = vehicles.filter(v => v.status === 'delivered').length;
    const inTransit = vehicles.filter(v => v.status === 'in_transit').length;
    const delayed = vehicles.filter(v => v.status === 'delayed').length;
    const atRisk = vehicles.filter(v => v.status === 'at_risk').length;
    const onTimeRate = total > 0 ? Math.round(((total - delayed) / total) * 100) : 100;
    const avgDelay = delayed > 0 ? Math.round(vehicles.filter(v => v.status === 'delayed').reduce((s, v) => s + v.delay_minutes, 0) / delayed) : 0;
    const avgSpeed = Math.round(vehicles.filter(v => v.status !== 'delivered').reduce((s, v) => s + v.speed, 0) / Math.max(1, vehicles.filter(v => v.status !== 'delivered').length));
    const avgFuel = Math.round(vehicles.reduce((s, v) => s + v.fuel_level, 0) / vehicles.length);
    const totalValue = shipments.reduce((s, sh) => s + sh.value_inr, 0);

    return {
        totalShipments: total,
        delivered,
        inTransit,
        delayed,
        atRisk,
        onTimeRate,
        avgDelay,
        avgSpeed,
        avgFuel,
        totalValue,
        activeVehicles: inTransit + delayed + atRisk,
    };
}

// Simulation state
const SimState = {
    weather: 'clear',      // clear, rain, storm, fog
    trafficLevel: 1.0,     // 1.0 = normal, 2.0 = heavy, 3.0 = gridlock
    incidentActive: false,
    rushHour: false,
};

// Initialize global data store
const DataStore = {
    vehicles: [],
    shipments: [],
    alerts: [],
    kpis: {},
    routes: new Map(),
    sim: SimState,

    init() {
        this.vehicles = generateVehicles(20);
        this.shipments = generateShipments(this.vehicles);
        this.alerts = generateAlerts(this.vehicles);
        this.kpis = computeKPIs(this.vehicles, this.shipments);

        // Generate routes
        this.vehicles.forEach(v => {
            this.routes.set(v.id, generateRoute(v.origin, v.destination));
        });
    },

    // Simulate live updates
    tick() {
        this.vehicles.forEach(v => {
            if (v.status === 'delivered') return;

            // Move vehicle
            const speed = (v.speed / 3600) * 5; // ~5 second tick
            const route = this.routes.get(v.id);
            if (!route) return;

            // Move toward destination
            const dx = v.destination.lat - v.lat;
            const dy = v.destination.lng - v.lng;
            const dist = Math.sqrt(dx * dx + dy * dy);

            if (dist < 0.005) {
                v.status = 'delivered';
                v.progress = 1;
                return;
            }

            const moveFactor = 0.0003 * (v.status === 'delayed' ? 0.3 : 1) * (1 / this.sim.trafficLevel);
            v.lat += dx * moveFactor + (Math.random() - 0.5) * 0.0005;
            v.lng += dy * moveFactor + (Math.random() - 0.5) * 0.0005;
            v.progress = Math.min(0.99, v.progress + moveFactor);
            v.heading = Math.atan2(dy, dx) * (180 / Math.PI);
            v.speed = Math.max(5, v.speed + (Math.random() - 0.5) * 8);
            v.fuel_level = Math.max(5, v.fuel_level - Math.random() * 0.3);
            v.last_updated = new Date().toISOString();

            // Risk score fluctuations
            if (this.sim.weather !== 'clear') {
                v.risk_score = Math.min(100, v.risk_score + Math.random() * 2);
            }
            if (this.sim.trafficLevel > 1.5) {
                v.risk_score = Math.min(100, v.risk_score + Math.random() * 1.5);
            }

            // Random status changes
            if (Math.random() < 0.005 && v.status === 'in_transit') {
                v.status = 'at_risk';
                v.risk_score = 45 + Math.random() * 20;
            }
            if (Math.random() < 0.003 && v.status === 'at_risk') {
                v.status = 'delayed';
                v.delay_minutes = 10 + Math.floor(Math.random() * 30);
                v.risk_score = 65 + Math.random() * 30;
            }
        });

        // Recompute KPIs
        this.kpis = computeKPIs(this.vehicles, this.shipments);

        // Occasionally add new alert
        if (Math.random() < 0.15) {
            const newAlerts = generateAlerts(this.vehicles).slice(0, 1);
            newAlerts[0].id = `ALT-${Date.now()}`;
            newAlerts[0].created_at = new Date().toISOString();
            this.alerts.unshift(newAlerts[0]);
            if (this.alerts.length > 25) this.alerts.pop();
        }
    }
};
