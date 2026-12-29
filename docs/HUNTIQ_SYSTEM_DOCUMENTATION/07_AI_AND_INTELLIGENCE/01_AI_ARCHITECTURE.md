# AI Architecture

**Pillar:** 07 — AI and Intelligence
**Status:** Current source review; deployment credentials and provider availability are unverified.

**Sources:** `backend/internal/ai/service.go`, `python_process.go`, `types.go`, `backend/internal/ai/python/script.py`, and `backend/internal/config/config.go`.

## Request path

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Go AI handler and service
    participant P as Python HTTP process
    participant DB as Go repository tools
    participant M as Configured AI provider
    C->>G: POST /api/ai/chat
    G->>P: POST /classify
    P-->>G: Local rule based classification
    alt rejected request or privacy intent
        G-->>C: Local reply
    else allowed request
        opt search or filters present
            G->>DB: Fetch up to 6 approved listing cards
        end
        G->>DB: Build aggregate trend summary
        G->>P: POST /chat with history and context
        loop Configured providers, in priority order
            P->>M: OpenAI-compatible chat completion
            alt provider responds
                M-->>P: Text and usage metadata
            else provider request fails before streaming
                P->>M: Try next configured provider
            end
        end
        P-->>G: Generated or local fallback response
        G-->>C: Reply, cards, browse URL, diagnostics
    end
```

The Go service owns marketplace data access. Python applies local classification and calls an external text model only for allowed requests. The model client uses one OpenAI-compatible transport with separate provider configuration. Presets cover OpenAI, Gemini, DeepSeek, and OpenRouter; a named custom endpoint supports other OpenAI-compatible services. A provider that uses a different protocol needs an adapter that implements the same client boundary.

`AI_PROVIDER=auto` tries providers that have both an API key and model configured, in `AI_PROVIDER_ORDER`. Setting a provider ID makes it the first choice; other configured providers remain available as failover. A nonempty key is considered configured, not proven valid. Authentication, quota, network, or provider errors trigger the next provider. The shared request budget is 22 seconds, below the Go supervisor's 25-second timeout. A stream can fail over only before any token reaches the caller; after that, the service reports a stream error rather than appending a second provider's answer.

For allowed requests, the Go layer calls the trend tool even when no product search is needed. Listing lookup runs when classification indicates search or browse or includes filters. The AI service attaches cards and constructs a query-scoped `/products` URL after Python returns.

## Python process boundary

`PythonSupervisor` starts `backend/internal/ai/python/script.py` on an operating-system-assigned port. It binds to `127.0.0.1`; Go generates a 24-byte random token and sends it in `X-Internal-Token`. The Python process does not query PostgreSQL; Go repository tools provide the data. The supervisor waits up to 10 seconds for startup and uses a 25-second HTTP client timeout.

The supervisor passes only an allowlist of locale, proxy, certificate, and AI provider environment variables to Python. Database, JWT, payment, and other Go process secrets are not inherited. Provider keys remain server-side and are not returned by the admin model catalog.

The checked-in `backend/Dockerfile` installs Python 3 and copies the AI package into its final Alpine image. `main.go` logs a warning if Python startup fails and continues starting the API, so deployments should verify AI health separately.

## Routes

| Method and path | Authentication | Limit |
|---|---|---|
| `POST /api/ai/chat` | Optional auth | 30 requests/minute per IP |
| `POST /api/ai/translate` | Optional auth | Same AI IP limiter |
| `GET /api/ai/health` | No auth | No AI limiter |
| `GET /api/ai/models` | Admin | No AI limiter |

The chat and translation routes are CSRF-exempt in the current route setup.

## Configuration and status

See `backend/.env.example` for provider variables and model examples. Keys are blank in that file. Existing `GEMINI_API_KEY` / `GEMINI_MODEL` and generic `AI_API_KEY` variables remain supported for deployments migrating from the single-provider setup. No deployment environment or successful provider call was verified here, so configuration should not be read as proof of live provider service.

Response fields include `tokens_used`, `latency_ms`, and `fallback_used`. They are returned to the caller; the reviewed AI path does not persist them as an evaluation time series.
