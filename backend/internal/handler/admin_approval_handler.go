package handlers

import (
	"errors"
	"strconv"

	"github.com/gofiber/fiber/v2"
	"github.com/your-org/used-tools-marketplace/internal/models"
	"github.com/your-org/used-tools-marketplace/internal/service"
	"github.com/your-org/used-tools-marketplace/pkg/response"
)

type AdminApprovalHandler struct{ svc *service.AdminApprovalService }

func NewAdminApprovalHandler(svc *service.AdminApprovalService) *AdminApprovalHandler {
	return &AdminApprovalHandler{svc: svc}
}

func (h *AdminApprovalHandler) List(c *fiber.Ctx) error {
	adminID, err := mustUserID(c)
	if err != nil {
		return err
	}
	limit, err := strconv.Atoi(c.Query("limit", "50"))
	if err != nil {
		return response.BadRequest(c, "limit must be a number")
	}
	requests, err := h.svc.List(c.Context(), adminID, c.Query("status"), limit)
	if err != nil {
		if errors.Is(err, service.ErrApprovalInvalidStatus) {
			return response.BadRequest(c, err.Error())
		}
		return response.InternalError(c, err)
	}
	return response.OKList(c, requests)
}

func (h *AdminApprovalHandler) Policies(c *fiber.Ctx) error {
	adminID, err := mustUserID(c)
	if err != nil {
		return err
	}
	policies, err := h.svc.Policies(c.Context(), adminID)
	if err != nil {
		return response.InternalError(c, err)
	}
	return response.OKList(c, policies)
}

func (h *AdminApprovalHandler) Create(c *fiber.Ctx) error {
	adminID, err := mustUserID(c)
	if err != nil {
		return err
	}
	var input models.CreateAdminApprovalRequest
	if err := c.BodyParser(&input); err != nil {
		return response.BadRequest(c, "invalid request body")
	}
	request, err := h.svc.Create(c.Context(), adminID, input)
	if err != nil {
		return h.writeServiceError(c, err)
	}
	return response.Created(c, request)
}

func (h *AdminApprovalHandler) Decide(c *fiber.Ctx) error {
	adminID, err := mustUserID(c)
	if err != nil {
		return err
	}
	requestID, err := strconv.ParseInt(c.Params("id"), 10, 64)
	if err != nil || requestID <= 0 {
		return response.BadRequest(c, "invalid approval request id")
	}
	var body struct {
		Decision string `json:"decision"`
		Reason   string `json:"reason"`
	}
	if err := c.BodyParser(&body); err != nil {
		return response.BadRequest(c, "invalid request body")
	}
	request, err := h.svc.Decide(c.Context(), requestID, adminID, body.Decision, body.Reason)
	if err != nil {
		return h.writeServiceError(c, err)
	}
	return response.OK(c, request)
}

// clientApprovalErrors lists the workflow errors that map to a 400 response.
var clientApprovalErrors = []error{
	service.ErrApprovalNotPending,
	service.ErrApprovalSelfDecision,
	service.ErrApprovalAlreadyDecided,
	service.ErrApprovalActionUnavailable,
	service.ErrApprovalPolicyUnavailable,
	service.ErrApprovalDecisionInvalid,
	service.ErrApprovalIdempotencyKey,
	service.ErrApprovalEvidenceLimit,
	service.ErrApprovalEvidenceRef,
	service.ErrApprovalInvalidStatus,
	service.ErrApprovalCreateFields,
	service.ErrApprovalDecisionReason,
	service.ErrApprovalIdempotencyConflict,
	service.ErrApprovalAuthorityUnavailable,
}

func (h *AdminApprovalHandler) writeServiceError(c *fiber.Ctx, err error) error {
	if errors.Is(err, service.ErrApprovalPermissionDenied) {
		return response.Forbidden(c, "required action permission is not granted")
	}
	if errors.Is(err, service.ErrApprovalNotFound) {
		return response.NotFound(c, "approval request not found")
	}
	// Validation and state conflicts return client errors without exposing SQL
	// details. Repository errors are logged and normalized.
	for _, clientErr := range clientApprovalErrors {
		if errors.Is(err, clientErr) {
			return response.BadRequest(c, err.Error())
		}
	}
	return response.InternalError(c, err)
}
