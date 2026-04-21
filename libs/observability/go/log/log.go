// Package log provides a structured zerolog logger with mandatory fields
// that match the platform logging contract:
//
//	service        — set once at init time
//	operator_id    — injected per-request via context
//	correlation_id — injected per-request via context
//	level          — set by zerolog automatically
//	timestamp      — UTC ISO-8601
//
// Usage:
//
//	import "github.com/periapsis/periapsis/libs/observability/log"
//
//	// In main():
//	logger := log.New("acars-ingest")
//
//	// In a handler:
//	ctx = log.WithCorrelationID(ctx, correlationID)
//	ctx = log.WithOperatorID(ctx, operatorID)
//	log.FromCtx(ctx).Info().Str("tail", "N103TA").Msg("oooi_out_received")
package log

import (
	"context"
	"io"
	"os"
	"time"

	"github.com/rs/zerolog"
)

// contextKey is an unexported type to avoid key collisions in context.
type contextKey int

const (
	loggerKey        contextKey = iota
	correlationIDKey contextKey = iota
	operatorIDKey    contextKey = iota
)

// New creates a zerolog.Logger pre-bound with mandatory service and timestamp.
// In development (when ENVIRONMENT != "production") output is pretty-printed;
// otherwise it emits newline-delimited JSON.
func New(service string) zerolog.Logger {
	var w io.Writer
	env := os.Getenv("ENVIRONMENT")
	if env == "" || env == "development" {
		w = zerolog.ConsoleWriter{Out: os.Stdout, TimeFormat: time.RFC3339}
	} else {
		w = os.Stdout
	}

	zerolog.TimeFieldFormat = time.RFC3339Nano
	zerolog.TimestampFieldName = "timestamp"

	return zerolog.New(w).
		With().
		Timestamp().
		Str("service", service).
		Logger()
}

// WithCorrelationID attaches a correlation ID to the context and to a logger
// stored in that context. Retrieve it later with FromCtx.
func WithCorrelationID(ctx context.Context, correlationID string) context.Context {
	logger := fromCtxOrNop(ctx).With().Str("correlation_id", correlationID).Logger()
	ctx = context.WithValue(ctx, correlationIDKey, correlationID)
	return context.WithValue(ctx, loggerKey, logger)
}

// WithOperatorID attaches an operator ID to the context logger.
func WithOperatorID(ctx context.Context, operatorID string) context.Context {
	logger := fromCtxOrNop(ctx).With().Str("operator_id", operatorID).Logger()
	ctx = context.WithValue(ctx, operatorIDKey, operatorID)
	return context.WithValue(ctx, loggerKey, logger)
}

// FromCtx returns the logger stored in the context by WithCorrelationID /
// WithOperatorID. Falls back to a no-op logger to prevent panics.
func FromCtx(ctx context.Context) *zerolog.Logger {
	if l, ok := ctx.Value(loggerKey).(zerolog.Logger); ok {
		return &l
	}
	nop := zerolog.Nop()
	return &nop
}

// CorrelationIDFromCtx returns the correlation ID stored in the context.
func CorrelationIDFromCtx(ctx context.Context) string {
	if v, ok := ctx.Value(correlationIDKey).(string); ok {
		return v
	}
	return ""
}

// OperatorIDFromCtx returns the operator ID stored in the context.
func OperatorIDFromCtx(ctx context.Context) string {
	if v, ok := ctx.Value(operatorIDKey).(string); ok {
		return v
	}
	return ""
}

func fromCtxOrNop(ctx context.Context) zerolog.Logger {
	if l, ok := ctx.Value(loggerKey).(zerolog.Logger); ok {
		return l
	}
	return zerolog.Nop()
}
