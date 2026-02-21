from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import APP_TITLE, CORS_ORIGINS
from app.modules.vibration_vector.router import router as vibration_router
from app.modules.balancing.router import router as balancing_router
from app.modules.coupling.router import router as coupling_router

app = FastAPI(title=APP_TITLE)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(vibration_router, prefix="/api/v1/vibration", tags=["vibration"])
app.include_router(balancing_router, prefix="/api/v1/balancing", tags=["balancing"])
app.include_router(coupling_router, prefix="/api/v1/coupling", tags=["coupling"])


@app.get("/health")
def health():
    return {"status": "ok"}
