# AI Provider Integration

**Pillar:** 07 — AI and Intelligence
**Status:** Current source review; production provider state and quality are unverified.

**Sources:** `backend/internal/ai/python/script.py`, `backend/internal/ai/python_process.go`, `backend/internal/config/config.go`.

## Provider client

The Python client uses the standard library `urllib.request` to call an OpenAI-compatible chat completions endpoint over HTTPS. The same transport serves the OpenAI, Gemini, DeepSeek, OpenRouter, and named custom provider configurations. Gemini uses Google's OpenAI-compatible endpoint, rather than its native `generateContent` request format.

Provider names and keys are configured with server environment variables. `AI_CUSTOM_NAME`, `AI_CUSTOM_BASE_URL`, `AI_CUSTOM_API_KEY`, and `AI_CUSTOM_MODEL` allow a compatible endpoint to be added without changing the shared request flow. Providers using another API protocol need a dedicated adapter.

Credentials are passed from Go to Python through a provider-specific allowlist. The Python child no longer inherits the full Go process environment. Keys are never sent to clients or included in the admin model list; provider errors log a display name and sanitized failure detail.

## Selection and failover

`AI_PROVIDER=auto` checks configured providers in the order in `AI_PROVIDER_ORDER`. A specific provider ID moves that provider to the front, while keeping configured providers available for fallback. A provider is considered configured when its key, model, and endpoint are present; the key is validated only when a request is made.

Each AI request shares a 22-second Python provider budget. Failed requests before streaming begins can move to the next provider. Once streamed text has reached the caller, the service stops on an error rather than combining answers from multiple providers. The Go supervisor uses a 25-second HTTP timeout.

If no provider is configured, a few social intents use local replies. Other allowed intents use the existing local fallback response.

## Classification and chat

`/classify` runs local Python rules; it does not call an external provider. For allowed chat requests, Go may fetch listing cards and builds a trend summary before calling Python `/chat`. Listing facts remain sourced from Go's authorized repositories.

The `/api/ai/chat` and `/api/ai/translate` routes use optional authentication and a limit of 30 requests per minute per IP. `/api/ai/models` is admin-only. Environment support does not establish live provider availability or configured credentials.
