package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/your-org/used-tools-marketplace/internal/payment"
)

// providerFactory builds the payment.Provider adapter for one provider code.
// isProd is the authoritative operating mode resolved from the database.
type providerFactory func(s *PaymentService, ctx context.Context, isProd bool) (payment.Provider, error)

// paymentProviderRegistry maps a provider code to its adapter factory.
// Adding a provider (CBE, Safaricom, …) is one entry in this map — the payment
// flows in payment_service.go never change (open/closed principle).
var paymentProviderRegistry = map[string]providerFactory{
	"demo_mock":     newDemoMockAdapter,
	"telebirr":      newTelebirrAdapter,
	"ethio_telecom": newEthioTelecomAdapter,
	"cbe":           newCBEAdapter,
}

func newDemoMockAdapter(s *PaymentService, _ context.Context, isProd bool) (payment.Provider, error) {
	if isProd {
		return nil, errors.New("demo_mock adapter is strictly forbidden in production mode")
	}
	return payment.NewDemoMockAdapter(s.baseURL), nil
}

func newTelebirrAdapter(s *PaymentService, ctx context.Context, isProd bool) (payment.Provider, error) {
	cfg, err := s.paymentRepo.GetProviderConfigByCode(ctx, "telebirr")
	if err != nil || cfg == nil {
		return nil, errors.New("telebirr provider configuration not found")
	}
	decryptedKey, _ := s.paymentRepo.GetDecryptedAppKey(ctx, "telebirr")
	return payment.NewTelebirrAdapter(payment.TelebirrAdapterConfig{
		AppID:       cfg.AppID,
		AppKey:      decryptedKey,
		ShortCode:   cfg.ShortCode,
		APIEndpoint: cfg.APIEndpoint,
		NotifyURL:   cfg.NotifyURL,
		ReturnURL:   cfg.ReturnURL,
		IsProd:      isProd,
	}), nil
}

func newEthioTelecomAdapter(s *PaymentService, ctx context.Context, isProd bool) (payment.Provider, error) {
	cfg, err := s.paymentRepo.GetProviderConfigByCode(ctx, "ethio_telecom")
	if err != nil || cfg == nil {
		return nil, errors.New("ethio telecom provider configuration not found")
	}
	decryptedKey, _ := s.paymentRepo.GetDecryptedAppKey(ctx, "ethio_telecom")
	return payment.NewEthioTelecomAdapter(payment.EthioTelecomAdapterConfig{
		MerchantID:  cfg.AppID,
		APIKey:      decryptedKey,
		APIEndpoint: cfg.APIEndpoint,
		NotifyURL:   cfg.NotifyURL,
		ReturnURL:   cfg.ReturnURL,
		IsProd:      isProd,
	}), nil
}

func newCBEAdapter(_ *PaymentService, _ context.Context, _ bool) (payment.Provider, error) {
	return payment.NewCBEAdapter(), nil
}

// resolveAdapter instantiates the provider adapter through the registry using
// fresh database credentials.
func (s *PaymentService) resolveAdapter(ctx context.Context, providerCode string, isProd bool) (payment.Provider, error) {
	factory, ok := paymentProviderRegistry[providerCode]
	if !ok {
		return nil, fmt.Errorf("unsupported payment provider: %s", providerCode)
	}
	return factory(s, ctx, isProd)
}
