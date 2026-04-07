// ============================
// CHARTS MODULE — Chart.js
// KPI counters + analytics charts
// ============================

const ChartsModule = (() => {
    let delayChart, volumeChart, riskChart;
    let delayHistory = [];
    let volumeData = [];
    let animFrameId;

    const CHART_DEFAULTS = {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 600, easing: 'easeOutQuart' },
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: 'rgba(12, 16, 33, 0.95)',
                borderColor: 'rgba(255,255,255,0.08)',
                borderWidth: 1,
                titleFont: { family: 'Inter', size: 12, weight: 600 },
                bodyFont: { family: 'Inter', size: 11 },
                padding: 10,
                cornerRadius: 8,
                displayColors: true,
                boxWidth: 8,
                boxHeight: 8,
                boxPadding: 4,
            }
        },
        scales: {
            x: {
                grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                ticks: { color: '#4a5478', font: { family: 'JetBrains Mono', size: 9 }, maxRotation: 0 },
                border: { display: false }
            },
            y: {
                grid: { color: 'rgba(255,255,255,0.04)', drawBorder: false },
                ticks: { color: '#4a5478', font: { family: 'JetBrains Mono', size: 9 } },
                border: { display: false }
            }
        }
    };

    function init() {
        initDelayChart();
        initVolumeChart();
        initRiskChart();
        initDelayHistory();
    }

    function initDelayHistory() {
        // Seed last 12 data points
        for (let i = 11; i >= 0; i--) {
            const t = new Date(Date.now() - i * 30000);
            delayHistory.push({
                time: t.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                value: Math.floor(5 + Math.random() * 25)
            });
        }

        // Seed volume data (hourly)
        const hours = ['6AM', '7AM', '8AM', '9AM', '10AM', '11AM', '12PM', '1PM', '2PM', '3PM', '4PM'];
        hours.forEach(h => {
            volumeData.push({
                hour: h,
                delivered: Math.floor(10 + Math.random() * 30),
                delayed: Math.floor(Math.random() * 8)
            });
        });
    }

    function initDelayChart() {
        const ctx = document.getElementById('delay-chart');
        if (!ctx) return;

        delayChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: delayHistory.map(d => d.time),
                datasets: [{
                    label: 'Avg Delay (min)',
                    data: delayHistory.map(d => d.value),
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 0,
                    pointHoverRadius: 4,
                    pointHoverBackgroundColor: '#ef4444',
                    pointHoverBorderColor: '#fff',
                    pointHoverBorderWidth: 2
                }]
            },
            options: {
                ...CHART_DEFAULTS,
                scales: {
                    ...CHART_DEFAULTS.scales,
                    y: { ...CHART_DEFAULTS.scales.y, min: 0, max: 45, ticks: { ...CHART_DEFAULTS.scales.y.ticks, stepSize: 15 } }
                }
            }
        });
    }

    function initVolumeChart() {
        const ctx = document.getElementById('volume-chart');
        if (!ctx) return;

        volumeChart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: volumeData.map(d => d.hour),
                datasets: [
                    {
                        label: 'Delivered',
                        data: volumeData.map(d => d.delivered),
                        backgroundColor: 'rgba(6, 214, 160, 0.6)',
                        borderColor: '#06d6a0',
                        borderWidth: 1,
                        borderRadius: 3,
                        barPercentage: 0.7,
                    },
                    {
                        label: 'Delayed',
                        data: volumeData.map(d => d.delayed),
                        backgroundColor: 'rgba(239, 68, 68, 0.5)',
                        borderColor: '#ef4444',
                        borderWidth: 1,
                        borderRadius: 3,
                        barPercentage: 0.7,
                    }
                ]
            },
            options: {
                ...CHART_DEFAULTS,
                scales: {
                    ...CHART_DEFAULTS.scales,
                    x: { ...CHART_DEFAULTS.scales.x, stacked: true },
                    y: { ...CHART_DEFAULTS.scales.y, stacked: true, ticks: { ...CHART_DEFAULTS.scales.y.ticks, stepSize: 10 } }
                }
            }
        });
    }

    function initRiskChart() {
        const ctx = document.getElementById('risk-chart');
        if (!ctx) return;

        riskChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['Low Risk', 'Medium Risk', 'High Risk'],
                datasets: [{
                    data: [12, 5, 3],
                    backgroundColor: [
                        'rgba(6, 214, 160, 0.7)',
                        'rgba(251, 191, 36, 0.7)',
                        'rgba(239, 68, 68, 0.7)'
                    ],
                    borderColor: [
                        '#06d6a0',
                        '#fbbf24',
                        '#ef4444'
                    ],
                    borderWidth: 2,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '65%',
                animation: { duration: 600, easing: 'easeOutQuart' },
                plugins: {
                    legend: { display: false },
                    tooltip: CHART_DEFAULTS.plugins.tooltip
                }
            }
        });
    }

    function update(kpis, vehicles) {
        // Update delay chart
        if (delayChart) {
            const now = new Date();
            delayHistory.push({
                time: now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
                value: kpis.avgDelay || Math.floor(5 + Math.random() * 20)
            });
            if (delayHistory.length > 12) delayHistory.shift();

            delayChart.data.labels = delayHistory.map(d => d.time);
            delayChart.data.datasets[0].data = delayHistory.map(d => d.value);
            delayChart.update('none');
        }

        // Update risk distribution
        if (riskChart && vehicles) {
            const low = vehicles.filter(v => v.risk_score < 35).length;
            const med = vehicles.filter(v => v.risk_score >= 35 && v.risk_score < 60).length;
            const high = vehicles.filter(v => v.risk_score >= 60).length;
            riskChart.data.datasets[0].data = [low, med, high];
            riskChart.update('none');
        }

        // Update KPI counters
        updateKPIDisplays(kpis);
    }

    function updateKPIDisplays(kpis) {
        animateValue('kpi-total', kpis.totalShipments);
        animateValue('kpi-ontime', kpis.onTimeRate, '%');
        animateValue('kpi-delayed', kpis.delayed);
        animateValue('kpi-risk', kpis.atRisk);
        animateValue('kpi-fuel', kpis.avgFuel, '%');
        animateValue('kpi-speed', kpis.avgSpeed, ' km/h');
    }

    function animateValue(elementId, endValue, suffix = '') {
        const el = document.getElementById(elementId);
        if (!el) return;

        const current = parseInt(el.textContent) || 0;
        if (current === endValue) {
            el.textContent = endValue + suffix;
            return;
        }

        const diff = endValue - current;
        const steps = 20;
        let step = 0;

        if (animFrameId) cancelAnimationFrame(animFrameId);

        function frame() {
            step++;
            const progress = step / steps;
            const eased = 1 - Math.pow(1 - progress, 3);
            const val = Math.round(current + diff * eased);
            el.textContent = val + suffix;

            if (step < steps) {
                animFrameId = requestAnimationFrame(frame);
            }
        }
        requestAnimationFrame(frame);
    }

    return { init, update };
})();
