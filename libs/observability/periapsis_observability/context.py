"""
context.py — Async-safe correlation ID storage using contextvars.

correlation_id lives in a ContextVar so it is isolated per asyncio task /
per request without any manual threading plumbing.
"""

from __future__ import annotations

import uuid
from contextvars import ContextVar

correlation_id_ctx: ContextVar[str] = ContextVar("correlation_id", default="")


def get_correlation_id() -> str:
    """Return the active correlation ID, or generate a fresh one if none is set."""
    cid = correlation_id_ctx.get()
    if not cid:
        cid = str(uuid.uuid4())
        correlation_id_ctx.set(cid)
    return cid


def set_correlation_id(cid: str) -> None:
    """Set the correlation ID for the current request context."""
    correlation_id_ctx.set(cid)
