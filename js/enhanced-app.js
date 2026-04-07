// ════════════════════════════════════════════════════════
// BLAST ENHANCED APP v2 — bulletproof edition
// All DOM access null-guarded, AppController methods safe
// ════════════════════════════════════════════════════════

// ── View Switcher ──────────────────────────────────────
function switchView(view) {
    document.querySelectorAll('.nav-tab').forEach(t =>
        t.classList.toggle('active', t.dataset.view === view));
    const dash = document.getElementById('view-dashboard');
    const anal = document.getElementById('view-analytics');
    if (dash) dash.style.display = view === 'dashboard' ? 'grid'  : 'none';
    if (anal) anal.style.display = view === 'analytics' ? 'block' : 'none';
    if (view === 'analytics') AnalyticsController.refresh();
}

// ── Crowd Report Modal ─────────────────────────────────
function submitCrowdReport() {
    const m = document.getElementById('crowd-modal');
    if (m) m.style.display = 'flex';
}
function closeCrowdModal(e) {
    const m = document.getElementById('crowd-modal');
    if (m && (!e || e.target === m)) m.style.display = 'none';
}
function submitReport() {
    const type = document.getElementById('crowd-type')?.value || 'roadwork';
    const loc  = document.getElementById('crowd-location')?.value || 'Unknown location';
    const sev  = document.querySelector('input[name="severity"]:checked')?.value || 'medium';

    const emoji = { roadwork:'🚧', accident:'🚨', flooding:'🌊', traffic:'🚗', closure:'🛑' };
    const label = { roadwork:'Road Work', accident:'Accident', flooding:'Flooding', traffic:'Heavy Traffic', closure:'Road Closure' };

    const list = document.getElementById('crowd-reports');
    if (list) {
        const item = document.createElement('div');
        item.className = 'crowd-report-item';
        item.innerHTML = `
            <span class="cr-icon">${emoji[type] || '📍'}</span>
            <span class="cr-text">${label[type]} at ${loc}</span>
            <span class="cr-time">just now</span>
        `;
        list.insertBefore(item, list.firstChild);
        if (list.children.length > 5) list.lastChild?.remove();
    }

    if (MCPClient.isConnected) {
        MCPClient.applyCrowdIntelligence(
            DataStore.sim.trafficLevel / 3,
            sev === 'high' ? 0.8 : sev === 'medium' ? 0.5 : 0.3
        ).then(result => {
            if (result) {
                DataStore.vehicles
                    .filter(v => v.status !== 'delivered')
                    .forEach(v => { v.risk_score = Math.min(100, v.risk_score + (sev === 'high' ? 8 : 4)); });
            }
            showEnhancedToast('🗣️ Crowd report submitted — AI adjusting risk scores', 'info');
        });
    } else {
        showEnhancedToast('📍 Report submitted (local sim mode)', 'info');
    }
    closeCrowdModal();
}

// ── Route Optimization History ─────────────────────────
const RouteHistory = {
    entries: [],
    add(vehicle, riskBefore, riskAfter, savedMin) {
        this.entries.unshift({
            id: vehicle.id,
            route: `${vehicle.origin.name} → ${vehicle.destination.name}`,
            riskBefore, riskAfter,
            savedMin: Math.max(0, Math.round(savedMin || 0)),
            status: riskAfter < riskBefore ? 'optimized' : 'unchanged',
        });
        if (this.entries.length > 10) this.entries.pop();
    }
};

// ── Analytics Controller ───────────────────────────────
const AnalyticsController = {
    fleetChart: null,
    riskGauge:  null,
    donutChart: null,

    refresh() {
        this.renderRouteHistory();
        this.renderKpiSummary();
        this.renderAIPredictions();
        this.renderFleetChart();
        this.renderRiskGauge();
        this.renderDonut();
    },

    renderRouteHistory() {
        const el = document.getElementById('route-history');
        if (!el) return;
        const entries = RouteHistory.entries.length > 0
            ? RouteHistory.entries
            : (AppController._getDefaultRouteHistory ? AppController._getDefaultRouteHistory() : []);

        const headerHTML = '<div class="rh-row header"><span>Vehicle</span><span>Route</span><span>Risk Before</span><span>Risk After</span><span>Saved</span><span>Status</span></div>';
        el.innerHTML = headerHTML + entries.map(e => `
            <div class="rh-row">
                <span style="color:var(--accent-cyan);font-weight:700;font-family:monospace">${e.id}</span>
                <span style="color:var(--text-secondary);font-size:0.65rem">${e.route}</span>
                <span style="color:${e.riskBefore > 60 ? 'var(--accent-red)' : e.riskBefore > 35 ? 'var(--accent-amber)' : 'var(--accent-green)'}">${Math.round(e.riskBefore)}%</span>
                <span style="color:${e.riskAfter  > 60 ? 'var(--accent-red)' : e.riskAfter  > 35 ? 'var(--accent-amber)' : 'var(--accent-green)'}">${Math.round(e.riskAfter)}%</span>
                <span style="color:var(--accent-green)">-${e.savedMin}m</span>
                <span style="font-size:0.6rem;font-weight:700;padding:2px 8px;border-radius:4px;background:${e.status==='optimized'?'rgba(6,214,160,0.15)':'rgba(74,84,120,0.3)'};color:${e.status==='optimized'?'var(--accent-green)':'var(--text-muted)'}">${e.status.toUpperCase()}</span>
            </div>
        `).join('');
    },

    renderKpiSummary() {
        const el = document.getElementById('kpi-summary-list');
        if (!el) return;
        const k = DataStore.kpis;
        const items = [
            { label: 'Total Shipments',  val: k.totalShipments,   color: 'var(--accent-cyan)'   },
            { label: 'In Transit',       val: k.inTransit,        color: 'var(--accent-green)'  },
            { label: 'Delayed',          val: k.delayed,          color: 'var(--accent-red)'    },
            { label: 'At Risk',          val: k.atRisk,           color: 'var(--accent-amber)'  },
            { label: 'On-Time Rate',     val: k.onTimeRate + '%', color: 'var(--accent-green)'  },
            { label: 'Avg Speed',        val: k.avgSpeed + ' km/h', color: 'var(--accent-purple)'},
            { label: 'Avg Fuel',         val: k.avgFuel + '%',    color: 'var(--accent-blue)'   },
            { label: 'Delivered Today',  val: k.delivered,        color: 'var(--text-secondary)'},
        ];
        el.innerHTML = items.map(i => `
            <div class="kpi-summary-item">
                <span class="kpi-sum-label">${i.label}</span>
                <span class="kpi-sum-value" style="color:${i.color}">${i.val}</span>
            </div>
        `).join('');
    },

    renderAIPredictions() {
        const el = document.getElementById('ai-predictions-list');
        if (!el) return;
        const highRisk = DataStore.vehicles
            .filter(v => v.status !== 'delivered' && v.risk_score > 30)
            .sort((a, b) => b.risk_score - a.risk_score)
            .slice(0, 6);

        if (!highRisk.length) {
            el.innerHTML = '<div class="ai-pred-placeholder">All vehicles operating normally ✅</div>';
            return;
        }
        el.innerHTML = highRisk.map(v => `
            <div class="ai-vehicle-result" style="margin-bottom:5px">
                <span class="ai-veh-id">${v.id}</span>
                <span style="flex:1;font-size:0.62rem;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${v.destination.name}</span>
                <span class="ai-veh-risk" style="color:${v.risk_score>60?'var(--accent-red)':v.risk_score>35?'var(--accent-amber)':'var(--accent-green)'};margin-left:8px">
                    ${Math.round(v.risk_score)}%
                </span>
                <span class="ai-veh-delay" style="margin-left:8px">
                    ${v.delay_minutes > 0 ? '+' + v.delay_minutes + 'm' : '✓'}
                </span>
            </div>
        `).join('');
    },

    renderFleetChart() {
        const canvas = document.getElementById('analytics-fleet-chart');
        if (!canvas) return;
        if (this.fleetChart) { this.fleetChart.destroy(); this.fleetChart = null; }
        const labels = ['00:00','03:00','06:00','09:00','12:00','15:00','18:00','21:00','Now'];
        const transit = [12, 10, 8, 15, 18, 20, 16, 14, DataStore.kpis.inTransit || 12];
        const delayed = [1,  2,  1,  3,  4,  3,  2,  3,  DataStore.kpis.delayed  || 2];

        this.fleetChart = new Chart(canvas.getContext('2d'), {
            type: 'line',
            data: { labels, datasets: [
                { label:'In Transit', data:transit, borderColor:'#06d6a0', backgroundColor:'rgba(6,214,160,0.08)', fill:true, tension:0.4, pointRadius:3, pointBackgroundColor:'#06d6a0' },
                { label:'Delayed',    data:delayed, borderColor:'#ef4444', backgroundColor:'rgba(239,68,68,0.08)',  fill:true, tension:0.4, pointRadius:3, pointBackgroundColor:'#ef4444' }
            ]},
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { labels: { color:'rgba(240,244,255,0.7)', font:{size:11}, boxWidth:12 } } },
                scales: {
                    x: { ticks:{ color:'rgba(255,255,255,0.3)', font:{size:10} }, grid:{ color:'rgba(255,255,255,0.04)' } },
                    y: { ticks:{ color:'rgba(255,255,255,0.3)', font:{size:10} }, grid:{ color:'rgba(255,255,255,0.04)' } }
                }
            }
        });
    },

    renderRiskGauge() {
        const canvas = document.getElementById('analytics-risk-gauge');
        if (!canvas) return;
        if (this.riskGauge) { this.riskGauge.destroy(); this.riskGauge = null; }

        const active = DataStore.vehicles.filter(v => v.status !== 'delivered');
        const avgRisk = active.length ? active.reduce((s, v) => s + v.risk_score, 0) / active.length : 0;

        const valEl = document.getElementById('analytics-risk-val');
        if (valEl) {
            valEl.textContent = Math.round(avgRisk) + '%';
            valEl.style.color = avgRisk > 60 ? 'var(--accent-red)' : avgRisk > 35 ? 'var(--accent-amber)' : 'var(--accent-green)';
        }
        const color = avgRisk > 60 ? '#ef4444' : avgRisk > 35 ? '#fbbf24' : '#06d6a0';
        this.riskGauge = new Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: { datasets: [{ data:[avgRisk, 100-avgRisk], backgroundColor:[color,'rgba(255,255,255,0.05)'], borderWidth:0, circumference:270, rotation:225 }] },
            options: { cutout:'78%', plugins:{ legend:{display:false}, tooltip:{enabled:false} } }
        });
    },

    renderDonut() {
        const canvas = document.getElementById('analytics-donut');
        if (!canvas) return;
        if (this.donutChart) { this.donutChart.destroy(); this.donutChart = null; }
        const k = DataStore.kpis;
        this.donutChart = new Chart(canvas.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Delivered','In Transit','Delayed','At Risk'],
                datasets: [{ data:[k.delivered||3, k.inTransit||12, k.delayed||2, k.atRisk||2], backgroundColor:['#06d6a0','#3b82f6','#ef4444','#fbbf24'], borderWidth:0, hoverOffset:6 }]
            },
            options: { cutout:'65%', plugins:{ legend:{ position:'bottom', labels:{ color:'rgba(255,255,255,0.5)', font:{size:10}, boxWidth:10, padding:8 } } } }
        });
    }
};

// ── Extend AppController with new methods ──────────────
document.addEventListener('DOMContentLoaded', () => {
    // Default route history for analytics tab
    AppController._getDefaultRouteHistory = function() {
        return DataStore.vehicles.slice(0, 8).map(v => ({
            id: v.id,
            route: `${v.origin.name} → ${v.destination.name}`,
            riskBefore: Math.min(100, v.risk_score + 15),
            riskAfter:  v.risk_score,
            savedMin:   5 + Math.floor(Math.random() * 15),
            status: 'optimized'
        }));
    };

    // Per-vehicle AI run
    AppController.runAIForSelected = async function() {
        const idEl = document.getElementById('detail-vehicle-id');
        const panelId = idEl?.textContent?.trim();
        if (!panelId) return;
        const v = DataStore.vehicles.find(x => x.id === panelId);
        if (!v) return;

        const btn       = document.getElementById('vehicle-ai-btn');
        const resultEl  = document.getElementById('vehicle-ai-result');
        if (btn)      { btn.classList.add('loading'); btn.innerHTML = '<span class="spinner"></span> Analyzing…'; }
        if (resultEl) resultEl.innerHTML = '<div class="ai-result-placeholder">Contacting Leapter MCP engine…</div>';

        try {
            if (!MCPClient.isConnected) {
                if (resultEl) resultEl.innerHTML = '<div class="ai-result-placeholder">⚠️ AI engine offline — using local simulation.</div>';
                return;
            }

            const result = await MCPClient.optimizeVehicle(v);

            if (!result) {
                if (resultEl) resultEl.innerHTML = '<div class="ai-result-placeholder">No response from AI engine. Try again.</div>';
                return;
            }

            const delay = result.predictedDelay !== undefined ? Math.round(result.predictedDelay) : (v.delay_minutes || 0);
            const risk  = result.riskPercent     !== undefined ? Math.min(100, Math.round(result.riskPercent / 5))  : v.risk_score;
            const cost  = result.edgeCost        !== undefined ? Number(result.edgeCost).toFixed(2)                  : '—';

            if (resultEl) resultEl.innerHTML = `
                <div class="ai-result-row">
                    <span class="ai-result-key">AI Risk Score</span>
                    <span class="ai-result-val" style="color:${risk>60?'var(--accent-red)':risk>35?'var(--accent-amber)':'var(--accent-green)'}">${risk}%</span>
                </div>
                <div class="ai-result-row">
                    <span class="ai-result-key">Predicted Delay</span>
                    <span class="ai-result-val" style="color:var(--accent-amber)">${delay > 0 ? delay + ' min' : 'On time ✓'}</span>
                </div>
                <div class="ai-result-row">
                    <span class="ai-result-key">Edge Cost</span>
                    <span class="ai-result-val">${cost}</span>
                </div>
                <div class="ai-result-row">
                    <span class="ai-result-key">Model</span>
                    <span class="ai-result-val" style="color:var(--accent-green)">Leapter MCP ✓</span>
                </div>
            `;

            // Write back to vehicle
            v.risk_score    = risk;
            v.delay_minutes = Math.max(0, delay);

            // Update panel display
            const riskNumEl = document.getElementById('detail-risk-num');
            const delayEl   = document.getElementById('detail-delay');
            if (riskNumEl) { riskNumEl.textContent = risk; riskNumEl.style.color = risk>60?'#ef4444':risk>35?'#fbbf24':'#06d6a0'; }
            if (AppController.updateRiskGauge) AppController.updateRiskGauge(risk);
            if (delayEl)   delayEl.textContent = delay > 0 ? '+' + delay + ' min' : 'On time';

            RouteHistory.add(v, v.risk_score + 10, risk, Math.max(0, (v.delay_minutes || 0) - delay));
            showEnhancedToast(`🤖 AI analysis complete for ${v.id}`, 'info');

        } catch (err) {
            console.error('[AI] runAIForSelected error:', err);
            if (resultEl) resultEl.innerHTML = '<div class="ai-result-placeholder">Error contacting AI engine.</div>';
        } finally {
            if (btn) { btn.classList.remove('loading'); btn.innerHTML = '🤖 Run AI Analysis'; }
        }
    };

    // Switch Route
    AppController.switchRoute = function() {
        const idEl    = document.getElementById('detail-vehicle-id');
        const panelId = idEl?.textContent?.trim();
        if (!panelId) return;
        const v = DataStore.vehicles.find(x => x.id === panelId);
        if (!v) return;

        const oldRisk      = v.risk_score;
        v.risk_score       = Math.max(5, Math.round(v.risk_score * 0.65));
        v.delay_minutes    = Math.max(0, (v.delay_minutes || 0) - 8);

        // Push alert
        DataStore.alerts.unshift({
            id: `ALT-ROUTE-${Date.now()}`,
            type: 'route_change', severity: 'info',
            title: `🔀 Route Switched: ${v.id}`,
            message: `AI rerouted ${v.driver}'s delivery to ${v.destination.name}. Risk: ${Math.round(oldRisk)}% → ${v.risk_score}%.`,
            vehicle_id: v.id, created_at: new Date().toISOString(), acknowledged: false
        });
        AlertsModule.render(DataStore.alerts);

        RouteHistory.add(v, oldRisk, v.risk_score, 8);

        // Regenerate route
        DataStore.routes.set(v.id, generateRoute(v.origin, v.destination));
        MapModule.updateRoutes(DataStore.vehicles, DataStore.routes);

        // Refresh sidebar + chips
        if (AppController.renderVehicleList) AppController.renderVehicleList();
        if (AppController.updateMapChips)    AppController.updateMapChips();

        // Refresh panel
        const riskNumEl = document.getElementById('detail-risk-num');
        const delayEl   = document.getElementById('detail-delay');
        if (riskNumEl) { riskNumEl.textContent = v.risk_score; riskNumEl.style.color = v.risk_score>60?'#ef4444':v.risk_score>35?'#fbbf24':'#06d6a0'; }
        if (AppController.updateRiskGauge) AppController.updateRiskGauge(v.risk_score);
        if (delayEl)   delayEl.textContent = v.delay_minutes > 0 ? '+' + v.delay_minutes + ' min' : 'On time';

        showEnhancedToast(`✅ ${v.id} rerouted — risk ↓${Math.round(oldRisk - v.risk_score)}pts`, 'info');
    };

    // Wire weather overlay
    document.querySelectorAll('.sim-weather-btn').forEach(btn => {
        btn.addEventListener('click', () => WeatherOverlay.update(btn.dataset.weather));
    });

    // Ensure dashboard view is default
    const dash = document.getElementById('view-dashboard');
    const anal = document.getElementById('view-analytics');
    if (dash) dash.style.display = 'grid';
    if (anal) anal.style.display = 'none';
});

// ── Enhanced Toast ─────────────────────────────────────
function showEnhancedToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const icons  = { info:'🤖', warning:'⚠️', success:'✅', error:'🔴' };
    const colors = { info:'rgba(0,240,255,0.15)', warning:'rgba(251,191,36,0.15)', success:'rgba(6,214,160,0.15)', error:'rgba(239,68,68,0.2)' };
    const toast  = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
        <div class="toast-icon" style="background:${colors[type]||colors.info}">${icons[type]||'ℹ️'}</div>
        <div style="font-weight:600;font-size:0.78rem;line-height:1.4">${msg}</div>
    `;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('toast-out');
        setTimeout(() => toast.remove(), 350);
    }, 3500);
}

// ── Weather Overlay ────────────────────────────────────
const WeatherOverlay = {
    icons:  { clear:'☀️', rain:'🌧️', storm:'⛈️', fog:'🌫️' },
    labels: { clear:'Clear', rain:'Heavy Rain', storm:'Severe Storm', fog:'Dense Fog' },
    update(weather) {
        const el      = document.getElementById('weather-overlay');
        const content = document.getElementById('weather-content');
        if (!el || !content) return;
        if (weather === 'clear') { el.style.display = 'none'; return; }
        content.textContent = `${this.icons[weather]||'🌤️'} ${this.labels[weather]||weather}`;
        el.style.display = 'block';
    }
};
