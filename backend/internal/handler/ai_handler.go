package handlers

import (
	"bufio"
	"encoding/json"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/your-org/used-tools-marketplace/internal/ai"
	"github.com/your-org/used-tools-marketplace/pkg/response"
)

type AIHandler struct {
	svc *ai.AIService
}

func NewAIHandler(svc *ai.AIService) *AIHandler {
	return &AIHandler{svc: svc}
}

// POST /api/ai/chat
func (h *AIHandler) Chat(c *fiber.Ctx) error {
	var req ai.ChatRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_INVALID_PAYLOAD",
			"error":      "invalid JSON payload",
		})
	}

	trimmed := strings.TrimSpace(req.Message)
	if trimmed == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_EMPTY_MESSAGE",
			"error":      "message cannot be empty",
		})
	}

	// Truncate overly long queries (safety cap at 2000 chars)
	req.Message = truncate(trimmed, 2000)

	resp, err := h.svc.ProcessQuestion(c.Context(), req)
	if err != nil {
		errStr := err.Error()
		if strings.Contains(errStr, "timeout") || strings.Contains(errStr, "deadline exceeded") {
			return c.Status(fiber.StatusGatewayTimeout).JSON(fiber.Map{
				"success":    false,
				"error_code": "ERR_TIMEOUT",
				"error":      "AI service request timed out",
			})
		}
		if strings.Contains(errStr, "python ai engine is not running") || strings.Contains(errStr, "error contacting python ai engine") {
			return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
				"success":    false,
				"error_code": "ERR_AI_SERVICE_UNAVAILABLE",
				"error":      "HUNTIQ AI standalone engine is currently unavailable",
			})
		}
		if strings.Contains(errStr, "AI_API_KEY") || strings.Contains(errStr, "AI_MODEL") || strings.Contains(errStr, "Chat API") || strings.Contains(errStr, "provider") || strings.Contains(errStr, "chat processing error") {
			return c.Status(fiber.StatusBadGateway).JSON(fiber.Map{
				"success":    false,
				"error_code": "ERR_PROVIDER_UNAVAILABLE",
				"error":      "External AI model provider is temporarily unavailable",
			})
		}
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_INTERNAL",
			"error":      errStr,
		})
	}

	return response.OK(c, resp)
}

// POST /api/ai/chat/stream sends provider tokens as soon as they arrive.
func (h *AIHandler) ChatStream(c *fiber.Ctx) error {
	var req ai.ChatRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "error": "invalid JSON payload"})
	}
	trimmed := strings.TrimSpace(req.Message)
	if trimmed == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"success": false, "error": "message cannot be empty"})
	}
	req.Message = truncate(trimmed, 2000)
	requestContext := c.Context()

	c.Set("Content-Type", "application/x-ndjson; charset=utf-8")
	c.Set("Cache-Control", "no-cache, no-transform")
	c.Set("X-Accel-Buffering", "no")
	c.Context().SetBodyStreamWriter(func(w *bufio.Writer) {
		writeEvent := func(event fiber.Map) {
			payload, err := json.Marshal(event)
			if err != nil {
				return
			}
			_, _ = w.Write(append(payload, '\n'))
			_ = w.Flush()
		}

		result, err := h.svc.ProcessQuestionStream(requestContext, req, func(token string) {
			writeEvent(fiber.Map{"type": "token", "token": token})
		})
		if err != nil {
			writeEvent(fiber.Map{"type": "error", "error": err.Error()})
			return
		}
		writeEvent(fiber.Map{"type": "done", "response": result})
	})
	return nil
}

// GET /api/ai/models exposes only model IDs; API keys and endpoints stay server-side.
func (h *AIHandler) Models(c *fiber.Ctx) error {
	models, err := h.svc.AvailableModels(c.Context())
	if err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"error":   "AI model catalog is temporarily unavailable",
		})
	}
	return response.OK(c, fiber.Map{"models": models})
}

// GET /api/ai/health
func (h *AIHandler) Health(c *fiber.Ctx) error {
	if err := h.svc.Health(c.Context()); err != nil {
		return c.Status(fiber.StatusServiceUnavailable).JSON(fiber.Map{
			"success": false,
			"status":  "degraded",
			"error":   err.Error(),
		})
	}

	return response.OK(c, fiber.Map{
		"status":  "operational",
		"service": "HUNTIQ AI Standalone Engine",
		"version": "1.0",
	})
}

// POST /api/ai/translate
func (h *AIHandler) Translate(c *fiber.Ctx) error {
	var req ai.TranslateRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_INVALID_PAYLOAD",
			"error":      "invalid JSON payload",
		})
	}

	trimmed := strings.TrimSpace(req.Text)
	if trimmed == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_EMPTY_TEXT",
			"error":      "text to translate cannot be empty",
		})
	}

	resp, err := h.svc.Translate(c.Context(), req)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"success":    false,
			"error_code": "ERR_TRANSLATION_FAILED",
			"error":      err.Error(),
		})
	}

	return response.OK(c, resp)
}
