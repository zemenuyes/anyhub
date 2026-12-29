package handlers

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"testing"

	"github.com/gofiber/fiber/v2"
)

type fakeDevOTPReader struct {
	phone   string
	email   string
	purpose string
	code    string
	err     error
}

func (f *fakeDevOTPReader) Latest(_ context.Context, phone, purpose string) (string, error) {
	if f.err != nil {
		return "", f.err
	}
	if phone == f.phone && purpose == f.purpose {
		return f.code, nil
	}
	return "", nil
}

func (f *fakeDevOTPReader) LatestByEmail(_ context.Context, email, purpose string) (string, error) {
	if f.err != nil {
		return "", f.err
	}
	if email == f.email && purpose == f.purpose {
		return f.code, nil
	}
	return "", nil
}

func TestDevOTPHandlerFindsRegistrationOTPByNormalizedPhoneAndReturnsCodeField(t *testing.T) {
	reader := &fakeDevOTPReader{phone: "+251911000000", purpose: "register", code: "123456"}
	app := fiber.New()
	app.Get("/api/dev/otp", NewDevOTPHandler(reader).GetOTP)

	req := httptest.NewRequest("GET", "/api/dev/otp?phone=0911000000&purpose=register", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, fiber.StatusOK)
	}

	var body struct {
		Success bool `json:"success"`
		Data    struct {
			Code    string `json:"code"`
			Purpose string `json:"purpose"`
		} `json:"data"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if !body.Success || body.Data.Code != "123456" || body.Data.Purpose != "register" {
		t.Fatalf("unexpected dev OTP response: %+v", body)
	}
}

func TestDevOTPHandlerReportsStoreErrorsInsteadOfNoActiveOTP(t *testing.T) {
	reader := &fakeDevOTPReader{err: errors.New("database unavailable")}
	app := fiber.New()
	app.Get("/api/dev/otp", NewDevOTPHandler(reader).GetOTP)

	req := httptest.NewRequest("GET", "/api/dev/otp?phone=+251911000000&purpose=register", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("request failed: %v", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != fiber.StatusInternalServerError {
		t.Fatalf("status = %d, want %d", resp.StatusCode, fiber.StatusInternalServerError)
	}
}
