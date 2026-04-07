// ============================
// ALERTS MODULE
// Real-time alert feed manager
// ============================

const AlertsModule = (() => {
    let currentFilter = 'all';
    let feedContainer;

    function init() {
        feedContainer = document.getElementById('alert-feed-list');

        // Wire up filter buttons
        document.querySelectorAll('.alert-filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.alert-filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentFilter = btn.dataset.filter;
                render(DataStore.alerts);
            });
        });
    }

    function render(alerts) {
        if (!feedContainer) return;

        const filtered = currentFilter === 'all'
            ? alerts
            : alerts.filter(a => a.severity === currentFilter);

        feedContainer.innerHTML = filtered.map(alert => {
            const time = timeAgo(new Date(alert.created_at));
            const icons = {
                delay: '⏱️',
                traffic: '🚦',
                weather: '🌧️',
                risk: '⚠️',
                fuel: '⛽',
                delivery: '📦',
                route_change: '🔀',
                geofence: '📍'
            };

            return `
                <div class="alert-item ${alert.severity}" data-id="${alert.id}" onclick="AlertsModule.onAlertClick('${alert.vehicle_id}')">
                    <div class="alert-item-header">
                        <span class="alert-severity ${alert.severity}">${alert.severity}</span>
                        <span class="alert-time">${time}</span>
                    </div>
                    <div class="alert-title">${icons[alert.type] || '📋'} ${alert.title}</div>
                    <div class="alert-message">${alert.message}</div>
                </div>
            `;
        }).join('');

        // Update count badge
        const countEl = document.getElementById('alert-count');
        if (countEl) {
            const criticalCount = alerts.filter(a => a.severity === 'critical' && !a.acknowledged).length;
            countEl.textContent = criticalCount;
            countEl.style.display = criticalCount > 0 ? 'flex' : 'none';
        }

        // Update topbar badge
        const topbarBadge = document.getElementById('topbar-alert-badge');
        if (topbarBadge) {
            const unack = alerts.filter(a => !a.acknowledged).length;
            topbarBadge.textContent = unack;
            topbarBadge.style.display = unack > 0 ? 'flex' : 'none';
        }
    }

    function onAlertClick(vehicleId) {
        if (vehicleId && window.MapModule) {
            MapModule.focusVehicle(vehicleId);
        }
    }

    function addAlert(alert) {
        // Toast notification for critical
        if (alert.severity === 'critical') {
            showToast(alert);
        }
    }

    function showToast(alert) {
        const container = document.getElementById('toast-container');
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = 'toast';
        toast.innerHTML = `
            <div class="toast-icon" style="background:${alert.severity === 'critical' ? 'rgba(239,68,68,0.2)' : 'rgba(251,191,36,0.2)'}">
                ${alert.severity === 'critical' ? '🚨' : '⚠️'}
            </div>
            <div>
                <div style="font-weight:600;font-size:0.8rem">${alert.title}</div>
                <div style="font-size:0.7rem;color:#8892b0;margin-top:2px">${alert.message.substring(0, 80)}...</div>
            </div>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.classList.add('toast-out');
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    function timeAgo(date) {
        const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
        if (seconds < 60) return `${seconds}s ago`;
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        return `${hours}h ago`;
    }

    function setFilter(filter) {
        currentFilter = filter;
        document.querySelectorAll('.alert-filter-btn').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
        render(DataStore.alerts);
    }

    return { init, render, addAlert, onAlertClick, setFilter };
})();
