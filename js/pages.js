// ════════════════════════════════════════════════════════
// PAGES MODULE — Navigation + Page-specific logic
// ════════════════════════════════════════════════════════

// ── Global Navigation ──────────────────────────────────
function navigateTo(page) {
    document.querySelectorAll('.page-content').forEach(p => p.style.display = 'none');
    document.querySelectorAll('.sidebar-nav-item').forEach(b => b.classList.remove('active'));

    const target = document.getElementById('page-' + page);
    if (target) target.style.display = 'block';

    const btn = document.querySelector(`.sidebar-nav-item[data-page="${page}"]`);
    if (btn) btn.classList.add('active');

    // Refresh page-specific content
    if (page === 'shipments') ShipmentsPage.render();
    if (page === 'disruptions') DisruptionsPage.render();
    if (page === 'analytics') AnalyticsPage.refresh();
    if (page === 'settings') SettingsPage.refresh();
    if (page === 'dashboard') {
        // Re-render map because it may have been hidden
        setTimeout(() => { if (window.MapModule) MapModule.getMap()?.invalidateSize(); }, 100);
    }
}

function toggleSidebar() {
    const sidebar = document.getElementById('app-sidebar');
    if (!sidebar) return;
    if (window.innerWidth <= 768) {
        sidebar.classList.toggle('mobile-open');
    } else {
        sidebar.classList.toggle('collapsed');
    }
}

function toggleAlertsDrawer() {
    const d = document.getElementById('alerts-drawer');
    if (d) d.classList.toggle('open');
}

function toggleTheme() {
    // Future: light mode toggle
    showToast('🎨 Dark mode is the only available theme', 'info');
}

function handleSearch(query) {
    if (!query || query.length < 2) return;
    const q = query.toLowerCase();
    const results = DataStore.vehicles.filter(v =>
        v.id.toLowerCase().includes(q) ||
        v.driver.toLowerCase().includes(q) ||
        v.destination.name.toLowerCase().includes(q)
    );
    if (results.length > 0) {
        navigateTo('dashboard');
        AppController.showVehicleDetail(results[0].id);
    }
}

function closeModal(id, e) {
    const m = document.getElementById(id);
    if (m && (!e || e.target === m)) m.style.display = 'none';
}

function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons = { info: '🤖', warning: '⚠️', success: '✅', error: '🔴' };
    const colors = { info: 'rgba(0,240,255,0.15)', warning: 'rgba(251,191,36,0.15)', success: 'rgba(6,214,160,0.15)', error: 'rgba(239,68,68,0.2)' };
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <div class="toast-icon" style="background:${colors[type] || colors.info}">${icons[type] || 'ℹ️'}</div>
        <div style="font-weight:600;font-size:0.78rem;line-height:1.4">${msg}</div>
    `;
    container.appendChild(toast);
    setTimeout(() => { toast.classList.add('toast-out'); setTimeout(() => toast.remove(), 350); }, 3500);
}

function changeMapStyle(style) {
    showToast('🗺️ Map style will update on next reload', 'info');
}

// ═══════════════════════════════════════════════════════
// SHIPMENTS PAGE
// ═══════════════════════════════════════════════════════
const ShipmentsPage = {
    currentFilter: 'all',

    filter(status) {
        this.currentFilter = status;
        document.querySelectorAll('#shipment-filters .filter-tab').forEach(b => {
            b.classList.toggle('active', b.dataset.filter === status);
        });
        this.render();
    },

    render() {
        const tbody = document.getElementById('shipments-tbody');
        if (!tbody) return;

        let shipments = DataStore.shipments.map((s, i) => ({
            ...s,
            vehicle: DataStore.vehicles[i] || DataStore.vehicles[0]
        }));

        if (this.currentFilter !== 'all') {
            const filterMap = { in_transit: 'in_transit', delayed: 'delayed', at_risk: 'at_risk', delivered: 'delivered' };
            shipments = shipments.filter(s => {
                if (this.currentFilter === 'at_risk') return s.vehicle?.status === 'at_risk';
                return s.status === filterMap[this.currentFilter] || s.vehicle?.status === this.currentFilter;
            });
        }

        tbody.innerHTML = shipments.map(s => {
            const v = s.vehicle;
            const eta = new Date(s.eta);
            const etaStr = s.status === 'delivered' ? 'Done' : eta.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            const status = v?.status || s.status;
            const risk = Math.round(s.risk_score || v?.risk_score || 0);
            const riskColor = risk > 60 ? 'var(--accent-red)' : risk > 35 ? 'var(--accent-amber)' : 'var(--accent-green)';

            return `
                <tr onclick="navigateTo('dashboard'); setTimeout(() => AppController.showVehicleDetail('${v?.id}'), 200);" style="cursor:pointer">
                    <td><span style="font-family:var(--font-mono);font-weight:700;color:var(--accent-cyan)">${s.id}</span></td>
                    <td>${v?.id || '—'}</td>
                    <td>${s.origin?.name || '—'}</td>
                    <td>${s.destination?.name || '—'}</td>
                    <td><span class="status-badge ${status.replace('_', '-')}">${status.replace('_', ' ')}</span></td>
                    <td><span class="risk-score-cell" style="color:${riskColor}">${risk}</span></td>
                    <td style="font-family:var(--font-mono);font-size:12px">${etaStr}</td>
                    <td><span class="priority-badge ${s.priority}">${s.priority}</span></td>
                    <td><button class="table-action-btn" onclick="event.stopPropagation(); navigateTo('dashboard'); setTimeout(() => AppController.showVehicleDetail('${v?.id}'), 200);">View</button></td>
                </tr>
            `;
        }).join('');
    },

    createShipment() {
        // Populate destination dropdown
        const destSelect = document.getElementById('new-shipment-dest');
        if (destSelect && destSelect.options.length <= 1) {
            destSelect.innerHTML = LOCATIONS.destinations.map((d, i) =>
                `<option value="${i}">${d.name}</option>`
            ).join('');
        }
        document.getElementById('create-shipment-modal').style.display = 'flex';
    },

    submitCreate() {
        const originIdx = parseInt(document.getElementById('new-shipment-origin').value);
        const destIdx = parseInt(document.getElementById('new-shipment-dest').value);
        const priority = document.querySelector('input[name="priority"]:checked')?.value || 'normal';

        const origin = LOCATIONS.warehouses[originIdx];
        const dest = LOCATIONS.destinations[destIdx];

        const newVehicle = {
            id: `DL-${String(DataStore.vehicles.length + 1).padStart(3, '0')}`,
            name: VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)],
            driver: DRIVER_NAMES[Math.floor(Math.random() * DRIVER_NAMES.length)],
            status: 'in_transit',
            lat: origin.lat, lng: origin.lng,
            speed: 30 + Math.round(Math.random() * 30),
            fuel_level: 80 + Math.round(Math.random() * 15),
            capacity_used: 50 + Math.round(Math.random() * 40),
            heading: Math.random() * 360,
            origin, destination: dest,
            progress: 0.05,
            delay_minutes: 0,
            risk_score: 5 + Math.random() * 15,
            eta: new Date(Date.now() + (30 + Math.random() * 90) * 60000).toISOString(),
            last_updated: new Date().toISOString()
        };
        DataStore.vehicles.push(newVehicle);
        DataStore.routes.set(newVehicle.id, generateRoute(origin, dest));

        const newShipment = {
            id: `SHP-${String(DataStore.shipments.length + 1).padStart(4, '0')}`,
            vehicle_id: newVehicle.id, origin, destination: dest,
            status: 'in_transit', priority,
            eta: newVehicle.eta, delay_minutes: 0,
            risk_score: newVehicle.risk_score,
            items: 5 + Math.floor(Math.random() * 30),
            weight_kg: 100 + Math.floor(Math.random() * 1500),
            value_inr: 10000 + Math.floor(Math.random() * 200000)
        };
        DataStore.shipments.push(newShipment);
        DataStore.kpis = computeKPIs(DataStore.vehicles, DataStore.shipments);

        closeModal('create-shipment-modal');
        showToast(`✅ Shipment ${newShipment.id} created: ${origin.name} → ${dest.name}`, 'success');
        this.render();
    }
};

// ═══════════════════════════════════════════════════════
// DISRUPTIONS PAGE
// ═══════════════════════════════════════════════════════
const DisruptionsPage = {
    disruptions: [],

    init() {
        this.disruptions = this.generateDemoDisruptions();
    },

    generateDemoDisruptions() {
        const types = ['weather', 'traffic', 'accident', 'strike', 'other'];
        const severities = ['low', 'medium', 'high', 'critical'];
        const locations = ['NH-48 Gurgaon', 'Outer Ring Road', 'DND Flyway', 'GT Road Ghaziabad', 'MG Road', 'Sohna Road', 'Sector 18 Noida', 'NH-24 Faridabad'];
        const descs = [
            'Heavy waterlogging causing traffic jam',
            'Road construction blocking 2 lanes',
            'Multiple vehicle accident, road blocked',
            'Worker strike blocking highway',
            'Signal failure causing traffic chaos',
            'Severe fog reducing visibility below 50m',
            'Flash flooding on underpass',
            'VIP movement causing road closure'
        ];
        const emojis = { weather: '🌧️', traffic: '🚦', accident: '🚨', strike: '🪧', other: '📋' };
        const result = [];

        for (let i = 0; i < 8; i++) {
            const type = types[Math.floor(Math.random() * types.length)];
            const sev = severities[Math.floor(Math.random() * severities.length)];
            result.push({
                id: `DIS-${String(i + 1).padStart(4, '0')}`,
                type, severity: sev,
                emoji: emojis[type],
                location: locations[i],
                description: descs[i],
                active: Math.random() > 0.3,
                created_at: new Date(Date.now() - Math.random() * 3600000 * 6).toISOString(),
                affected_shipments: Math.floor(Math.random() * 5),
            });
        }
        return result;
    },

    render() {
        const el = document.getElementById('disruptions-list');
        if (!el) return;

        const active = this.disruptions.filter(d => d.active);
        const critical = this.disruptions.filter(d => d.severity === 'critical' || d.severity === 'high');
        const resolved = this.disruptions.filter(d => !d.active);

        const totalEl = document.getElementById('disruption-total');
        const activeEl = document.getElementById('disruption-active');
        const critEl = document.getElementById('disruption-critical');
        const resEl = document.getElementById('disruption-resolved');
        if (totalEl) totalEl.textContent = this.disruptions.length;
        if (activeEl) activeEl.textContent = active.length;
        if (critEl) critEl.textContent = critical.length;
        if (resEl) resEl.textContent = resolved.length;

        el.innerHTML = this.disruptions.map(d => {
            const time = new Date(d.created_at);
            const timeStr = time.toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
            return `
                <div class="disruption-card">
                    <div class="disruption-card-header">
                        <div class="disruption-type-badge">${d.emoji} ${d.type.charAt(0).toUpperCase() + d.type.slice(1)}</div>
                        <span class="disruption-severity ${d.severity}">${d.severity}</span>
                    </div>
                    <div class="disruption-desc">${d.description}</div>
                    <div class="disruption-meta">
                        <span>📍 ${d.location}</span>
                        <span>🕐 ${timeStr}</span>
                        <span>📦 ${d.affected_shipments} affected</span>
                    </div>
                    <div class="disruption-actions">
                        <span class="status-badge ${d.active ? 'active' : 'resolved'}">${d.active ? 'Active' : 'Resolved'}</span>
                        ${d.active ? `<button class="table-action-btn" onclick="DisruptionsPage.resolve('${d.id}')">Resolve</button>` : ''}
                    </div>
                </div>
            `;
        }).join('');
    },

    resolve(id) {
        const d = this.disruptions.find(x => x.id === id);
        if (d) {
            d.active = false;
            this.render();
            showToast(`✅ Disruption ${id} marked as resolved`, 'success');
        }
    },

    createDisruption() {
        document.getElementById('create-disruption-modal').style.display = 'flex';
    },

    submitDisruption() {
        const type = document.getElementById('disruption-type').value;
        const severity = document.querySelector('input[name="disruption-severity"]:checked')?.value || 'medium';
        const location = document.getElementById('disruption-location').value || 'Unknown location';
        const desc = document.getElementById('disruption-description').value || 'Disruption reported';
        const emojis = { weather: '🌧️', traffic: '🚦', accident: '🚨', strike: '🪧', other: '📋' };

        this.disruptions.unshift({
            id: `DIS-${String(this.disruptions.length + 1).padStart(4, '0')}`,
            type, severity, emoji: emojis[type], location, description: desc,
            active: true, created_at: new Date().toISOString(),
            affected_shipments: Math.floor(Math.random() * 4)
        });

        // Add alert
        DataStore.alerts.unshift({
            id: `ALT-DIS-${Date.now()}`, type: 'risk', severity: severity === 'critical' || severity === 'high' ? 'critical' : 'warning',
            title: `⚠️ New Disruption: ${type}`,
            message: `${desc} at ${location}. Severity: ${severity}.`,
            vehicle_id: null, created_at: new Date().toISOString(), acknowledged: false
        });
        if (window.AlertsModule) AlertsModule.render(DataStore.alerts);

        // Impact vehicles
        if (severity === 'critical' || severity === 'high') {
            DataStore.vehicles.filter(v => v.status !== 'delivered').slice(0, 3).forEach(v => {
                v.risk_score = Math.min(100, v.risk_score + 15);
                if (v.risk_score > 65) v.status = 'delayed';
            });
        }

        closeModal('create-disruption-modal');
        showToast(`⚠️ Disruption reported at ${location}`, 'warning');
        this.render();
    }
};

// ═══════════════════════════════════════════════════════
// ANALYTICS PAGE
// ═══════════════════════════════════════════════════════
const AnalyticsPage = {
    fleetChart: null,
    donutChart: null,

    refresh() {
        this.renderStats();
        this.renderStatusBreakdown();
        this.renderRiskDistribution();
        this.renderFleetChart();
        this.renderDonut();
        this.renderRouteHistory();
        this.renderPredictions();
    },

    renderStats() {
        const k = DataStore.kpis;
        const avgRisk = DataStore.vehicles.filter(v => v.status !== 'delivered').length > 0
            ? Math.round(DataStore.vehicles.filter(v => v.status !== 'delivered').reduce((s, v) => s + v.risk_score, 0) / DataStore.vehicles.filter(v => v.status !== 'delivered').length)
            : 0;
        const el = id => document.getElementById(id);
        if (el('analytics-total')) el('analytics-total').textContent = k.totalShipments;
        if (el('analytics-risk')) { el('analytics-risk').textContent = avgRisk; el('analytics-risk').className = `stat-value ${avgRisk > 60 ? 'red' : avgRisk > 35 ? 'amber' : 'green'}`; }
        if (el('analytics-delayed')) el('analytics-delayed').textContent = k.delayed;
        if (el('analytics-disruptions')) el('analytics-disruptions').textContent = DisruptionsPage.disruptions.filter(d => d.active).length;
    },

    renderStatusBreakdown() {
        renderStatusBars('analytics-status-breakdown');
    },

    renderRiskDistribution() {
        renderRiskBars('analytics-risk-distribution');
    },

    renderFleetChart() {
        const canvas = document.getElementById('analytics-fleet-chart');
        if (!canvas) return;
        if (this.fleetChart) { this.fleetChart.destroy(); this.fleetChart = null; }
        const labels = ['00:00', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', 'Now'];
        const transit = [12, 10, 8, 15, 18, 20, 16, 14, DataStore.kpis.inTransit || 12];
        const delayed = [1, 2, 1, 3, 4, 3, 2, 3, DataStore.kpis.delayed || 2];
        this.fleetChart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: { labels, datasets: [
                { label: 'In Transit', data: transit, borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,0.08)', fill: true, tension: 0.4, pointRadius: 3 },
                { label: 'Delayed', data: delayed, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.08)', fill: true, tension: 0.4, pointRadius: 3 }
            ]},
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: 'rgba(255,255,255,0.5)', font: { size: 11 } } } }, scales: { x: { ticks: { color: 'rgba(255,255,255,0.3)' }, grid: { color: 'rgba(255,255,255,0.04)' } }, y: { ticks: { color: 'rgba(255,255,255,0.3)' }, grid: { color: 'rgba(255,255,255,0.04)' } } } }
        });
    },

    renderDonut() {
        const canvas = document.getElementById('analytics-donut');
        if (!canvas) return;
        if (this.donutChart) { this.donutChart.destroy(); this.donutChart = null; }
        const k = DataStore.kpis;
        this.donutChart = new Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: { labels: ['Delivered', 'In Transit', 'Delayed', 'At Risk'], datasets: [{ data: [k.delivered || 3, k.inTransit || 12, k.delayed || 2, k.atRisk || 2], backgroundColor: ['#22c55e', '#3b82f6', '#ef4444', '#f59e0b'], borderWidth: 0 }] },
            options: { cutout: '65%', plugins: { legend: { position: 'bottom', labels: { color: 'rgba(255,255,255,0.5)', font: { size: 10 } } } } }
        });
    },

    renderRouteHistory() {
        const el = document.getElementById('route-history');
        if (!el) return;
        const entries = DataStore.vehicles.slice(0, 8).map(v => ({
            id: v.id, route: `${v.origin.name} → ${v.destination.name}`,
            riskBefore: Math.min(100, Math.round(v.risk_score + 15)),
            riskAfter: Math.round(v.risk_score),
            savedMin: 5 + Math.floor(Math.random() * 15), status: 'optimized'
        }));
        const header = '<div class="rh-row header"><span>Vehicle</span><span>Route</span><span>Risk Before</span><span>Risk After</span><span>Saved</span><span>Status</span></div>';
        el.innerHTML = header + entries.map(e => `
            <div class="rh-row">
                <span style="color:var(--accent-cyan);font-weight:700;font-family:var(--font-mono)">${e.id}</span>
                <span style="color:var(--text-muted);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.route}</span>
                <span style="color:${e.riskBefore > 60 ? 'var(--accent-red)' : 'var(--accent-amber)'}">${e.riskBefore}%</span>
                <span style="color:${e.riskAfter > 60 ? 'var(--accent-red)' : e.riskAfter > 35 ? 'var(--accent-amber)' : 'var(--accent-green)'}">${e.riskAfter}%</span>
                <span style="color:var(--accent-green)">-${e.savedMin}m</span>
                <span class="status-badge resolved" style="font-size:9px;padding:2px 8px">OPTIMIZED</span>
            </div>
        `).join('');
    },

    renderPredictions() {
        const el = document.getElementById('ai-predictions-list');
        if (!el) return;
        const highRisk = DataStore.vehicles.filter(v => v.status !== 'delivered' && v.risk_score > 30).sort((a, b) => b.risk_score - a.risk_score).slice(0, 6);
        if (!highRisk.length) { el.innerHTML = '<div class="ai-pred-placeholder">All vehicles operating normally ✅</div>'; return; }
        el.innerHTML = highRisk.map(v => `
            <div class="ai-vehicle-result" style="margin-bottom:6px">
                <span class="ai-veh-id">${v.id}</span>
                <span style="flex:1;font-size:11px;color:var(--text-muted)">${v.destination.name}</span>
                <span class="ai-veh-risk" style="color:${v.risk_score > 60 ? 'var(--accent-red)' : v.risk_score > 35 ? 'var(--accent-amber)' : 'var(--accent-green)'}">${Math.round(v.risk_score)}%</span>
                <span class="ai-veh-delay">${v.delay_minutes > 0 ? '+' + v.delay_minutes + 'm' : '✓'}</span>
            </div>
        `).join('');
    }
};

// ═══════════════════════════════════════════════════════
// SETTINGS PAGE
// ═══════════════════════════════════════════════════════
const SettingsPage = {
    refresh() {
        const badge = document.getElementById('settings-mcp-badge');
        if (badge) {
            const connected = MCPClient.isConnected;
            badge.textContent = connected ? 'Connected' : 'Disconnected';
            badge.className = `status-badge ${connected ? 'connected' : 'disconnected'}`;
        }
    }
};

// ═══════════════════════════════════════════════════════
// SHARED RENDER HELPERS
// ═══════════════════════════════════════════════════════
function renderStatusBars(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const v = DataStore.vehicles;
    const total = v.length || 1;
    const statuses = [
        { label: 'Pending', dot: '#a1a1aa', count: 0, color: '#a1a1aa' },
        { label: 'In Transit', dot: '#22c55e', count: v.filter(x => x.status === 'in_transit').length, color: '#22c55e' },
        { label: 'Delayed', dot: '#ef4444', count: v.filter(x => x.status === 'delayed').length, color: '#ef4444' },
        { label: 'Delivered', dot: '#3b82f6', count: v.filter(x => x.status === 'delivered').length, color: '#3b82f6' },
    ];
    el.innerHTML = statuses.map(s => `
        <div class="status-bar-row">
            <div class="status-bar-label"><div class="dot" style="background:${s.dot}"></div>${s.label}</div>
            <div class="status-bar-track"><div class="status-bar-fill" style="width:${(s.count / total) * 100}%;background:${s.color}"></div></div>
            <div class="status-bar-count">${s.count}</div>
        </div>
    `).join('');
}

function renderRiskBars(containerId) {
    const el = document.getElementById(containerId);
    if (!el) return;
    const v = DataStore.vehicles;
    const total = v.length || 1;
    const risks = [
        { label: 'Low Risk (0-30)', dot: '#22c55e', count: v.filter(x => x.risk_score < 30).length, color: '#22c55e' },
        { label: 'Medium Risk (31-70)', dot: '#f59e0b', count: v.filter(x => x.risk_score >= 30 && x.risk_score < 70).length, color: '#f59e0b' },
        { label: 'High Risk (71-100)', dot: '#ef4444', count: v.filter(x => x.risk_score >= 70).length, color: '#ef4444' },
    ];
    el.innerHTML = risks.map(r => `
        <div class="status-bar-row">
            <div class="status-bar-label" style="width:140px"><div class="dot" style="background:${r.dot}"></div>${r.label}</div>
            <div class="status-bar-track"><div class="status-bar-fill" style="width:${(r.count / total) * 100}%;background:${r.color}"></div></div>
            <div class="status-bar-count">${r.count}</div>
        </div>
    `).join('');
}
