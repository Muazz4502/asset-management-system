from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app import models
from app.routers import auth, assets, entities, depreciation, employees, reports
from app.core.config import settings
from app.services.seed import seed_data

# Create all tables
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    from sqlalchemy.orm import Session
    with Session(engine) as db:
        seed_data(db)
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description="Fixed Asset Management System — Phase 1",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth.router)
app.include_router(assets.router)
app.include_router(entities.router)
app.include_router(depreciation.router)
app.include_router(employees.router)
app.include_router(reports.router)


@app.get("/")
def root():
    return {"message": settings.APP_NAME, "version": "1.0.0", "status": "running"}


@app.get("/health")
def health():
    return {"status": "ok"}
