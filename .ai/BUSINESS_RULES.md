# HUNTIQ — Business Rules (verified against code)

## 1. One account, many activities
- A single `users` row is the identity. Capabilities (`buyer`, `seller`, `landlord`, `renter`, …)
  are attributes of that account — there is no separate buyer/seller membership.
- `AuthContext` derives capabilities from the session claims; `RequireRole` middleware treats an
  explicit capability list as authoritative (403 when a capability was revoked).
- Seller ↔ landlord are linked: having `seller` implies `landlord` and vice-versa.

## 2. Membership tiers (global)
`normal` (0) < `gold` (1) < `premium` (2) < `ultra` (3) — rank in
`backend/pkg/constants` (`TierRank`, `MeetsRequiredTier`) and mirrored in
`frontend/src/lib/constants/tiers.ts`.
- Membership belongs to the account and governs every eligible activity.
- Direct upgrades are allowed: normal→gold/premium/ultra, gold→premium/ultra, premium→ultra
  (`constants.IsValidProgressiveTransition`).
- The backend resolves the tier from the DB; the frontend value is never trusted.

## 3. Listing modes
`listing_type` ∈ `sale` | `rent` | `announce`.
- **sale** – positive price required.
- **rent** – `rental_price`, `rental_duration_value`, `rental_duration_unit`, `available_from` required;
  `price` is synchronised from `rental_price`.
- **announce** – price may be 0; description up to `max_description_length` (default 5000).
- Images: minimum `min_images_per_listing` (default 2) except announcements.
- Per-tier image quota: `normal_max_images` 2 / `gold` 7 / `premium` 20 / `ultra` 35.
- Per-tier active listing quota: entitlement `max_active_listings` (fallback 5).
- A seller cannot restrict a listing to a buyer tier above their own.
- Custom URLs / social links on sale & rent are Gold/Premium/Ultra only (announcements: all).

## 4. Fees (database-driven)
`platform_settings` keys, with code defaults in `pkg/constants/fees.go`:
| key | default |
|---|---|
| `normal_startup_fee` | 1.0 % |
| `gold_startup_fee` | 0.5 % |
| `premium_startup_fee` | 0.25 % |
| `ultra_startup_fee` | 0.75 % |
| `normal_weekly_increment` | 0.5 % |
| `gold_weekly_increment` | 0.25 % |
| `premium_weekly_increment` | 0.1 % |
| `ultra_weekly_increment` | 0.05 % |
| `listing_free_weeks` | 1 |
| `broker_fee_rate` | 2.0 % |
| `referral_commission_rate` | 1.2 % |

`fee_service.CalculateListingFeeWithSettings` is the single calculation:
`totalWeeks = ceil(days/7)`, `billableWeeks = max(0, totalWeeks - freeWeeks)`,
`totalFee% = startup + billableWeeks * weeklyIncrement`.

## 5. Payments
- Providers are DB-configured and resolved through `payment_provider_registry.go`
  (`demo_mock`, `telebirr`, `ethio_telecom`, `cbe`). Telebirr is the initial production target.
- A payment is only “paid” when provider evidence or an authorized manual admin approval exists.
- Duplicate callbacks are idempotent; orders already in a terminal state are not re-processed.
- No escrow, no holding of customer funds, no shopping cart.

## 6. Enquiries vs sales
- Contact/enquiry requests are rate-limited (5 per 24h per requester) and governed by the owner's
  contact-privacy settings (`private` / `approval` / `public`).
- An enquiry, brokerage request or payment preference is **not** a completed transaction.
- Recording a sale is a separate seller action.

## 7. Identity verification (Fayda / NIDP)
- `fayda_service` / `nidp_service` support a development simulation. A successful national-ID
  verification must come from provider evidence; simulation must never be reported as verified.
- Verified identity gates the paid membership upgrades per `membership_plans.requires_national_id`.

## 8. Administration
- Admin privileges come from explicit RBAC roles/permissions, never from membership tier.
- `platform_owner` / `super` cannot be provisioned over the API; they require bootstrap.
- Privileged actions write audit rows; role changes and suspensions revoke active sessions.

## 9. Sessions
- One active session per account: the last successful login wins across devices; cookies are
  HttpOnly with CSRF double-submit; multiple tabs of the same browser share the one session.
</content>
