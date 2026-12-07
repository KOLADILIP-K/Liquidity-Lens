from fastapi import FastAPI, APIRouter
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import certifi
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List
import uuid
from datetime import datetime, timezone


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# MongoDB connection (supports both MONGODB_URI for Atlas/Vercel and MONGO_URL for local dev)
mongo_url = (os.environ.get('MONGODB_URI') or os.environ.get('MONGO_URL') or '').strip()
db_name = (os.environ.get('DB_NAME') or os.environ.get('MONGODB_DB') or 'liquiditylens').strip()

client = None
db = None
if mongo_url:
    client_kwargs = {"serverSelectionTimeoutMS": 8000}
    if mongo_url.startswith("mongodb+srv://") or "tls=true" in mongo_url.lower():
        client_kwargs["tlsCAFile"] = certifi.where()
    client = AsyncIOMotorClient(mongo_url, **client_kwargs)
    db = client[db_name]
else:
    logger.warning("No MONGODB_URI or MONGO_URL configured; DB routes will report unconfigured until set.")

# Create the main app without a prefix
app = FastAPI(title="LiquidityLens API")

@app.get("/")
async def service_root():
    return {
        "ok": True,
        "service": "liquiditylens-api",
        "health": "/api/health",
    }

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks

# Include the router in the main app
app.include_router(api_router)

from market_data import router as market_router, init_market_db
init_market_db(db)
app.include_router(market_router)

from auth import router as auth_router, init_auth_db
init_auth_db(db)
app.include_router(auth_router)

raw_cors = os.environ.get('CORS_ORIGINS', '').strip()
cors_origins = [o.strip() for o in raw_cors.split(',') if o.strip() and o.strip() != '*']
if not cors_origins:
    cors_origins = [
        "https://koladilip-k.github.io",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app|http://localhost(:\d+)?|http://127\.0\.0\.1(:\d+)?",
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    if client is not None:
        client.close()