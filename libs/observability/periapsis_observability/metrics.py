"""
metrics.py — Prometheus metrics middleware for FastAPI / Starlette.

Exposes three metrics per service:
  http_requests_total          — Counter   {method, path_template, status_code}
  http_request_duration_seconds — Histogram {method, path_template}
  http_request_errors_total     — Counter   {method, path_template, status_code}

A /metrics endpoint is added automatically when you call instrument_app()
(see middleware.py). Do NOT expose /metrics publicly — router-level auth or
firewall rules must restrict it to your internal metrics scraper.

Usage (direct):
    registry = get_metrics_registry()
    REQUESTS = registry["requests_total"]
    REQUESTS.labels(method="GET", path_template="/api/flights", status_code=200).inc()
"""

from __future__ import annotations

import time
from typing import Any

from prometheus_client import CollectorRegistry, Counter, Histogram, generate_latest
from starlette.requests import Request
from starlette.responses import Response
from starlette.routing import Match
from starlette.types import ASGIApp, Receive, Scope, Send

# A single shared registry per process
_REGISTRY = CollectorRegistry(auto_describe=True)

REQUESTS_TOTAL = Counter(
    "http_requests_total",
    "Total HTTP requests",
    ["service", "method", "path_template", "status_code"],
    registry=_REGISTRY,
)

REQUEST_DURATION = Histogram(
    "http_request_duration_seconds",
    "HTTP request latency",
    ["service", "method", "path_template"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5, 5.0, 10.0),
    registry=_REGISTRY,
)

REQUEST_ERRORS_TOTAL = Counter(
    "http_request_errors_total",
    "Total HTTP 5xx errors",
    ["service", "method", "path_template", "status_code"],
    registry=_REGISTRY,
)


def get_metrics_registry() -> dict[str, Any]:
    """Return the metrics objects for manual instrumentation."""
    return {
        "requests_total": REQUESTS_TOTAL,
        "request_duration": REQUEST_DURATION,
        "request_errors_total": REQUEST_ERRORS_TOTAL,
        "registry": _REGISTRY,
    }


class MetricsMiddleware:
    """
    ASGI middleware that records request count, latency, and error rate.
    Skips the /metrics endpoint itself to avoid self-referential noise.
    """

    def __init__(self, app: ASGIApp, service: str) -> None:
        self.app = app
        self.service = service

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        if request.url.path == "/metrics":
            await self.app(scope, receive, send)
            return

        path_template = self._get_path_template(scope)
        method = request.method
        start = time.perf_counter()
        status_code = 500

        async def send_wrapper(message: dict) -> None:
            nonlocal status_code
            if message["type"] == "http.response.start":
                status_code = message["status"]
            await send(message)

        try:
            await self.app(scope, receive, send_wrapper)
        finally:
            duration = time.perf_counter() - start
            labels = dict(
                service=self.service,
                method=method,
                path_template=path_template,
            )
            REQUESTS_TOTAL.labels(**labels, status_code=status_code).inc()
            REQUEST_DURATION.labels(**labels).observe(duration)
            if status_code >= 500:
                REQUEST_ERRORS_TOTAL.labels(**labels, status_code=status_code).inc()

    @staticmethod
    def _get_path_template(scope: Scope) -> str:
        """Return the matched route template (e.g. /api/flights/{id}) or raw path."""
        try:
            # Works with Starlette / FastAPI routing
            routes = scope.get("app", {}).routes  # type: ignore[attr-defined]
            for route in routes:
                match, _ = route.matches(scope)
                if match == Match.FULL:
                    return route.path  # type: ignore[attr-defined]
        except Exception:
            pass
        return scope.get("path", "/unknown")


def metrics_endpoint() -> Response:
    """Return a Starlette Response with Prometheus text-format metrics."""
    data = generate_latest(_REGISTRY)
    return Response(content=data, media_type="text/plain; version=0.0.4; charset=utf-8")
