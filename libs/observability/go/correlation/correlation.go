// Package correlation provides HTTP middleware and helpers for propagating
// X-Correlation-ID through Go services.
//
// Usage (net/http):
//
//	mux := http.NewServeMux()
//	mux.HandleFunc("/api/ingest", myHandler)
//	http.ListenAndServe(":8080", correlation.Middleware(logger)(mux))
//
// Usage (outbound calls):
//
//	req, _ := http.NewRequestWithContext(ctx, "GET", url, nil)
//	correlation.InjectHeader(ctx, req)
//	resp, err := client.Do(req)
package correlation

import (
	"context"
	"net/http"

	obslog "github.com/periapsis/periapsis/libs/observability/log"

	"github.com/rs/zerolog"
	"github.com/google/uuid"
)

const Header = "X-Correlation-ID"

// Middleware returns an http.Handler that:
//  1. Reads X-Correlation-ID from the incoming request header.
//  2. Generates a UUID4 if the header is absent or empty.
//  3. Injects the ID into the request context (via obslog helpers).
//  4. Echoes the ID back in the response header.
func Middleware(base zerolog.Logger) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			cid := r.Header.Get(Header)
			if cid == "" {
				cid = uuid.NewString()
			}

			// Attach to context logger
			ctx := obslog.WithCorrelationID(r.Context(), cid)

			// Propagate forward in response
			w.Header().Set(Header, cid)

			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// InjectHeader copies the correlation ID from ctx into an outbound HTTP request
// header. Call this before all downstream HTTP calls.
func InjectHeader(ctx context.Context, req *http.Request) {
	if cid := obslog.CorrelationIDFromCtx(ctx); cid != "" {
		req.Header.Set(Header, cid)
	}
}
