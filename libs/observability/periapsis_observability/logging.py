"""
logging.py — Structured JSON logging via structlog.

Every log entry emits these mandatory fields:
  service        — service name (set once at startup via configure_logging)
  operator_id    — injected from ContextVar at render time (may be empty in tests)
  correlation_id — injected from ContextVar at render time
  level          — DEBUG / INFO / WARNING / ERROR / CRITICAL
  timestamp      — ISO-8601 UTC

Usage:
    from periapsis_observability import configure_logging, get_logger

    configure_logging(service="dispatch", level="INFO")
    log = get_logger(__name__)
    log.info("flight_released", flight_id="flt-003", tail="N103TA")
"""

from __future__ import annotations

import logging
import sys
from typing import Any

import structlog

from .context import correlation_id_ctx

# Module-level registry for the service name set at startup
_SERVICE_NAME: str = "unknown"
_OPERATOR_ID_CTX_VAR: Any = None  # injected lazily to avoid circular deps


def _inject_mandatory_fields(
    logger: Any,  # noqa: ARG001
    method_name: str,  # noqa: ARG001
    event_dict: dict[str, Any],
) -> dict[str, Any]:
    """structlog processor: inject mandatory fields into every event."""
    event_dict.setdefault("service", _SERVICE_NAME)
    event_dict.setdefault("correlation_id", correlation_id_ctx.get() or "")
    # operator_id is injected by the auth middleware if available
    event_dict.setdefault("operator_id", "")
    return event_dict


def configure_logging(
    service: str,
    level: str = "INFO",
    json_output: bool = True,
) -> None:
    """
    Call once at service startup — typically in main.py before app creation.

    Args:
        service:     Service name written to every log line (e.g. "dispatch").
        level:       Minimum log level string (DEBUG / INFO / WARNING / ERROR).
        json_output: True → newline-delimited JSON (prod). False → pretty console (local).
    """
    global _SERVICE_NAME
    _SERVICE_NAME = service

    shared_processors: list[Any] = [
        structlog.contextvars.merge_contextvars,
        _inject_mandatory_fields,
        structlog.stdlib.add_log_level,
        structlog.stdlib.add_logger_name,
        structlog.processors.TimeStamper(fmt="iso", utc=True, key="timestamp"),
        structlog.processors.StackInfoRenderer(),
        structlog.processors.ExceptionRenderer(),
    ]

    if json_output:
        renderer: Any = structlog.processors.JSONRenderer()
    else:
        renderer = structlog.dev.ConsoleRenderer(colors=True)

    structlog.configure(
        processors=[
            *shared_processors,
            structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
        ],
        logger_factory=structlog.stdlib.LoggerFactory(),
        wrapper_class=structlog.stdlib.BoundLogger,
        cache_logger_on_first_use=True,
    )

    formatter = structlog.stdlib.ProcessorFormatter(
        processors=[
            structlog.stdlib.ProcessorFormatter.remove_processors_meta,
            *shared_processors,
            renderer,
        ],
    )

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)

    root_logger = logging.getLogger()
    root_logger.handlers.clear()
    root_logger.addHandler(handler)
    root_logger.setLevel(level.upper())

    # Silence noisy third-party loggers
    for noisy in ("uvicorn.access", "httpx", "httpcore"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


def get_logger(name: str | None = None) -> structlog.stdlib.BoundLogger:
    """Return a bound structlog logger. Use module __name__ for `name`."""
    return structlog.get_logger(name)
