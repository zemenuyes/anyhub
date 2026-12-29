# Tools — Now (Development, Security & Release)

## Backend Testing
| Tool | Main Purpose |
| :--- | :--- |
| Go testing | Unit and integration tests (auth, RBAC, sessions, payments, hierarchy) |
| Go fuzzing | Edge-case testing for validators, parsers, filters, and coordinates |
| Go race detector | Detect concurrency bugs in sessions, payments, and shared state |
| Testcontainers | Run isolated real PostgreSQL instances inside Go integration tests |

## Frontend & Mobile Testing
| Tool | Main Purpose |
| :--- | :--- |
| Vitest | Component, hook, and frontend business-logic tests |
| React Testing Library | User-focused React component testing |
| Playwright | End-to-end flows, responsive mobile layouts, and Chromium/Firefox/WebKit checks |
| Real Android Device Testing | Verify real mobile touch, filters, language switcher, and small screens |
| axe-core | Automated accessibility checks |

## Database & Data Safety
| Tool | Main Purpose |
| :--- | :--- |
| PostgreSQL Migration Tests | Catch broken migrations, ordering errors, and schema drift |
| `EXPLAIN (ANALYZE, BUFFERS)` | Find slow SQL queries and missing indexes |
| `pg_stat_statements` | Track query performance statistics |
| PostgreSQL Backup & Restore Drills | Verify real data recovery after failure |

## API & Security Gates
| Tool | Main Purpose |
| :--- | :--- |
| OpenAPI + Schemathesis | Automated API contract and edge-case testing |
| Semgrep | Static code analysis and security rules |
| Trivy | Container, filesystem, and config vulnerability scanning |
| OSV-Scanner | Dependency vulnerability scanning |
| OWASP ZAP | Dynamic web and API security testing |

## Performance & Resilience (Pre-Release)
| Tool | Main Purpose |
| :--- | :--- |
| k6 | Load, stress, spike, soak, and threshold testing |
| Toxiproxy | Simulate DB, SMS, and payment network failures/timeouts |
