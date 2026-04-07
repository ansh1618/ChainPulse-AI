// ============================
// MCP API CLIENT
// Live connection to Leapter MCP endpoint
// ============================

const MCPClient = (() => {
    const MCP_URL = 'https://lab.leapter.com/runtime/api/v1/540b2547-96c4-46be-9064-fc993ce0768f/0b6cfb47-57c0-4414-a2eb-5f7b665bbc19/mcp';
    const API_KEY = 'lpt_X9p8jm8yH2jc6dwi9VVB609lZk1tWL20sn8Sv3tubA';

    let requestId = 1;
    let isConnected = false;
    let lastCallTime = null;
    let totalCalls = 0;
    let errorCount = 0;

    // Default model weights (tuned for Delhi NCR logistics)
    const DEFAULT_WEIGHTS = {
        bias: 2.0,
        w1: 0.25,   // distance
        w2: 0.30,   // traffic
        w3: 0.20,   // weather
        w4: 0.15,   // congestion
        w5: 0.10,   // past delay
    };

    async function callTool(toolName, args) {
        try {
            const response = await fetch(MCP_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': API_KEY
                },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    method: 'tools/call',
                    params: { name: toolName, arguments: args },
                    id: requestId++
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }

            const data = await response.json();

            if (data.result && data.result.content && data.result.content[0]) {
                isConnected = true;
                lastCallTime = Date.now();
                totalCalls++;
                const parsed = JSON.parse(data.result.content[0].text);
                updateStatusUI();
                return parsed;
            }

            throw new Error('Invalid response format');
        } catch (err) {
            errorCount++;
            console.warn(`[MCP] ${toolName} failed:`, err.message);
            updateStatusUI();
            return null;
        }
    }

    // ---- Tool Wrappers ----

    async function optimizeSupplyChain(params) {
        const args = {
            distanceKm: params.distanceKm || 50,
            trafficLevel: clamp(params.trafficLevel || 0.5, 0, 1),
            weatherSeverity: clamp(params.weatherSeverity || 0, 0, 1),
            congestion: clamp(params.congestion || 0.3, 0, 1),
            pastDelayAvg: params.pastDelayAvg || 10,
            bias: DEFAULT_WEIGHTS.bias,
            w1: DEFAULT_WEIGHTS.w1,
            w2: DEFAULT_WEIGHTS.w2,
            w3: DEFAULT_WEIGHTS.w3,
            w4: DEFAULT_WEIGHTS.w4,
            w5: DEFAULT_WEIGHTS.w5,
            pastDelay: params.pastDelay || 8,
            distanceFactor: params.distanceFactor || 0.3,
            pastFailures: params.pastFailures || 0,
            isAfternoon: params.isAfternoon ?? isAfternoonNow(),
            currentTraffic: clamp(params.currentTraffic || 0.5, 0, 1),
            currentRisk: clamp(params.currentRisk || 0.3, 0, 1),
            travelTime: params.travelTime || 60,
            routeChanged: params.routeChanged || false
        };
        return await callTool('optimize_supply_chain', args);
    }

    async function generateAlerts(riskScore, predictedDelay, routeChanged) {
        return await callTool('generate_alerts', {
            riskScore: riskScore || 0,
            predictedDelay: predictedDelay || 0,
            routeChanged: routeChanged || false
        });
    }

    async function applyCrowdIntelligence(currentTraffic, currentRisk) {
        return await callTool('apply_crowd_intelligence', {
            currentTraffic: clamp(currentTraffic, 0, 1),
            currentRisk: clamp(currentRisk, 0, 1)
        });
    }

    async function calculateEdgeCost(travelTime, riskScore) {
        return await callTool('calculate_edge_cost', {
            travelTime: travelTime || 60,
            riskScore: riskScore || 0
        });
    }

    async function calculateMetrics(params) {
        const args = {
            distanceKm: params.distanceKm || 50,
            trafficLevel: clamp(params.trafficLevel || 0.5, 0, 1),
            weatherSeverity: clamp(params.weatherSeverity || 0, 0, 1),
            congestion: clamp(params.congestion || 0.3, 0, 1),
            pastDelayAvg: params.pastDelayAvg || 10,
            bias: DEFAULT_WEIGHTS.bias,
            w1: DEFAULT_WEIGHTS.w1,
            w2: DEFAULT_WEIGHTS.w2,
            w3: DEFAULT_WEIGHTS.w3,
            w4: DEFAULT_WEIGHTS.w4,
            w5: DEFAULT_WEIGHTS.w5,
            pastDelay: params.pastDelay || 8,
            distanceFactor: params.distanceFactor || 0.3,
            pastFailures: params.pastFailures || 0,
            isAfternoon: params.isAfternoon ?? isAfternoonNow()
        };
        return await callTool('calculate_metrics', args);
    }

    // ---- Batch: Optimize a vehicle using realistic params ----

    async function optimizeVehicle(vehicle) {
        const distKm = haversineDistance(
            vehicle.origin.lat, vehicle.origin.lng,
            vehicle.destination.lat, vehicle.destination.lng
        );

        const weatherMap = { clear: 0, rain: 0.5, storm: 0.9, fog: 0.6 };
        const weatherSev = weatherMap[DataStore.sim.weather] || 0;
        const trafficNorm = Math.min(1, (DataStore.sim.trafficLevel - 0.5) / 2.5);
        const congestion = Math.min(1, trafficNorm * 0.8 + (vehicle.speed < 20 ? 0.3 : 0));

        return await optimizeSupplyChain({
            distanceKm: distKm,
            trafficLevel: trafficNorm,
            weatherSeverity: weatherSev,
            congestion: congestion,
            pastDelayAvg: vehicle.delay_minutes || 5,
            pastDelay: vehicle.delay_minutes * 0.5,
            distanceFactor: distKm / 200,
            pastFailures: vehicle.status === 'delayed' ? 1 : 0,
            currentTraffic: trafficNorm,
            currentRisk: vehicle.risk_score / 100,
            travelTime: (distKm / Math.max(10, vehicle.speed)) * 60,
            routeChanged: false
        });
    }

    // ---- Initialize (verify connection) ----

    async function initialize() {
        try {
            const response = await fetch(MCP_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-api-key': API_KEY
                },
                body: JSON.stringify({
                    jsonrpc: '2.0',
                    method: 'initialize',
                    params: {
                        protocolVersion: '2024-11-05',
                        capabilities: {},
                        clientInfo: { name: 'BLAST-Dashboard', version: '2.0' }
                    },
                    id: requestId++
                })
            });
            const data = await response.json();
            if (data.result && data.result.serverInfo) {
                isConnected = true;
                console.log(`%c[MCP] Connected to ${data.result.serverInfo.name} v${data.result.serverInfo.version}`, 'color:#06d6a0;font-weight:bold');
                updateStatusUI();
                return true;
            }
        } catch (err) {
            console.warn('[MCP] Init failed:', err.message);
        }
        isConnected = false;
        updateStatusUI();
        return false;
    }

    // ---- Helpers ----

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function isAfternoonNow() {
        const hour = new Date().getHours();
        return hour >= 12 && hour < 18;
    }

    function haversineDistance(lat1, lng1, lat2, lng2) {
        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) ** 2 +
                  Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
                  Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }

    function updateStatusUI() {
        const dot = document.getElementById('mcp-status-dot');
        const text = document.getElementById('mcp-status-text');
        const calls = document.getElementById('mcp-call-count');
        const lastCall = document.getElementById('mcp-last-call');

        if (dot) {
            dot.className = 'mcp-dot ' + (isConnected ? 'connected' : 'disconnected');
        }
        if (text) {
            text.textContent = isConnected ? 'AI Engine Live' : 'AI Offline';
        }
        if (calls) {
            calls.textContent = totalCalls;
        }
        if (lastCall && lastCallTime) {
            const sec = Math.floor((Date.now() - lastCallTime) / 1000);
            lastCall.textContent = sec < 5 ? 'Just now' : `${sec}s ago`;
        }
    }

    // Periodically update the "last call" time display
    setInterval(() => {
        if (lastCallTime) {
            const lastCall = document.getElementById('mcp-last-call');
            if (lastCall) {
                const sec = Math.floor((Date.now() - lastCallTime) / 1000);
                lastCall.textContent = sec < 5 ? 'Just now' : sec < 60 ? `${sec}s ago` : `${Math.floor(sec/60)}m ago`;
            }
        }
    }, 5000);

    return {
        initialize,
        optimizeSupplyChain,
        generateAlerts,
        applyCrowdIntelligence,
        calculateEdgeCost,
        calculateMetrics,
        optimizeVehicle,
        get isConnected() { return isConnected; },
        get stats() { return { totalCalls, errorCount, lastCallTime }; }
    };
})();
