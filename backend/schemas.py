from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class Location(BaseModel):
    lat: float
    lng: float

class Vehicle(BaseModel):
    id: str
    lat: float
    lng: float
    status: str
    eta: Optional[str] = None
    risk_score: float = 0.0

class Shipment(BaseModel):
    id: str
    vehicle_id: str
    origin: Location
    destination: Location
    status: str

class DelayPredictionRequest(BaseModel):
    vehicle_id: str
    traffic_level: int
    weather_severity: int
    distance_remaining_km: float

class DelayPredictionResponse(BaseModel):
    predicted_delay_mins: float
    confidence: float
    risk_level: str

class RouteOptimizationRequest(BaseModel):
    origin: Location
    destination: Location
    avoid_high_risk: bool = True

class RouteOptimizationResponse(BaseModel):
    route: List[Location]
    estimated_time_mins: float
    risk_score: float

class RiskScoreRequest(BaseModel):
    vehicle_id: str

class RiskScoreResponse(BaseModel):
    vehicle_id: str
    risk_score: float
    factors: dict
