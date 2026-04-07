# 🚀 Smart Supply Chain Control Tower — BLAST Implementation Plan

> **Problem:** Supply chain delays are detected too late, causing inefficiencies and losses that could be prevented with real-time prediction and optimization.
>
> **Target User:** Logistics managers handling 50–500 daily deliveries without access to intelligent routing systems.
>
> **Product:** A real-time dashboard where logistics managers can see all deliveries on a live map, detect risks instantly, and get AI-powered route suggestions before delays happen.

---

## 🏗️ Architecture Overview

```mermaid
graph TB
    subgraph Frontend["🖥️ Control Tower Dashboard (Vanilla HTML/CSS/JS)"]
        MAP["🗺️ Live Map<br/>Leaflet.js + OpenStreetMap"]
        STATS["📊 Stats Panel<br/>KPIs + Analytics"]
        ALERTS["🚨 Alerts Panel<br/>Real-time Alerts"]
        SIM["🎮 Simulation<br/>Weather / Traffic Controls"]
        CHARTS["📈 Charts<br/>Chart.js Visualizations"]
    end

    subgraph Backend["⚙️ Python FastAPI Backend"]
        API["REST API Endpoints"]
        WS["WebSocket Server"]
        ML["ML Prediction Engine<br/>Scikit-learn"]
        RISK["Risk Scoring Engine"]
        ROUTE["Route Optimizer<br/>A* Algorithm"]
        DATASIM["Data Simulator<br/>Realistic Patterns"]
    end

    subgraph Data["💾 Data Layer"]
        DB["SQLite Database"]
        CACHE["In-Memory Cache"]
        MODELS["Trained ML Models"]
    end

    Frontend <-->|"WebSocket (live updates)"| WS
    Frontend -->|"REST calls"| API
    API --> ML
    API --> RISK
    API --> ROUTE
    ML --> MODELS
    DATASIM --> DB
    RISK --> CACHE
```

---

## 🛠️ Tech Stack

| Layer | Technology | Why |
|-------|-----------|-----|
| **Frontend** | Vanilla HTML/CSS/JS | Zero build step, maximum control, instant load |
| **Map** | Leaflet.js + OpenStreetMap | Free, no API key, rich interactivity |
| **Charts** | Chart.js | Lightweight, animated, beautiful |
| **Icons** | Lucide Icons (CDN) | Clean, modern icon set |
| **Fonts** | Inter (Google Fonts) | Premium, modern typography |
| **Backend** | Python FastAPI | Async, fast, auto-docs, ML-native |
| **ML** | Scikit-learn + NumPy | Real predictions, lightweight |
| **Database** | SQLite | Zero setup, embedded, portable |
| **Real-time** | WebSocket (native) | Built-in to FastAPI, no dependencies |
| **Hosting** | Local → Vercel (frontend) + Railway (backend) | Free tier available |

> [!IMPORTANT]
> **Fully self-contained** — no external API keys needed. All data (traffic, weather, GPS) is realistically simulated with algorithms producing believable patterns.

---

## 📊 Database Schema

### Core Tables

```sql
-- Vehicles (delivery trucks/vans)
CREATE TABLE vehicles (
    id TEXT PRIMARY KEY,
    name TEXT,
    driver TEXT,
    status TEXT DEFAULT 'in_transit',  -- in_transit, delivered, delayed, at_risk
    lat REAL,
    lng REAL,
    speed REAL,
    fuel_level REAL,
    capacity_used REAL,
    last_updated TIMESTAMP
);

-- Shipments
CREATE TABLE shipments (
    id TEXT PRIMARY KEY,
    vehicle_id TEXT REFERENCES vehicles(id),
    origin_lat REAL, origin_lng REAL,
    dest_lat REAL, dest_lng REAL,
    status TEXT DEFAULT 'pending',  -- pending, in_transit, delivered, delayed
    priority TEXT DEFAULT 'normal',  -- low, normal, high, critical
    eta TIMESTAMP,
    actual_arrival TIMESTAMP,
    delay_minutes INTEGER DEFAULT 0,
    risk_score REAL DEFAULT 0.0
);

-- Routes
CREATE TABLE routes (
    id TEXT PRIMARY KEY,
    vehicle_id TEXT REFERENCES vehicles(id),
    waypoints TEXT,  -- JSON array of [lat, lng] pairs
    distance_km REAL,
    estimated_time_min INTEGER,
    traffic_level TEXT DEFAULT 'normal',
    risk_level TEXT DEFAULT 'low'
);

-- Alerts
CREATE TABLE alerts (
    id TEXT PRIMARY KEY,
    type TEXT,  -- delay, weather, traffic, risk_escalation, route_change
    severity TEXT,  -- info, warning, critical
    title TEXT,
    message TEXT,
    vehicle_id TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    acknowledged INTEGER DEFAULT 0
);

-- Predictions (ML output log)
CREATE TABLE predictions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    shipment_id TEXT REFERENCES shipments(id),
    predicted_delay_min REAL,
    confidence REAL,
    risk_factors TEXT,  -- JSON
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 📱 3 Core Screens

### Screen 1: Main Control Tower (Default View)
The hero screen. Everything a logistics manager needs at a glance:
- **Left panel:** Live KPI counters (total shipments, on-time %, at-risk count, avg delay)
- **Center:** Full-width Leaflet map with animated truck markers, color-coded routes
- **Right panel:** Real-time alert feed with severity badges
- **Bottom strip:** Chart.js analytics — delay trend, risk distribution, hourly delivery volume

### Screen 2: Simulation Mode (Overlay)
Toggle simulation controls over the main dashboard:
- Weather selector (clear/rain/storm/fog)
- Traffic spike toggle (rush hour, accident, road closure)
- "What-if" analysis: see how routes change in real-time
- Side-by-side comparison: original vs. optimized route

### Screen 3: Vehicle Detail (Side Panel)
Click any truck on the map to see:
- Driver info, vehicle stats, current cargo
- Predicted delay with confidence %
- Risk score gauge (0-100)
- Historical delivery performance
- Recommended route change (if applicable)

---

## 📁 File Structure

```
smart-supply-chain/
├── README.md
├── backend/
│   ├── main.py                     # FastAPI app + WebSocket + all endpoints
│   ├── requirements.txt            # Python deps
│   ├── database.py                 # SQLite setup + seed data
│   ├── models/
│   │   ├── __init__.py
│   │   ├── prediction.py           # ML delay prediction (RandomForest)
│   │   ├── risk_engine.py          # Multi-factor risk scoring (0-100)
│   │   └── route_optimizer.py      # A* / Dijkstra route optimization
│   └── services/
│       ├── __init__.py
│       ├── data_simulator.py       # Realistic GPS, traffic, weather generation
│       └── notification.py         # Alert generation + WebSocket push
├── frontend/
│   ├── index.html                  # Single-page dashboard
│   ├── css/
│   │   └── dashboard.css           # Premium dark theme + glassmorphism
│   └── js/
│       ├── app.js                  # Core controller + state management
│       ├── map.js                  # Leaflet map + animated markers
│       ├── charts.js               # Chart.js visualizations + gauges
│       ├── simulation.js           # Simulation panel logic
│       └── alerts.js               # Real-time alert feed
├── api/
│   └── README.md                   # API docs with examples
└── docs/
    └── architecture.md             # System architecture documentation
```

---

## 📅 7-Day Build Plan

### Day 1: Backend Foundation
**Deliverable:** Running FastAPI server with simulated data
- Set up FastAPI with CORS + WebSocket
- Build `data_simulator.py` with realistic Indian logistics data (Mumbai/Delhi routes)
- Create SQLite database with seed data (20 vehicles, 50+ shipments)
- Implement basic REST endpoints: `/api/vehicles`, `/api/shipments`, `/api/alerts`

### Day 2: ML & Intelligence
**Deliverable:** Working prediction + risk engine
- Build `prediction.py` — train RandomForest on synthetic data
- Build `risk_engine.py` — multi-factor scoring (traffic × weather × history)
- Build `route_optimizer.py` — A* pathfinding with weighted edges
- Wire up: `POST /api/predict-delay`, `GET /api/risk-score/{id}`, `POST /api/optimize-route`

### Day 3: Dashboard Shell
**Deliverable:** Beautiful dark-themed dashboard layout
- Create `index.html` with full layout structure
- Build `dashboard.css` — premium glassmorphism dark theme
- Implement responsive grid (left panel / center map / right panel / bottom charts)
- Add Inter font, Lucide icons, animated loading states

### Day 4: Live Map
**Deliverable:** Interactive map with moving trucks
- Initialize Leaflet map centered on Mumbai
- Custom truck marker icons with rotation based on heading
- Color-coded routes (green = OK, amber = at risk, red = delayed)
- Click-to-inspect vehicle detail panel
- Real-time position updates via WebSocket

### Day 5: Charts & Analytics
**Deliverable:** Full analytics suite
- Risk gauge (circular progress)
- Delay prediction line chart (real-time updates)
- Delivery volume bar chart (hourly)
- KPI counter cards with animated number transitions

### Day 6: Simulation & Alerts
**Deliverable:** Working simulation mode + alert system
- Weather/traffic simulation controls
- "What-if" mode showing route changes
- Real-time alert feed with severity badges
- Alert sound/visual notifications for critical events
- Full WebSocket integration for live updates

### Day 7: Polish & Documentation
**Deliverable:** Production-ready, documented system
- Performance optimization
- Mobile responsiveness
- Error handling + graceful degradation
- README with setup instructions + screenshots
- API documentation
- Architecture docs

---

## 🎨 Design System

### Color Palette
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#0a0e1a` | Deep navy background |
| `--bg-secondary` | `#111827` | Panel backgrounds |
| `--bg-card` | `rgba(17, 24, 39, 0.8)` | Glassmorphism cards |
| `--accent-cyan` | `#06d6a0` | Primary accent, success |
| `--accent-blue` | `#118ab2` | Links, info |
| `--accent-amber` | `#ffd166` | Warnings, at-risk |
| `--accent-red` | `#ef476f` | Critical, delays |
| `--text-primary` | `#f8f9fa` | Main text |
| `--text-secondary` | `#9ca3af` | Muted text |
| `--glass-border` | `rgba(255,255,255,0.08)` | Glass panel borders |

### Typography
- **Font:** Inter (Google Fonts)
- **Headings:** 600-700 weight, tracking -0.025em
- **Body:** 400 weight, 15px base
- **Numbers/KPIs:** Tabular nums, 700 weight

### Effects
- Glassmorphism: `backdrop-filter: blur(16px)` + subtle border
- Micro-animations: 0.2s ease transitions on all interactive elements
- Pulsing glow on at-risk/critical indicators
- Smooth number counting animations on KPI changes
- Route line pulse animation on the map

---

## ✅ Verification Plan

### Automated Tests
```bash
# Backend
cd backend
pip install -r requirements.txt
python main.py  # → verify http://localhost:8000/docs shows Swagger UI

# Test endpoints
curl http://localhost:8000/api/vehicles       # → JSON array of vehicles
curl http://localhost:8000/api/shipments      # → JSON array with risk scores
curl -X POST http://localhost:8000/api/predict-delay -d '{"shipment_id":"S1"}'
```

### Browser Testing
- [ ] Dashboard loads with all panels visible
- [ ] Map renders with truck markers and routes
- [ ] Clicking a truck opens detail panel
- [ ] Charts render and update in real-time
- [ ] Simulation controls change route colors/risk scores
- [ ] Alerts appear in the feed when risks escalate
- [ ] Mobile view is usable (responsive layout)

### Visual Quality
- [ ] Dark theme feels premium (no plain colors)
- [ ] Glassmorphism panels have proper blur + borders
- [ ] Animations are smooth (60fps)
- [ ] Typography is clean and readable
- [ ] Color coding is consistent (green → amber → red)

---

## ❓ Open Questions

> [!IMPORTANT]
> **Map Region:** I'll center the map on **Mumbai, India** with realistic delivery routes across the city. Want a different city?

> [!IMPORTANT]
> **Build Priority:** I'll build in this order:
> 1. 🖥️ Stunning frontend dashboard (biggest visual impact)
> 2. ⚙️ Backend with real ML predictions
> 3. 🔌 WebSocket real-time integration
> 4. 📚 API docs + architecture docs
>
> Should I adjust this priority?

> [!IMPORTANT]
> **Scope for Day 1:** Should I build the entire system end-to-end, or start with the frontend dashboard first so you can see the visual design early?
