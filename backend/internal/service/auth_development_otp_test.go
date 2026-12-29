package service

import "testing"

func TestExposeDevelopmentOTPOnlyRunsInDevelopmentAndNotifiesConsole(t *testing.T) {
	var gotPhone, gotCode, gotPurpose string
	devService := &AuthService{
		devMode: true,
		otpObserver: func(phone, code, purpose string) {
			gotPhone, gotCode, gotPurpose = phone, code, purpose
		},
	}
	if !devService.exposeDevelopmentOTP("+251911000000", "123456", "register") {
		t.Fatal("development OTP should be handled by the dev console")
	}
	if gotPhone != "+251911000000" || gotCode != "123456" || gotPurpose != "register" {
		t.Fatalf("dev observer got phone=%q code=%q purpose=%q", gotPhone, gotCode, gotPurpose)
	}

	productionService := &AuthService{}
	if productionService.exposeDevelopmentOTP("+251911000000", "123456", "register") {
		t.Fatal("production must not expose a development OTP")
	}
}
