# HUNTIQ — Master Full-System Audit, Engineering & Production Readiness

Act as a Principal Software Architect, PostgreSQL Database Architect, Senior Go Engineer, Next.js/TypeScript Engineer, Cybersecurity Engineer, and QA Specialist.

Your responsibility is to inspect, correct, integrate, and verify the entire existing HUNTIQ application until it is clean, secure, modular, fully functional, maintainable, and production-ready.

**Work sequentially, one phase and one responsibility at a time. Never skip validation or claim success without evidence.**

## 1. Core engineering rules

- Inspect the existing implementation before changing anything.
- Preserve working functionality and existing valid data.
- Use the smallest practical, clean, maintainable implementation.
- Apply SOLID, DRY, KISS, YAGNI, separation of concerns, high cohesion, and low coupling.
- Avoid duplicated logic, unnecessary files, dependencies, abstractions, and database tables.
- Use strong typing, centralized validation, consistent errors, and secure defaults.
- Never use frontend validation as a replacement for backend validation.
- Never hardcode business rules that should be centrally configurable.
- Keep development, staging, and production configurations strictly separated.
- Make changes incrementally and test each change before continuing.

## 2. Mandatory HUNTIQ business architecture

HUNTIQ is an Ethiopian horizontal brokerage and verified-listings platform, not an inventory-owning or escrow-based marketplace.

Maintain:

- One master user identity.
- One global membership: Normal, Gold, Premium, or Ultra.
- One unified dashboard.
- Multiple simultaneous activities: buyer, seller, landlord, announcer, and company representative.

Buyer and seller are not separate account types or memberships. They are activities of the same user.

A Gold user is Gold across all eligible activities; an Ultra user is Ultra across all eligible activities.

Upgrades must change the global membership. Support eligible direct upgrades, including Normal → Ultra and Gold → Ultra.

Never create separate buyer/seller upgrade systems or duplicate account identities.

Keep administrative roles and privileges completely separate from ordinary user membership.

Preserve the distinction between enquiries, brokerage requests, payments, and completed sales. Do not introduce escrow or checkout functionality without an approved requirement.

## 3. Phase 1 — Complete database audit and correction

**Start here. Do not begin major backend or frontend refactoring until the database architecture has been audited and stabilized.**

Inspect the complete PostgreSQL database:

- Actual table count and table responsibilities.
- Every table, column, relationship, and constraint.
- Primary keys and foreign keys.
- Indexes and unique constraints.
- Duplicate or overlapping tables.
- Unnecessary tables and columns.
- Missing relationships.
- Data types and nullability.
- Migration consistency.
- Query performance.
- Seed data and configuration ownership.
- Category and location structures.
- User, membership, listing, payment, and admin relationships.

Pay special attention to the current table count and the actual purpose of every table. Do not assume more tables mean better architecture or that reducing the count is automatically beneficial.

### Category architecture — highest priority

Deeply inspect the complete category and classification system.

Verify:

- Canonical category hierarchy.
- Classification systems.
- Parent-child relationships.
- Product/category mappings.
- Aliases and translations.
- Duplicate categories.
- Invalid relationships.
- Search and filtering compatibility.
- Category ownership and administrative responsibilities.
- Backend/frontend consistency.

Use one authoritative category source. Avoid duplicated category definitions, hardcoded defaults, competing JSON files, and unnecessary sample datasets.

Ensure authorized category administrators can manage the intended category data through the proper administrative interfaces.

### Database organization

Organize migrations logically into dedicated domains where compatible with the existing migration runner.

For example:

- `database/migrations/identity/`
- `database/migrations/membership/`
- `database/migrations/listings/`
- `database/migrations/categories/`
- `database/migrations/locations/`
- `database/migrations/payments/`
- `database/migrations/admin/`
- `database/migrations/security/`

Keep all authoritative schema-creation commands centralized in a clearly organized schema structure, grouped by responsibility.

Keep essential seed data separate from schema creation.

Seed only essential foundational data, especially:

- Required location hierarchy.
- Required category and classification foundations.
- Necessary system configuration.
- Essential initial administrative configuration where safely supported.

Do not seed arbitrary sample products, duplicate taxonomy, or unnecessary production data.

Locations and categories must be manageable by specifically authorized administrators, with proper validation, approval, permissions, and audit logging.

Do not break migration ordering or existing installations when organizing files. Use the existing migration framework's supported discovery and execution rules. Never run migrations destructively against existing data.

After correction, document the actual table count, table groups, responsibilities, and remaining issues.

**Verify the database before proceeding.**

## 4. Phase 2 — Complete backend engineering

Inspect every backend file, package, API, repository, service, handler, middleware, and integration.

Verify:

- Correct business logic.
- API contracts and frontend compatibility.
- Request and response validation.
- Authentication and authorization.
- Membership permissions.
- Database transaction safety.
- Error handling.
- Concurrency and race conditions.
- Duplicate submissions.
- Query efficiency.
- Logging and auditability.
- Missing or duplicated endpoints.
- Unnecessary code and dependencies.

Keep the backend modular, compact, reusable, and easy to manage.

Centralize shared business rules and validation without creating unnecessary abstraction layers.

Ensure every important operation is validated on the server.

## 5. Phase 3 — Backend security and environment configuration

Perform an independent security audit of the entire backend.

Inspect:

- Authentication and session management.
- One-active-session policy.
- Refresh token rotation and revocation.
- Password and OTP security.
- Authorization and privilege escalation.
- IDOR.
- SQL injection.
- CSRF and CORS.
- XSS-related API risks.
- File upload validation.
- Rate limiting.
- Sensitive information exposure.
- Payment callback verification.
- Administrative permissions.
- Audit logs.
- Secrets management.

Configure development, staging, and production independently.

Development tools must never accidentally become production endpoints or bypass production security.

Never expose secrets or sensitive OTP information to ordinary users.

## 6. Phase 4 — Complete frontend engineering

Inspect every frontend route, page, component, hook, context, API client, utility, form, CSS file, and navigation path.

Verify:

- Every page has a clear responsibility.
- No unnecessary duplicate workflows exist.
- All buttons and filters work.
- API contracts match the backend.
- Membership state remains synchronized.
- Permissions are correctly enforced.
- Forms have complete validation.
- Loading, empty, success, and error states are handled.
- TypeScript is strongly typed.
- CSS and shared components are reusable.
- Responsive behavior works correctly.

Keep user-facing pages mobile-first and responsive across mobile, tablet, and desktop.

**Administrative interfaces are an exception:** optimize them for large screens and desktop workflows. Do not spend unnecessary effort making admin consoles mobile-responsive, but ensure they remain usable on ordinary desktop and laptop displays.

Keep user and administrative interfaces logically separated, with clear ownership and responsibilities.

## 7. Phase 5 — Complete user journey and business validation

Test the entire application as real users would use it.

Do not merely check whether pages render. Perform actual workflow simulations.

### Registration and authentication

Test:

1. Normal user registration.
2. Input validation.
3. OTP generation and verification.
4. Login and logout.
5. Invalid OTP.
6. Expired OTP.
7. Duplicate registration.
8. Password reset.
9. Session invalidation.
10. Account security.

### Membership and national-ID verification

Test:

1. Normal registration.
2. Gold upgrade eligibility.
3. Premium upgrade eligibility.
4. Ultra upgrade eligibility.
5. Direct Normal → Ultra upgrade.
6. Gold → Ultra upgrade.
7. Payment verification.
8. Fayda/national-ID verification.
9. Verified identity and phone matching.
10. Failed, pending, and successful upgrade states.
11. Global membership consistency across all activities.

### Development versus production

Create safe development-only testing tools for:

- OTP inspection or controlled generation.
- Simulated payment responses.
- Simulated national-ID provider responses.
- Test user registration.
- Membership upgrade testing.
- Failure and retry scenarios.

These tools must be unavailable in production.

Production must use genuine provider verification and secure payment workflows. Never simulate successful real-world verification in production.

### Unified user activities

Using the same account, test:

- Buying and contacting sellers.
- Selling and managing listings.
- Publishing rental listings.
- Submitting rental enquiries.
- Publishing announcements.
- Receiving enquiries.
- Managing brokerage requests.
- Recording sales where permitted.

Never require separate buyer and seller registration or upgrades.

## 8. Phase 6 — Super Administration and security consoles

Treat Super Administration as a critical security subsystem.

Inspect the existing administration architecture thoroughly before extending it.

Verify and improve:

- Privileged role hierarchy.
- Role-based permissions.
- Administrative area separation.
- Super Administration access.
- Security administration.
- Staff permissions.
- Approval workflows.
- Sensitive operation confirmation.
- Reauthentication for critical actions.
- Audit trails.
- Session security.
- Concurrency.
- Unauthorized navigation protection.
- Direct API access protection.
- Configuration management.

Every administrative page must have one clear responsibility.

Ensure only explicitly authorized administrators can manage categories, locations, memberships, payments, users, security settings, and other protected resources.

Do not grant administrative privileges through membership upgrades.

Preserve the existing useful administration foundation and add only necessary missing capabilities.

## 9. Phase 7 — Full integration and cross-system validation

After database, backend, frontend, and administration are individually verified, test the entire system together.

Validate each important workflow across:

- Frontend.
- Backend.
- API contract.
- Database.
- Authentication.
- Authorization.
- Membership.
- Payment.
- Administration.

Check that state changes are correctly reflected everywhere.

Test failure paths, retries, duplicate requests, unauthorized requests, stale state, and concurrent operations.

Perform end-to-end simulations rather than relying only on isolated unit tests.

## 10. Phase 8 — Final verification and production readiness

Run all relevant checks.

### Backend
- `gofmt`
- `go vet`
- `go test`
- Integration tests.
- Database tests.
- Security tests.
- API tests.

### Frontend
- TypeScript type checking.
- ESLint.
- Production build.
- Component and form tests.
- API integration tests.
- Responsive validation.

### Database
- Migration verification.
- Schema integrity.
- Constraint verification.
- Seed verification.
- Query and index review.
- Existing-data preservation.

### Production
- Environment separation.
- Database connectivity.
- Secure configuration.
- CORS and allowed origins.
- HTTPS.
- Secrets.
- Health checks.
- Logging.
- Backups and recovery.

Never claim a test passed unless it actually ran successfully.

## 11. Continuous project management

Maintain:

- `AGENTS.md`
- `.ai/PROJECT_CONTEXT.md`
- `.ai/ARCHITECTURE.md`
- `.ai/BUSINESS_RULES.md`
- `.ai/DATABASE.md`
- `.ai/DECISIONS.md`
- `.ai/CURRENT_PROGRESS.md`
- `.ai/KNOWN_ISSUES.md`

At the beginning of each session, read the project instructions and latest progress.

After each completed phase, record:

- What was inspected.
- What was changed.
- Why it was changed.
- Files affected.
- Tests executed.
- Actual test results.
- Remaining issues.
- Next task.

Do not repeat completed work unnecessarily or lose previous decisions.

## 12. Execution rules

Work strictly in this order:

1. Complete repository discovery.
2. Database architecture audit and correction.
3. Backend implementation and validation.
4. Backend security and environment configuration.
5. Frontend implementation and validation.
6. Complete user registration, upgrade, and activity simulations.
7. Super Administration and security consoles.
8. Full-system integration testing.
9. Production readiness verification.

Complete each phase before proceeding to the next.

Do not make uncontrolled bulk changes.

Do not remove working features without evidence.

Do not fabricate integrations, data, or test results.

If something cannot be verified, report it explicitly.

**Final objective: Deliver a fully integrated, secure, production-ready HUNTIQ platform with a clean database, compact modular code, consistent business logic, properly separated administration, and every critical workflow verified end to end.**

BEGIN WITH COMPLETE REPOSITORY DISCOVERY. DO NOT MODIFY THE DATABASE OR REWRITE CODE BEFORE UNDERSTANDING THE EXISTING SYSTEM.