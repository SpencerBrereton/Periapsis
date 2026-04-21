"""
fastapi_template.py — Canonical FastAPI service bootstrap.

Copy this pattern into any new service under services/<name>/main.py.
It wires up all observability primitives in the correct order before
any routes are registered.

This file is NOT imported at runtime — it is a reference template.
"""

from __future__ import annotations

import os

from fastapi import FastAPI

from periapsis_observability import (
    configure_logging,
    configure_tracing,
    get_logger,
    instrument_app,
)

SERVICE_NAME = os.getenv("SERVICE_NAME", "unnamed-service")
LOG_LEVEL = os.getenv("LOG_LEVEL", "INFO")
OTLP_ENDPOINT = os.getenv("OTLP_ENDPOINT", "")
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")

# 1. Logging must be configured first — other steps may emit logs
configure_logging(service=SERVICE_NAME, level=LOG_LEVEL)

# 2. Tracing
configure_tracing(
    service_name=SERVICE_NAME,
    otlp_endpoint=OTLP_ENDPOINT or None,
    environment=ENVIRONMENT,
    console_fallback=(ENVIRONMENT == "development"),
)

log = get_logger(__name__)

# 3. Create app
app = FastAPI(
    title=SERVICE_NAME,
    docs_url="/docs" if ENVIRONMENT == "development" else None,
    redoc_url=None,
)

# 4. Attach all observability middleware + /metrics route
instrument_app(app, service_name=SERVICE_NAME)


# ── Health check ──────────────────────────────────────────────────────────────
@app.get("/health", include_in_schema=False)
async def health() -> dict:
    return {"status": "ok", "service": SERVICE_NAME}


# ── Example route ─────────────────────────────────────────────────────────────
@app.get("/api/example")
async def example() -> dict:
    log.info("example_request_received")
    return {"hello": "world"}
