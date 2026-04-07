// ============================
// SIMULATION MODULE
// Weather, traffic, and what-if controls
// + Live MCP AI integration
// ============================

const SimulationModule = (() => {
    let panel, isOpen = false;
    let aiRefreshInterval = null;
    let isProcessing = false;

    function init() {
        panel = document.getElementById('sim-panel');
        const toggleBtn = document.getElementById('sim-toggle-btn');
        if (toggleBtn) toggleBtn.addEventListener('click', toggle);
        const closeBtn = document.getElementById('sim-close-btn');
        if (closeBtn) closeBtn.addEventListener('click', close);

        // Weather buttons
        document.querySelectorAll('.sim-weather-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.sim-weather-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                DataStore.sim.weather = btn.dataset.weather;
                applyWeather(btn.dataset.weather);
                triggerAIAnalysis(); // Call MCP on weather change
            });
        });

        // Traffic slider
        const ts = document.getElementById('traffic-slider');
        if (ts) {
            ts.addEventListener('input', e => {
                const v = parseFloat(e.target.value);
                DataStore.sim.trafficLevel = v;
                document.getElementById('traffic-value').textContent = v.toFixed(1) + 'x';
            });
            // Debounced AI call on slider release
            ts.addEventListener('change', () => triggerAIAnalysis());
        }

        // Rush hour button
        const rushBtn = document.getElementById('rush-hour-btn');
        if (rushBtn) rushBtn.addEventListener('click', () => {
            DataStore.sim.rushHour = !DataStore.sim.rushHour;
            rushBtn.classList.toggle('active');
            const val = DataStore.sim.rushHour ? 2.5 : 1.0;
            DataStore.sim.trafficLevel = val;
            const sl = document.getElementById('traffic-slider');
            if (sl) sl.value = val;
            document.getElementById('traffic-value').textContent = val.toFixed(1) + 'x';
            triggerAIAnalysis();
        });

        // Incident button
        const incBtn = document.getElementById('incident-btn');
        if (incBtn) incBtn.addEventListener('click', () => {
            DataStore.sim.incidentActive = !DataStore.sim.incidentActive;
            incBtn.classList.toggle('active');
            if (DataStore.sim.incidentActive) {
                triggerIncident();
                triggerAIAnalysis();
            }
        });

        // AI Analyze button (manual trigger)
        const analyzeBtn = document.getElementById('ai-analyze-btn');
        if (analyzeBtn) analyzeBtn.addEventListener('click', () => triggerAIAnalysis());

        // Auto-refresh toggle
        const autoRefresh = document.getElementById('ai-auto-refresh');
        if (autoRefresh) autoRefresh.addEventListener('change', (e) => {
            if (e.target.checked) {
                aiRefreshInterval = setInterval(() => triggerAIAnalysis(), 15000);
                showToastMessage('AI auto-refresh enabled (every 15s)', 'info');
            } else {
                clearInterval(aiRefreshInterval);
                aiRefreshInterval = null;
                showToastMessage('AI auto-refresh disabled', 'info');
            }
        });
    }

    function toggle() {
        isOpen = !isOpen;
        if (panel) panel.classList.toggle('open', isOpen);
        const btn = document.getElementById('sim-toggle-btn');
        if (btn) btn.classList.toggle('sim-active', isOpen);
    }

    function close() {
        isOpen = false;
        if (panel) panel.classList.remove('open');
        const btn = document.getElementById('sim-toggle-btn');
        if (btn) btn.classList.remove('sim-active');
    }

    function applyWeather(weather) {
        DataStore.vehicles.forEach(v => {
            if (v.status === 'delivered') return;
            if (weather === 'rain') { v.speed = Math.max(10, v.speed * 0.75); v.risk_score = Math.min(100, v.risk_score + 10); }
            else if (weather === 'storm') { v.speed = Math.max(5, v.speed * 0.5); v.risk_score = Math.min(100, v.risk_score + 25); }
            else if (weather === 'fog') { v.speed = Math.max(8, v.speed * 0.6); v.risk_score = Math.min(100, v.risk_score + 15); }
            else { v.risk_score = Math.max(v.risk_score * 0.9, 5); }
        });
        if (weather !== 'clear') {
            const names = { rain: 'Rain', storm: 'Severe Storm', fog: 'Dense Fog' };
            const alert = {
                id: `ALT-SIM-${Date.now()}`, type: 'weather',
                severity: weather === 'storm' ? 'critical' : 'warning',
                title: `${names[weather]} Advisory Activated`,
                message: `${names[weather]} conditions applied across Delhi NCR. All routes affected.`,
                vehicle_id: null, created_at: new Date().toISOString(), acknowledged: false
            };
            DataStore.alerts.unshift(alert);
            AlertsModule.addAlert(alert);
        }
    }

    function triggerIncident() {
        const active = DataStore.vehicles.filter(v => v.status === 'in_transit');
        if (!active.length) return;
        const t = active[Math.floor(Math.random() * active.length)];
        t.status = 'delayed'; t.speed = 0;
        t.delay_minutes = 30 + Math.floor(Math.random() * 30);
        t.risk_score = 75 + Math.random() * 20;
        const alert = {
            id: `ALT-INC-${Date.now()}`, type: 'delay', severity: 'critical',
            title: `Road Incident: ${t.id} blocked`,
            message: `Road incident near ${t.destination.name}. Vehicle ${t.id} (${t.driver}) stopped. Delay: ${t.delay_minutes} min.`,
            vehicle_id: t.id, created_at: new Date().toISOString(), acknowledged: false
        };
        DataStore.alerts.unshift(alert);
        AlertsModule.addAlert(alert);
    }

    // ---- AI/MCP Integration ----

    async function triggerAIAnalysis() {
        if (isProcessing) return;
        if (!MCPClient.isConnected) {
            console.warn('[SIM] MCP not connected, skipping AI analysis');
            return;
        }

        isProcessing = true;
        updateAnalyzeButton(true);

        try {
            // Pick 3-5 most at-risk vehicles for analysis (to avoid too many API calls)
            const activeVehicles = DataStore.vehicles
                .filter(v => v.status !== 'delivered')
                .sort((a, b) => b.risk_score - a.risk_score)
                .slice(0, 5);

            let totalPredictedDelay = 0;
            let totalRisk = 0;
            let alertsGenerated = [];

            for (const vehicle of activeVehicles) {
                const result = await MCPClient.optimizeVehicle(vehicle);
                if (!result) continue;

                // Apply AI predictions to vehicle
                if (result.predictedDelay !== undefined) {
                    vehicle.delay_minutes = Math.max(0, Math.round(result.predictedDelay));
                    totalPredictedDelay += result.predictedDelay;
                }
                if (result.riskPercent !== undefined) {
                    // Normalize: API returns 0-500+ range, scale to 0-100
                    vehicle.risk_score = Math.min(100, Math.max(0, result.riskPercent / 5));
                }
                if (result.edgeCost !== undefined) {
                    vehicle._edgeCost = result.edgeCost;
                }

                // Update vehicle status based on AI risk
                if (vehicle.risk_score > 65 && vehicle.status === 'in_transit') {
                    vehicle.status = 'delayed';
                } else if (vehicle.risk_score > 40 && vehicle.status === 'in_transit') {
                    vehicle.status = 'at_risk';
                }

                // Collect AI alerts
                if (result.alerts && result.alerts.length > 0) {
                    alertsGenerated.push(...result.alerts.map(a => ({
                        vehicleId: vehicle.id,
                        alertType: a
                    })));
                }
            }

            // Generate AI-based alerts
            for (const aiAlert of alertsGenerated) {
                const vehicle = DataStore.vehicles.find(v => v.id === aiAlert.vehicleId);
                if (!vehicle) continue;

                const alertObj = {
                    id: `ALT-AI-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
                    type: aiAlert.alertType.includes('REROUTE') ? 'route_change' :
                          aiAlert.alertType.includes('DELAY') ? 'delay' : 'risk',
                    severity: aiAlert.alertType.includes('HIGH') ? 'critical' : 'warning',
                    title: `🤖 AI: ${aiAlert.alertType} — ${vehicle.id}`,
                    message: `AI Engine detected ${aiAlert.alertType.toLowerCase()} for ${vehicle.driver}'s route to ${vehicle.destination.name}. Risk: ${Math.round(vehicle.risk_score)}%, Delay: ${vehicle.delay_minutes} min.`,
                    vehicle_id: vehicle.id,
                    created_at: new Date().toISOString(),
                    acknowledged: false
                };
                DataStore.alerts.unshift(alertObj);
                AlertsModule.addAlert(alertObj);
            }

            // Update AI insights panel
            updateAIInsights(activeVehicles, totalPredictedDelay, totalRisk);

            // Recompute KPIs
            DataStore.kpis = computeKPIs(DataStore.vehicles, DataStore.shipments);

            showToastMessage(`AI analyzed ${activeVehicles.length} vehicles`, 'info');

        } catch (err) {
            console.error('[SIM] AI analysis error:', err);
        } finally {
            isProcessing = false;
            updateAnalyzeButton(false);
        }
    }

    function updateAnalyzeButton(loading) {
        const btn = document.getElementById('ai-analyze-btn');
        if (!btn) return;
        if (loading) {
            btn.classList.add('loading');
            btn.innerHTML = '<span class="spinner"></span> Analyzing...';
        } else {
            btn.classList.remove('loading');
            btn.innerHTML = '🤖 Run AI Analysis';
        }
    }

    function updateAIInsights(vehicles, totalDelay, totalRisk) {
        const container = document.getElementById('ai-insights-content');
        if (!container) return;

        const avgDelay = vehicles.length > 0 ? (totalDelay / vehicles.length).toFixed(1) : 0;
        const highRiskCount = vehicles.filter(v => v.risk_score > 60).length;
        const avgRisk = vehicles.length > 0 ?
            (vehicles.reduce((s, v) => s + v.risk_score, 0) / vehicles.length).toFixed(0) : 0;

        container.innerHTML = `
            <div class="ai-insight-row">
                <span class="ai-insight-label">Vehicles Analyzed</span>
                <span class="ai-insight-value">${vehicles.length}</span>
            </div>
            <div class="ai-insight-row">
                <span class="ai-insight-label">Avg Predicted Delay</span>
                <span class="ai-insight-value text-amber">${avgDelay} min</span>
            </div>
            <div class="ai-insight-row">
                <span class="ai-insight-label">Avg AI Risk Score</span>
                <span class="ai-insight-value ${avgRisk > 60 ? 'text-red' : avgRisk > 35 ? 'text-amber' : 'text-green'}">${avgRisk}%</span>
            </div>
            <div class="ai-insight-row">
                <span class="ai-insight-label">High Risk Vehicles</span>
                <span class="ai-insight-value text-red">${highRiskCount}</span>
            </div>
            ${vehicles.map(v => `
                <div class="ai-vehicle-result">
                    <span class="ai-veh-id">${v.id}</span>
                    <span class="ai-veh-risk" style="color:${v.risk_score > 60 ? '#ef4444' : v.risk_score > 35 ? '#fbbf24' : '#06d6a0'}">${Math.round(v.risk_score)}%</span>
                    <span class="ai-veh-delay">${v.delay_minutes}m</span>
                </div>
            `).join('')}
        `;
    }

    function showToastMessage(msg, type) {
        const container = document.getElementById('toast-container');
        if (!container) return;
        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `
            <div class="toast-icon" style="background:${type === 'info' ? 'rgba(0,240,255,0.15)' : 'rgba(239,68,68,0.2)'}">
                ${type === 'info' ? '🤖' : '🚨'}
            </div>
            <div>
                <div style="font-weight:600;font-size:0.8rem">${msg}</div>
            </div>
        `;
        container.appendChild(toast);
        setTimeout(() => {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    return { init, toggle, close, triggerAIAnalysis };
})();
