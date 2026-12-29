# Model Configuration

**Pillar:** 07 — AI and Intelligence
**Status:** Provider configuration source review; live provider support is unverified.

**Sources:** `backend/.env.example`, `backend/internal/config/config.go`, `backend/internal/ai/python_process.go`, and `backend/internal/ai/python/script.py`.

## Provider options

| Provider ID | API key variable | Model variable | Endpoint |
|---|---|---|---|
| `openai` | `AI_OPENAI_API_KEY` | `AI_OPENAI_MODEL` | OpenAI API |
| `gemini` | `AI_GEMINI_API_KEY` | `AI_GEMINI_MODEL` | Gemini OpenAI-compatible endpoint |
| `deepseek` | `AI_DEEPSEEK_API_KEY` | `AI_DEEPSEEK_MODEL` | DeepSeek API |
| `openrouter` | `AI_OPENROUTER_API_KEY` | `AI_OPENROUTER_MODEL` | OpenRouter API |
| `custom` | `AI_CUSTOM_API_KEY` | `AI_CUSTOM_MODEL` | `AI_CUSTOM_BASE_URL` |

Model examples are included in `backend/.env.example`. Provider model catalogs and availability can change; deployments should set and verify the model they intend to use. OpenRouter model identifiers use the provider/model form.

## Selection behavior

| Setting | Default | Behavior |
|---|---|---|
| `AI_PROVIDER` | `auto` | `auto` selects from configured providers; a provider ID makes it the first choice |
| `AI_PROVIDER_ORDER` | `openai,gemini,deepseek,openrouter,custom` | Priority used in automatic mode and after the selected provider fails |
| `AI_CUSTOM_NAME` | `Custom AI` | Display label for the custom provider; for example `HUNTIQ` |
| `AI_CUSTOM_API_KEY_HEADER` | `Authorization` | Header name for custom provider authentication |
| `AI_CUSTOM_API_KEY_PREFIX` | `Bearer ` | Prefix added before the custom API key |

A provider is attempted only when its API key, endpoint, and model are configured. The application treats key presence as configuration only; it learns whether the key and provider work by making a request. Failure before any stream token is sent moves to the next configured provider. Requests share a 22-second failover budget.

## Backward compatibility

`GEMINI_API_KEY` and `GEMINI_MODEL` map to Gemini. Generic `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`, `AI_MODELS`, `AI_API_KEY_HEADER`, and `AI_API_KEY_PREFIX` map to the custom provider. Existing single-provider deployments keep that provider as the initial selection unless `AI_PROVIDER` is explicitly set.

API keys belong in the server environment or deployment secret store. Do not put them in client code, `platform_settings`, source control, or provider model responses.
