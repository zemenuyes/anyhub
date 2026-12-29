# Tools — Production & Later

## Production Observability (Monitoring & Diagnostics)
| Tool | Main Purpose |
| :--- | :--- |
| Prometheus | Collect metrics and system monitoring data |
| Grafana | Dashboards and metric visualization |
| OpenTelemetry | Distributed tracing and instrumentation (introduce progressively) |
| Alerting | Notify operators on latency, error, or outage thresholds |
| Centralized Structured Logging | Searchable production logs for debugging and audits |

## Optional / Deferred (Adopt When Needed)
| Tool | Main Purpose |
| :--- | :--- |
| Pact | Consumer/provider contract testing when frontend/backend or external APIs evolve independently |
| Chaos Mesh | Fault injection once running on Kubernetes |
| Distributed Load Generation | Multi-node k6 load testing when single-node capacity is exceeded |
| Advanced Distributed Tracing | Full cross-service trace analysis as architecture scales |
