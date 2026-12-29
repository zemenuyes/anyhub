package handlers

import (
	"context"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/your-org/used-tools-marketplace/pkg/validations"
)

type devOTPReader interface {
	Latest(ctx context.Context, phone, purpose string) (string, error)
	LatestByEmail(ctx context.Context, email, purpose string) (string, error)
}

// DevOTPHandler exposes a plain-text OTP lookup endpoint.
// ONLY registered when APP_ENV=development. Never reachable in production.
type DevOTPHandler struct {
	store devOTPReader
}

func NewDevOTPHandler(store devOTPReader) *DevOTPHandler {
	return &DevOTPHandler{store: store}
}

// GET /api/dev/otp?phone=0911223344&purpose=login
// GET /api/dev/otp?email=admin@habeshamarket.com&purpose=login
//
// Returns the most recent unexpired plain OTP for dev testing.
// Responds with 404 if no active OTP exists.
func (h *DevOTPHandler) GetOTP(c *fiber.Ctx) error {
	phone := strings.TrimSpace(c.Query("phone"))
	email := strings.TrimSpace(c.Query("email"))
	purpose := strings.ToLower(strings.TrimSpace(c.Query("purpose", "login")))
	if purpose == "" {
		purpose = "login"
	}
	ctx := c.Context()

	var code string

	if phone != "" {
		// Check the canonical phone first, then the input as stored by older dev rows.
		candidates := make([]string, 0, 2)
		if normalized := validations.ValidateEthiopianPhone(phone); normalized.Valid {
			candidates = append(candidates, normalized.Normalized)
		}
		if len(candidates) == 0 || candidates[0] != phone {
			candidates = append(candidates, phone)
		}
		for _, candidate := range candidates {
			found, err := h.store.Latest(ctx, candidate, purpose)
			if err != nil {
				return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
					"success": false,
					"error":   "development OTP lookup unavailable",
				})
			}
			if found != "" {
				code = found
				break
			}
		}
	} else if email != "" {
		found, err := h.store.LatestByEmail(ctx, email, purpose)
		if err != nil {
			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"success": false,
				"error":   "development OTP lookup unavailable",
			})
		}
		code = found
	}

	if code == "" {
		return c.Status(404).JSON(fiber.Map{
			"success": false,
			"error":   "no active OTP found — request a new OTP first, then call this endpoint",
		})
	}

	return c.JSON(fiber.Map{
		"success": true,
		"data": fiber.Map{
			"code":    code,
			"purpose": purpose,
			"note":    "DEV MODE ONLY — this endpoint is never available in production",
		},
	})
}
