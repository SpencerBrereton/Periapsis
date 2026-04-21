"""
tracing.py — OpenTelemetry SDK initialisation.

Exports traces to an OTLP gRPC collector. In local dev this is the
otel-collector container defined in docker-compose.yml.

Usage:
    from periapsis_observability import configure_tracing

    configure_tracing(
        service_name="dispatch",
        otlp_endpoint="http://otel-collector:4317",   # from env
        environment="development",
    )
"""

from __future__ import annotations

import os

from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter
from opentelemetry.semconv.resource import ResourceAttributes


def configure_tracing(
    service_name: str,
    otlp_endpoint: str | None = None,
    environment: str = "development",
    console_fallback: bool = False,
) -> trace.Tracer:
    """
    Initialise the global OTel TracerProvider and return a tracer for the service.

    In local dev (OTLP_ENDPOINT unset) traces are written to stdout unless
    `console_fallback=False`, in which case a no-op provider is used — keeping
    the hot path free of overhead when the collector is absent.

    Args:
        service_name:    Populates `service.name` in every span.
        otlp_endpoint:   gRPC OTLP collector URL. Falls back to OTLP_ENDPOINT env var.
        environment:     Populates `deployment.environment` resource attribute.
        console_fallback: Write spans to stdout if OTLP unavailable (dev only).
    """
    endpoint = otlp_endpoint or os.getenv("OTLP_ENDPOINT", "")

    resource = Resource.create(
        {
            ResourceAttributes.SERVICE_NAME: service_name,
            ResourceAttributes.DEPLOYMENT_ENVIRONMENT: environment,
        }
    )

    provider = TracerProvider(resource=resource)

    if endpoint:
        exporter = OTLPSpanExporter(endpoint=endpoint, insecure=True)
        provider.add_span_processor(BatchSpanProcessor(exporter))
    elif console_fallback:
        provider.add_span_processor(BatchSpanProcessor(ConsoleSpanExporter()))

    trace.set_tracer_provider(provider)
    return trace.get_tracer(service_name)
