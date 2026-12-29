# Pillar 07 — AI and Intelligence: Domain Index

**Pillar:** 07 — AI and Intelligence
**Status:** Current source review; production provider state and quality are unverified.

**Code sources:** `backend/internal/ai/`, `backend/internal/ai/python/script.py`, `backend/internal/ai/python/policy.json`

## Scope

The AI API combines a Go request handler and database tools with a supervised Python HTTP process. Python performs local language detection, rule based intent checks, parameter extraction, and optional Gemini calls. The Go service supplies approved listing cards and aggregate marketplace signals.

The checked-in backend Dockerfile installs Python 3 and includes `backend/internal/ai/python/script.py` and `backend/internal/ai/python/policy.json`. The API logs a warning and continues if Python cannot start, so deployments should verify the AI health endpoint. Provider credentials and reachability remain deployment-dependent.

## Documents

| File | Coverage |
|---|---|
| `01_AI_ARCHITECTURE.md` | Go/Python request path and process boundary |
| `02_GEMINI_INTEGRATION/` | Provider calls, model selection, usage fields, and failure paths |
| `03_PROMPT_AND_CONTEXT_ENGINEERING/` | Database context, prompt construction, and policy file status |
| `04_AI_GOVERNANCE/` | Implemented checks and their limits |
| `05_INTELLIGENT_CLASSIFICATION.md` | Rule based routing and extraction |
| `06_SEMANTIC_MATCHING.md` | Query cleanup and listing search |
| `07_RECOMMENDATION_INTELLIGENCE.md` | Listing cards and aggregate signals |
| `08_MULTILINGUAL_AI.md` | Language heuristics and translation behavior |
| `09_AI_MONITORING_AND_EVALUATION.md` | Health route and returned diagnostics |
| `10_AI_FAILURE_HANDLING.md` | Fallbacks and operational failure modes |

## Implementation status

| Capability | Source status |
|---|---|
| Python classification and parameter extraction | Implemented as deterministic rules and heuristics |
| Gemini chat and translation client | Implemented; live provider operation unverified |
| English, Amharic, Tigrinya, and Afaan Oromo handling | Detection and prompt paths implemented; quality not measured here |
| Approved listing lookup and aggregate trend context | Implemented through Go repositories |
| Translation fallback | Implemented; returns the original text in each language field when translation fails |
| Health endpoint | Implemented |
| Persistent AI evaluation metrics or automatic retraining | No implementation found in the reviewed AI path |
| Streaming responses | No implementation found |

`policy.json` includes many desired behaviors. The presence of a policy value does not by itself mean the runtime enforces it; see the governance and prompt documents.
