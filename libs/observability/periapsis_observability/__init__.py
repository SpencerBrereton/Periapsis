"""
periapsis_observability
~~~~~~~~~~~~~~~~~~~~~~~
Public API — import everything you need from here.

Usage in a FastAPI service:

    from periapsis_observability import (
        configure_logging,
        configure_tracing,
        get_logger,
        CorrelationMiddleware,
        MetricsMiddleware,
        instrument_app,
    )
"""

from .context import correlation_id_ctx, get_correlation_id, set_correlation_id
from .logging import configure_logging, get_logger
from .metrics import MetricsMiddleware, get_metrics_registry
from .middleware import CorrelationMiddleware, instrument_app
from .tracing import configure_tracing

__all__ = [
    # context
    "correlation_id_ctx",
    "get_correlation_id",
    "set_correlation_id",
    # logging
    "configure_logging",
    "get_logger",
    # tracing
    "configure_tracing",
    # metrics
    "MetricsMiddleware",
    "get_metrics_registry",
    # middleware / wiring
    "CorrelationMiddleware",
    "instrument_app",
]
