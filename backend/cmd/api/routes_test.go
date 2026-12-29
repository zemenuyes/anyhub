package main

import (
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v2"
	"github.com/your-org/used-tools-marketplace/internal/config"
	"github.com/your-org/used-tools-marketplace/internal/middleware"
)

func TestAdminRouteTableRegistration(t *testing.T) {
	app := fiber.New()
	deps := &AppDeps{
		Config: &config.Config{
			DevMode:                           true,
			EnableDevelopmentOTPConsole:       true,
			EnableDevelopmentPaymentSimulator: true,
		},
		MW: middleware.New("route-registration-test-secret"),
	}
	registerRoutes(app, deps)

	adminRoutes := make(map[string]struct{})
	for _, route := range app.GetRoutes() {
		if strings.HasPrefix(route.Path, "/api/admin") {
			adminRoutes[route.Method+" "+route.Path] = struct{}{}
		}
	}
	// Fiber includes implicit HEAD entries and router middleware routes in GetRoutes.
	if got, want := len(adminRoutes), 307; got != want {
		t.Fatalf("registered admin method/path pairs = %d, want %d", got, want)
	}

	for _, route := range []string{
		"POST /api/admin/login",
		"POST /api/admin/login/verify",
		"POST /api/admin/passkeys/login/begin",
		"GET /api/admin/development/test-accounts",
		"POST /api/admin/development/otp",
		"GET /api/admin/development/otp",
		"POST /api/admin/location-hierarchy",
		"POST /api/admin/category-hierarchy",
		"DELETE /api/admin/logs",
	} {
		if _, ok := adminRoutes[route]; !ok {
			t.Errorf("admin route not registered: %s", route)
		}
	}

	publicAdminRoutes := map[string]struct{}{
		"POST /api/admin/login":                     {},
		"POST /api/admin/login/verify":              {},
		"POST /api/admin/forgot-password":           {},
		"POST /api/admin/reset-password":            {},
		"POST /api/admin/passkeys/login/begin":      {},
		"POST /api/admin/auth/passkey/login/begin":  {},
		"POST /api/admin/passkeys/login/finish":     {},
		"POST /api/admin/auth/passkey/login/verify": {},
	}
	parameter := regexp.MustCompile(`:[^/]+`)
	tested := 0
	for _, route := range app.GetRoutes() {
		if !strings.HasPrefix(route.Path, "/api/admin") {
			continue
		}
		switch route.Method {
		case "GET", "POST", "PUT", "PATCH", "DELETE":
		default:
			continue
		}
		if _, isPublicLogin := publicAdminRoutes[route.Method+" "+route.Path]; isPublicLogin {
			continue
		}

		path := parameter.ReplaceAllString(route.Path, "1")
		request := httptest.NewRequest(route.Method, "http://localhost"+path, nil)
		response, err := app.Test(request, -1)
		if err != nil {
			t.Errorf("request %s %s: %v", route.Method, path, err)
			continue
		}
		_ = response.Body.Close()
		if response.StatusCode == fiber.StatusNotFound || response.StatusCode == fiber.StatusMethodNotAllowed {
			t.Errorf("registered route was not reachable: %s %s returned %d", route.Method, path, response.StatusCode)
		}
		tested++
	}
	if got, want := tested, 205; got != want {
		t.Fatalf("protected admin routes smoke-tested = %d, want %d", got, want)
	}
}
