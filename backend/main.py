from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
import asyncio
import json
import random
from schemas import (
    DelayPredictionRequest, DelayPredictionResponse,
    RouteOptimizationRequest, RouteOptimizationResponse,
    RiskScoreRequest, RiskScoreResponse, Location
)

app = FastAPI(title="Smart Supply Chain Server", version="1.0.0")

# Allow CORS for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mocked connection manager for WebSockets
class ConnectionManager:
    def __init__(self):
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)

    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            await connection.send_json(message)

manager = ConnectionManager()

# --- REST API Endpoints (Integration Layer) ---
@app.post("/predict-delay", response_model=DelayPredictionResponse)
async def predict_delay(req: DelayPredictionRequest):
    # Dummy ML logic for rapid prototyping
    base_delay = req.traffic_level * 0.5 + req.weather_severity * 1.5
    confidence = max(0.4, 0.95 - (req.distance_remaining_km * 0.01))
    
    risk_level = "low"
    if base_delay > 15: risk_level = "high"
    elif base_delay > 5: risk_level = "medium"
    
    return DelayPredictionResponse(
        predicted_delay_mins=round(base_delay, 1),
        confidence=round(confidence, 2),
        risk_level=risk_level
    )

@app.post("/optimize-route", response_model=RouteOptimizationResponse)
async def optimize_route(req: RouteOptimizationRequest):
    # Mock A* / Dijkstra returning waypoints
    mock_waypoints = [
        Location(lat=req.origin.lat, lng=req.origin.lng),
        Location(lat=(req.origin.lat + req.destination.lat) / 2 + 0.01, lng=(req.origin.lng + req.destination.lng) / 2),
        Location(lat=req.destination.lat, lng=req.destination.lng)
    ]
    return RouteOptimizationResponse(
        route=mock_waypoints,
        estimated_time_mins=random.randint(20, 60),
        risk_score=random.uniform(0.1, 0.5) if req.avoid_high_risk else random.uniform(0.5, 0.9)
    )

@app.get("/risk-score/{vehicle_id}", response_model=RiskScoreResponse)
async def get_risk_score(vehicle_id: str):
    score = random.uniform(0.0, 100.0)
    return RiskScoreResponse(
        vehicle_id=vehicle_id,
        risk_score=round(score, 1),
        factors={
            "traffic": round(random.uniform(0, score), 1),
            "weather": round(random.uniform(0, score), 1),
            "historical_delay": round(random.uniform(0, 10.0), 1)
        }
    )

# --- WebSocket server (Real-Time Adaptive Loop) ---
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            # Receive controls from client if any
            data = await websocket.receive_text()
            print(f"Received Simulation Control: {data}")
    except WebSocketDisconnect:
        manager.disconnect(websocket)

# Background task to stream live truck location updates
async def stream_locations():
    # Trucks around Mumbai/Delhi coordinates (mock)
    base_lat, base_lng = 19.0760, 72.8777 # Mumbai
    vehicles = [
        {"id": f"TRK-{i}", "lat": base_lat + random.uniform(-0.1, 0.1), "lng": base_lng + random.uniform(-0.1, 0.1), "status": "in_transit"}
        for i in range(1, 6)
    ]
    
    while True:
        await asyncio.sleep(2.0) # Update every 2 seconds
        updates = []
        for v in vehicles:
            # Simulate jittered movement toward destination
            v["lat"] += random.uniform(-0.001, 0.001)
            v["lng"] += random.uniform(-0.001, 0.001)
            updates.append(v)
            
        await manager.broadcast({"type": "location_update", "data": updates})

@app.on_event("startup")
async def startup_event():
    asyncio.create_task(stream_locations())
