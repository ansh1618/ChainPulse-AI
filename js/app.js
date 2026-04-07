// ════════════════════════════════════════════════════════
// APP CONTROLLER — Simplified single-page dashboard
// ════════════════════════════════════════════════════════

// Global helpers
function toggleAlerts() {
    const panel = document.getElementById('alerts-panel');
    if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'end' });
}

function showToast(msg, type = 'info') {
    const c = document.getElementById('toast-container');
    if (!c) return;
    const icons = { info: '🤖', warning: '⚠️', success: '✅', error: '🔴' };
    const colors = { info: 'rgba(0,200,255,0.12)', warning: 'rgba(251,191,36,0.12)', success: 'rgba(34,197,94,0.12)', error: 'rgba(239,68,68,0.15)' };
    const t = document.createElement('div');
    t.className = 'toast';
    t.innerHTML = `<div class="toast-icon" style="background:${colors[type]||colors.info}">${icons[type]||'ℹ️'}</div><div style="font-weight:600;font-size:0.78rem">${msg}</div>`;
    c.appendChild(t);
    setTimeout(() => { t.classList.add('toast-out'); setTimeout(() => t.remove(), 350); }, 3500);
}

const AppController = (() => {
    let tickInterval, updateInterval, clockInterval;

    async function init() {
        DataStore.init();
        MapModule.init();
        ChartsModule.init();
        AlertsModule.init();
        SimulationModule.init();

        render();
        renderVehicleList();
        updateKPIs();

        tickInterval = setInterval(() => DataStore.tick(), 3000);
        updateInterval = setInterval(() => { render(); renderVehicleList(); updateKPIs(); }, 3000);

        updateClock();
        clockInterval = setInterval(updateClock, 1000);

        console.log('%c[ChainPulse] Control Tower ready', 'color:#3b82f6;font-weight:bold');

        const mcpOk = await MCPClient.initialize();
        if (mcpOk) {
            console.log('%c[ChainPulse] MCP AI Engine connected ✓', 'color:#22c55e;font-weight:bold');
            setTimeout(() => SimulationModule.triggerAIAnalysis(), 2000);
        } else {
            console.warn('[ChainPulse] MCP offline — local simulation mode');
        }
    }

    function render() {
        MapModule.updateVehicles(DataStore.vehicles);
        MapModule.updateRoutes(DataStore.vehicles, DataStore.routes);
        ChartsModule.update(DataStore.kpis, DataStore.vehicles);
        AlertsModule.render(DataStore.alerts);
        updateMapChips();
    }

    function updateKPIs() {
        const k = DataStore.kpis;
        const el = id => document.getElementById(id);
        if (el('kpi-active')) el('kpi-active').textContent = k.activeVehicles;
        if (el('kpi-active-sub')) el('kpi-active-sub').textContent = `${k.inTransit} on time`;
        if (el('kpi-delayed')) el('kpi-delayed').textContent = k.delayed;
        if (el('kpi-delay-sub')) el('kpi-delay-sub').textContent = `${k.avgDelay} min avg delay`;
        if (el('kpi-risk')) el('kpi-risk').textContent = k.atRisk;
        const active = DataStore.vehicles.filter(v => v.status !== 'delivered');
        const avgRisk = active.length ? Math.round(active.reduce((s, v) => s + v.risk_score, 0) / active.length) : 0;
        if (el('kpi-risk-sub')) el('kpi-risk-sub').textContent = `avg risk ${avgRisk}%`;
        if (el('kpi-delivered')) el('kpi-delivered').textContent = k.delivered;
        if (el('kpi-ontime-sub')) el('kpi-ontime-sub').textContent = `${k.onTimeRate}% on-time rate`;
        if (el('fleet-count')) el('fleet-count').textContent = DataStore.vehicles.length;
        // Alert badge
        const unack = DataStore.alerts.filter(a => !a.acknowledged).length;
        if (el('alert-badge')) { el('alert-badge').textContent = unack; }
        if (el('alert-count')) { el('alert-count').textContent = unack; }
    }

    function renderVehicleList() {
        const list = document.getElementById('vehicle-list');
        if (!list) return;
        const sorted = [...DataStore.vehicles].sort((a, b) => {
            const order = { delayed: 0, at_risk: 1, in_transit: 2, delivered: 3 };
            return (order[a.status] || 3) - (order[b.status] || 3);
        });
        list.innerHTML = sorted.map(v => {
            const eta = new Date(v.eta);
            const etaStr = v.status === 'delivered' ? 'Done' : eta.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            return `<div class="vehicle-item" data-id="${v.id}" onclick="AppController.showVehicleDetail('${v.id}')">
                <div class="vehicle-status-dot ${v.status.replace('_', '-')}"></div>
                <div class="vehicle-info">
                    <div class="vehicle-name">${v.id} · ${v.driver}</div>
                    <div class="vehicle-meta"><span>${v.destination.name}</span><span>${v.speed} km/h</span></div>
                </div>
                <div class="vehicle-eta">${etaStr}</div>
            </div>`;
        }).join('');
    }

    function showVehicleDetail(vehicleId) {
        const v = DataStore.vehicles.find(x => x.id === vehicleId);
        if (!v) return;
        const panel = document.getElementById('vehicle-detail-panel');
        if (!panel) return;

        document.getElementById('detail-vehicle-id').textContent = v.id;
        document.getElementById('detail-driver').textContent = v.driver;
        document.getElementById('detail-vehicle-type').textContent = v.name;
        document.getElementById('detail-destination').textContent = v.destination.name;
        document.getElementById('detail-origin').textContent = v.origin.name;
        document.getElementById('detail-speed').textContent = v.speed + ' km/h';
        document.getElementById('detail-fuel').textContent = v.fuel_level + '%';
        document.getElementById('detail-capacity').textContent = v.capacity_used + '%';
        document.getElementById('detail-delay').textContent = v.delay_minutes > 0 ? '⏱ +' + v.delay_minutes + ' min late' : '✅ On time';
        document.getElementById('detail-risk-num').textContent = Math.round(v.risk_score);

        const eta = new Date(v.eta);
        document.getElementById('detail-eta').textContent = eta.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

        const statusEl = document.getElementById('detail-status');
        statusEl.textContent = v.status.replace('_', ' ');
        statusEl.className = `status-pill ${v.status.replace('_', '-')}`;

        const riskNum = document.getElementById('detail-risk-num');
        riskNum.style.color = v.risk_score > 60 ? '#ef4444' : v.risk_score > 35 ? '#f59e0b' : '#22c55e';
        updateRiskGauge(v.risk_score);

        document.getElementById('vehicle-ai-result').innerHTML = '';
        panel.classList.add('open');
        MapModule.focusVehicle(vehicleId);
        document.querySelectorAll('.vehicle-item').forEach(el => el.classList.toggle('active', el.dataset.id === vehicleId));
    }

    function updateRiskGauge(score) {
        const circle = document.getElementById('risk-gauge-circle');
        if (!circle) return;
        const circumference = 2 * Math.PI * 42;
        const offset = circumference - (score / 100) * circumference;
        circle.style.strokeDasharray = circumference;
        circle.style.strokeDashoffset = offset;
        circle.style.stroke = score > 60 ? '#ef4444' : score > 35 ? '#f59e0b' : '#22c55e';
    }

    function closeVehicleDetail() {
        const panel = document.getElementById('vehicle-detail-panel');
        if (panel) panel.classList.remove('open');
        MapModule.resetView();
        document.querySelectorAll('.vehicle-item').forEach(el => el.classList.remove('active'));
    }

    function switchRoute() {
        const idEl = document.getElementById('detail-vehicle-id');
        const panelId = idEl?.textContent?.trim();
        if (!panelId) return;
        const v = DataStore.vehicles.find(x => x.id === panelId);
        if (!v) return;

        const oldRisk = v.risk_score;
        v.risk_score = Math.max(5, Math.round(v.risk_score * 0.6));
        v.delay_minutes = Math.max(0, (v.delay_minutes || 0) - 10);
        if (v.status === 'delayed' && v.risk_score < 50) v.status = 'at_risk';
        if (v.status === 'at_risk' && v.risk_score < 30) v.status = 'in_transit';

        DataStore.alerts.unshift({
            id: `ALT-ROUTE-${Date.now()}`, type: 'route_change', severity: 'info',
            title: `🔀 Rerouted: ${v.id}`,
            message: `Risk: ${Math.round(oldRisk)}% → ${v.risk_score}%. Saved ${Math.round(oldRisk - v.risk_score)}pts.`,
            vehicle_id: v.id, created_at: new Date().toISOString(), acknowledged: false
        });
        DataStore.routes.set(v.id, generateRoute(v.origin, v.destination));

        document.getElementById('detail-risk-num').textContent = v.risk_score;
        document.getElementById('detail-risk-num').style.color = v.risk_score > 60 ? '#ef4444' : v.risk_score > 35 ? '#f59e0b' : '#22c55e';
        updateRiskGauge(v.risk_score);
        document.getElementById('detail-delay').textContent = v.delay_minutes > 0 ? '⏱ +' + v.delay_minutes + ' min late' : '✅ On time';

        render(); renderVehicleList(); updateKPIs();
        showToast(`✅ ${v.id} rerouted — risk ↓${Math.round(oldRisk - v.risk_score)}pts`, 'success');
    }

    async function runAIForSelected() {
        const panelId = document.getElementById('detail-vehicle-id')?.textContent?.trim();
        if (!panelId) return;
        const v = DataStore.vehicles.find(x => x.id === panelId);
        if (!v) return;

        const resultEl = document.getElementById('vehicle-ai-result');
        resultEl.innerHTML = '<div class="ai-result-placeholder">Contacting Leapter MCP…</div>';

        if (!MCPClient.isConnected) {
            resultEl.innerHTML = '<div class="ai-result-placeholder">⚠️ AI offline — use local simulation</div>';
            return;
        }
        try {
            const result = await MCPClient.optimizeVehicle(v);
            if (!result) { resultEl.innerHTML = '<div class="ai-result-placeholder">No response — try again</div>'; return; }

            const delay = result.predictedDelay !== undefined ? Math.round(result.predictedDelay) : v.delay_minutes;
            const risk = result.riskPercent !== undefined ? Math.min(100, Math.round(result.riskPercent / 5)) : Math.round(v.risk_score);
            const cost = result.edgeCost !== undefined ? Number(result.edgeCost).toFixed(2) : '—';

            resultEl.innerHTML = `
                <div class="ai-result-row"><span class="ai-result-key">AI Risk</span><span class="ai-result-val" style="color:${risk>60?'var(--red)':risk>35?'var(--amber)':'var(--green)'}">${risk}%</span></div>
                <div class="ai-result-row"><span class="ai-result-key">Predicted Delay</span><span class="ai-result-val">${delay>0?delay+' min':'On time ✓'}</span></div>
                <div class="ai-result-row"><span class="ai-result-key">Edge Cost</span><span class="ai-result-val">${cost}</span></div>
                <div class="ai-result-row"><span class="ai-result-key">Source</span><span class="ai-result-val" style="color:var(--green)">Leapter MCP ✓</span></div>
            `;
            v.risk_score = risk; v.delay_minutes = Math.max(0, delay);
            document.getElementById('detail-risk-num').textContent = risk;
            document.getElementById('detail-risk-num').style.color = risk > 60 ? '#ef4444' : risk > 35 ? '#f59e0b' : '#22c55e';
            updateRiskGauge(risk);
            showToast(`🤖 AI analysis done for ${v.id}`, 'info');
        } catch (err) {
            resultEl.innerHTML = '<div class="ai-result-placeholder">Error contacting AI</div>';
        }
    }

    async function runBatchAI() {
        showToast('🤖 Running batch AI scan…', 'info');
        await SimulationModule.triggerAIAnalysis();
    }

    function updateClock() {
        const el = document.getElementById('topbar-clock');
        if (el) el.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    }

    function updateMapChips() {
        const counts = { transit: 0, delayed: 0, risk: 0, done: 0 };
        DataStore.vehicles.forEach(v => {
            if (v.status === 'in_transit') counts.transit++;
            else if (v.status === 'delayed') counts.delayed++;
            else if (v.status === 'at_risk') counts.risk++;
            else counts.done++;
        });
        const el = document.getElementById('map-chips');
        if (el) el.innerHTML = `
            <div class="map-chip"><div class="map-chip-dot" style="background:#22c55e"></div>${counts.transit} Transit</div>
            <div class="map-chip"><div class="map-chip-dot" style="background:#ef4444"></div>${counts.delayed} Delayed</div>
            <div class="map-chip"><div class="map-chip-dot" style="background:#f59e0b"></div>${counts.risk} At Risk</div>
            <div class="map-chip"><div class="map-chip-dot" style="background:#52525b"></div>${counts.done} Done</div>
        `;
    }

    function refreshData() { render(); renderVehicleList(); updateKPIs(); showToast('🔄 Refreshed', 'info'); }

    return { init, showVehicleDetail, closeVehicleDetail, updateRiskGauge, switchRoute, runAIForSelected, runBatchAI, refreshData, updateMapChips, renderVehicleList };
})();

document.addEventListener('DOMContentLoaded', () => AppController.init());
