// Map Initialization
console.log("Initializing Supply Chain Engine...");

const map = L.map('map-container', {
    zoomControl: false,
    attributionControl: false
}).setView([28.6139, 77.2090], 11); // Center on Delhi NCR

// Dark theme map tiles
L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    subdomains: 'abcd',
    maxZoom: 19
}).addTo(map);

L.control.zoom({ position: 'bottomright' }).addTo(map);

// Data Models
const vehicles = [
    { id: 'TR-8812', lat: 28.5355, lng: 77.3910, dest: 'Cyber City', status: 'safe', driver: 'Raj K.', risk: 12 },
    { id: 'TR-9021', lat: 28.7041, lng: 77.1025, dest: 'Indirapuram', status: 'warning', driver: 'Amit S.', risk: 45 },
    { id: 'TR-4420', lat: 28.4595, lng: 77.0266, dest: 'Noida Sec 62', status: 'safe', driver: 'Sunil V.', risk: 8 },
    { id: 'TR-1134', lat: 28.6692, lng: 77.4538, dest: 'Okhla Ph 1', status: 'safe', driver: 'Vikram B.', risk: 5 }
];

const markers = {};

// Icons
const createIcon = (status) => {
    return L.divIcon({
        className: `marker-${status}`,
        iconSize: [14, 14],
        iconAnchor: [7, 7]
    });
};

// Disruption Icon
const disruptionIcon = (emoji) => L.divIcon({
    className: 'marker-disruption',
    html: `<span>${emoji}</span>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15]
});

let disruptionLayer = L.layerGroup().addTo(map);

// Draw Paths
const routes = [
    [[28.5355, 77.3910], [28.55, 77.35], [28.50, 77.10]],
    [[28.7041, 77.1025], [28.65, 77.15], [28.62, 77.25]],
    [[28.4595, 77.0266], [28.50, 77.05], [28.55, 77.10]],
    [[28.6692, 77.4538], [28.60, 77.40], [28.55, 77.30]]
];

const pathLayers = [];

routes.forEach((coords, i) => {
    const color = vehicles[i].status === 'danger' ? '#ef4444' : vehicles[i].status === 'warning' ? '#eab308' : '#0ea5e9';
    const path = L.polyline(coords, { color, weight: 3, opacity: 0.5, dashArray: '5, 10' }).addTo(map);
    pathLayers.push(path);
});

// Init markers
vehicles.forEach(v => {
    markers[v.id] = L.marker([v.lat, v.lng], { icon: createIcon(v.status) })
        .addTo(map)
        .bindTooltip(v.id, { permanent: false, direction: 'top', className: 'bg-black/80 border-white/20 text-white font-bold text-xs' })
        .on('click', () => updateVehicleDetails(v));
});

// Update Right Panel
function updateVehicleDetails(v) {
    document.getElementById('v-id').innerText = v.id;
    const riskBar = document.getElementById('v-risk-bar');
    const riskText = document.getElementById('v-risk');
    const statusBar = document.getElementById('v-status-bar');
    
    riskText.innerText = v.risk + '%';
    riskBar.style.width = v.risk + '%';
    
    // Reset classes
    riskBar.className = 'h-full rounded-full transition-all duration-500';
    riskText.className = 'font-bold transition-colors';
    
    if(v.risk < 30) {
        riskBar.classList.add('bg-safe');
        riskText.classList.add('text-safe');
        statusBar.className = 'absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-safe to-primary';
    } else if (v.risk < 70) {
        riskBar.classList.add('bg-warning');
        riskText.classList.add('text-warning');
        statusBar.className = 'absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-warning to-safe';
    } else {
        riskBar.classList.add('bg-danger');
        riskText.classList.add('text-danger');
        statusBar.className = 'absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-danger to-warning animate-pulse';
    }
}

// Select first by default
updateVehicleDetails(vehicles[0]);

// Simulation logic
function addDisruption(lat, lng, emoji, text) {
    L.circle([lat, lng], {
        color: '#ef4444',
        fillColor: '#ef4444',
        fillOpacity: 0.2,
        radius: 3000 // 3km radius
    }).addTo(disruptionLayer);
    
    L.marker([lat, lng], {icon: disruptionIcon(emoji)}).addTo(disruptionLayer);
    
    // Add alert to panel
    const list = document.getElementById('alerts-list');
    const el = document.createElement('div');
    el.className = 'glass-card p-3 rounded-lg border-l-4 border-danger animate-slide-in';
    el.innerHTML = `
        <div class="flex justify-between items-start mb-1">
            <span class="font-semibold text-white text-sm">System Alert</span>
            <span class="text-[10px] text-slate-400">Just now</span>
        </div>
        <p class="text-xs text-slate-300 mb-2">${text}</p>
        <button class="text-xs w-full bg-danger/20 hover:bg-danger/40 py-1.5 rounded text-white font-medium transition-colors text-danger">Recalculate Routes</button>
    `;
    list.prepend(el);
    
    const badge = document.getElementById('alert-count');
    badge.innerText = parseInt(badge.innerText) + 1;
}

document.getElementById('btn-sim-traffic').addEventListener('click', () => {
    // Modify one vehicle to danger
    const v = vehicles[1];
    v.status = 'danger';
    v.risk = 92;
    markers[v.id].setIcon(createIcon('danger'));
    pathLayers[1].setStyle({color: '#ef4444'});
    
    addDisruption(28.65, 77.15, '🚦', 'Traffic bottleneck detected on NH-44. TR-9021 caught in jam.');
    updateVehicleDetails(v);
});

document.getElementById('btn-sim-weather').addEventListener('click', () => {
    // Modify vehicle to warning
    const v = vehicles[2];
    v.status = 'warning';
    v.risk = 65;
    markers[v.id].setIcon(createIcon('warning'));
    pathLayers[2].setStyle({color: '#eab308'});
    
    addDisruption(28.50, 77.05, '⛈️', 'Severe thunderstorm moving across Gurugram. Proceed with caution.');
    updateVehicleDetails(v);
});

document.getElementById('btn-sim-reset').addEventListener('click', () => {
    window.location.reload();
});

// Simple animation to make markers "breathe" slightly
let direction = 1;
setInterval(() => {
    vehicles.forEach((v, i) => {
        if(v.status !== 'danger') {
            const m = markers[v.id];
            const pos = m.getLatLng();
            const jitterLat = pos.lat + (0.0001 * direction * (Math.random() > 0.5 ? 1 : -1));
            const jitterLng = pos.lng + (0.0001 * direction * (Math.random() > 0.5 ? 1 : -1));
            m.setLatLng([jitterLat, jitterLng]);
        }
    });
    direction *= -1;
}, 3000);
