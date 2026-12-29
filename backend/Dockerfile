# Multi-stage Dockerfile for HUNTIQ Go Backend API
# The builder image must satisfy the `go` directive in go.mod (1.26).
FROM golang:1.26-alpine AS builder

WORKDIR /build

RUN apk add --no-cache git ca-certificates

COPY go.mod go.sum ./
RUN go mod download

COPY . .
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-w -s" -o /build/huntiq-api ./cmd/api

# Final minimal runtime image
FROM alpine:3.20

RUN apk add --no-cache ca-certificates tzdata wget python3 \
    && addgroup -S huntiq \
    && adduser -S -G huntiq huntiq

WORKDIR /app

COPY --from=builder /build/huntiq-api /app/huntiq-api
COPY --from=builder /build/internal/ai/python /app/internal/ai/python

# Uploads directory owned by the non-root runtime user
RUN mkdir -p /app/uploads && chown -R huntiq:huntiq /app

USER huntiq

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

ENTRYPOINT ["/app/huntiq-api"]
