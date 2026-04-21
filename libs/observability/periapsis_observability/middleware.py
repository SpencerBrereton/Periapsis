"""
middleware.py — FastAPI/Starlette middleware wiring.

CorrelationMiddleware
    Reads X-Correlation-ID from the incoming request.
    Generates a fresh UUID4 if the header is absent.
    Stores the ID in the correlation_id ContextVar so that every log line
    and outbound HTTP call within that request context carries it.
    Echoes the ID back via X-Correlation-ID on the response.

instrument_app(app, service_name)
    Convenience function: attaches CorrelationMiddleware + MetricsMiddleware,
    registers the /metrics endpoint, and instruments the app with the OTel
    FastAPI instrumentation (if the exporter is configured).

Usage in a FastAPI service main.py:
    from fastapi import FastAPI
    from periapsis_observability import configure_logging, configure_tracing, instrument_app

    app = FastAPI(title="Dispatch Service")

    configure_logging(service="dispatch")
    configure_tracing(service_name="dispatch")
    instrument_app(app, service_name="dispatch")
"""

from __future__ import annotations

import uuid

from fastapi import FastAPI
from fastapi.routing import APIRoute
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Route

from .context import set_correlation_id
from .metrics import MetricsMiddleware, metrics_endpoint

CORRELATION_ID_HEADER = "X-Correlation-ID"


class CorrelationMiddleware(BaseHTTPMiddleware):
    """
    Propagate X-Correlation-ID through the entire request lifetime.

    - Reads from the incoming X-Correlation-ID header.
    - Falls back to a fresh UUID4 if the header is missing or empty.
    - Injects the value into the correlation_id ContextVar so structlog and
      OTel span baggage pick it up automatically.
    - Adds the header to every outgoing response so callers can correlate logs.
    """

    async def dispatch(
        self, request: Request, call_next: RequestResponseEndpoint
    ) -> Response:
        cid = request.headers.get(CORRELATION_ID_HEADER) or str(uuid.uuid4())
        set_correlation_id(cid)

        response = await call_next(request)
        response.headers[CORRELATION_ID_HEADER] = cid
        return response


def instrument_app(app: FastAPI, service_name: str) -> None:
    """
    Attach all observability middleware to a FastAPI application.

    Order matters — outermost middleware runs first on request, last on response:
      1. CorrelationMiddleware  → sets correlation_id before anything else
      2. MetricsMiddleware      → wraps the full ASGI chain to measure duration

    A GET /metrics route is also added for Prometheus scraping.
    FastAPIInstrumentor patches the app to add OTel spans per operation.
    """
    # Middleware stack (added in reverse — last added = outermost)
    app.add_middleware(MetricsMiddleware, service=service_name)  # type: ignore[arg-type]
    app.add_middleware(CorrelationMiddleware)

    # /metrics endpoint (Prometheus scrape target)
    app.add_api_route(
        "/metrics",
        metrics_endpoint,
        include_in_schema=False,
        response_class=Response,
    )

    # OTel instrumentation — no-op if tracing is not configured
    FastAPIInstrumentor.instrument_app(
        app,
        excluded_urls="/metrics,/health",
    )
