// Package validations provides centralized validation logic shared across the application.
package validations

import (
	"regexp"
	"strings"
)

// phoneCarrier describes a mobile carrier whose numbering range the platform recognises.
// Adding or enabling a carrier is a one-line data change — the validation logic never
// needs to be edited (open/closed).
type phoneCarrier struct {
	Code    string
	Name    string
	Prefix  string // first digit of the 9-digit subscriber number
	Enabled bool
}

// ethiopianCarriers is the single source of truth for accepted mobile numbering ranges.
// Safaricom (prefix 7) ships disabled until its integration is approved: flip Enabled
// to true to accept 07XXXXXXXX numbers everywhere.
var ethiopianCarriers = []phoneCarrier{
	{Code: "ethio_telecom", Name: "Ethio Telecom", Prefix: "9", Enabled: true},
	{Code: "safaricom", Name: "Safaricom Ethiopia", Prefix: "7", Enabled: false},
}

// ethioSubscriberPattern accepts the recognised Ethiopian national prefixes
// (+251, 00251, 251, 0, or bare) followed by a 9-digit subscriber number starting
// with one of the carrier prefixes listed in ethiopianCarriers.
var ethioSubscriberPattern = regexp.MustCompile(`^(?:\+251|00251|251|0)?([79]\d{8})$`)

// carrierFor returns the carrier that owns a 9-digit subscriber number.
func carrierFor(subscriber string) *phoneCarrier {
	for i := range ethiopianCarriers {
		if strings.HasPrefix(subscriber, ethiopianCarriers[i].Prefix) {
			return &ethiopianCarriers[i]
		}
	}
	return nil
}

// seededDemoSubscribers are demo/seed phone numbers that bypass the bogus-number
// heuristics so local seed data can log in. Keep in sync with internal/database/seed.go.
var seededDemoSubscribers = map[string]bool{
	"911000000": true,
	"911223344": true,
}

// PhoneResult represents the result of phone validation
type PhoneResult struct {
	Valid      bool
	Normalized string // +251XXXXXXXXX format
	Error      string
}

// IsBogusEthiopianPhone checks if a 9-digit Ethiopian subscriber number (starting with 9)
// is obviously bogus, sequential, or repeated dummy input.
func IsBogusEthiopianPhone(sub string) bool {
	if len(sub) != 9 {
		return true
	}
	if seededDemoSubscribers[sub] {
		return false
	}

	// 1. Suffix all identical (e.g. 900000000, 911111111, 999999999)
	suffix := sub[1:]
	allSameSuffix := true
	for i := 1; i < len(suffix); i++ {
		if suffix[i] != suffix[0] {
			allSameSuffix = false
			break
		}
	}
	if allSameSuffix {
		return true
	}

	// 2. Less than 3 unique digits total in the 9-digit number
	digitSet := make(map[rune]bool)
	counts := make(map[rune]int)
	for _, ch := range sub {
		digitSet[ch] = true
		counts[ch]++
	}
	if len(digitSet) <= 2 {
		return true
	}

	// 3. Any single digit appears 6+ times, or two digits each appear 4+ times (e.g. 911112222)
	fourCount := 0
	for _, c := range counts {
		if c >= 6 {
			return true
		}
		if c >= 4 {
			fourCount++
		}
	}
	if fourCount >= 2 {
		return true
	}

	// 4. 4 or more consecutive identical digits (e.g. 911112345)
	for i := 0; i <= len(sub)-4; i++ {
		if sub[i] == sub[i+1] && sub[i] == sub[i+2] && sub[i] == sub[i+3] {
			return true
		}
	}

	// 5. Consecutive ascending or descending sequence of length >= 6 (e.g. 912345678, 987654321)
	ascCount := 1
	descCount := 1
	for i := 0; i < len(sub)-1; i++ {
		diff := int(sub[i+1]) - int(sub[i])
		if diff == 1 {
			ascCount++
			if ascCount >= 6 {
				return true
			}
		} else {
			ascCount = 1
		}

		if diff == -1 {
			descCount++
			if descCount >= 6 {
				return true
			}
		} else {
			descCount = 1
		}
	}

	// 6. Repetitive block pairs (e.g. 12121212 or 11221122)
	if sub[1:5] == sub[5:9] {
		return true
	}

	return false
}

// ValidateEthiopianPhone validates and normalizes Ethiopian phone numbers.
// Supports formats: 0912345678, +251912345678, 251912345678, 912345678
// Returns normalized format: +2519XXXXXXXX
func ValidateEthiopianPhone(phone string) PhoneResult {
	if phone == "" {
		return PhoneResult{Valid: false, Error: "phone_required"}
	}

	// Clean input: remove spaces, dashes, parentheses, dots
	cleaned := strings.ReplaceAll(phone, " ", "")
	cleaned = strings.ReplaceAll(cleaned, "-", "")
	cleaned = strings.ReplaceAll(cleaned, "(", "")
	cleaned = strings.ReplaceAll(cleaned, ")", "")
	cleaned = strings.ReplaceAll(cleaned, ".", "")

	// Reject foreign country codes
	if strings.HasPrefix(cleaned, "+") && !strings.HasPrefix(cleaned, "+251") {
		return PhoneResult{Valid: false, Error: "only_ethiopian_numbers_allowed"}
	}

	matches := ethioSubscriberPattern.FindStringSubmatch(cleaned)
	if len(matches) < 2 {
		return PhoneResult{Valid: false, Error: "phone_invalid"}
	}

	subscriber := matches[len(matches)-1]

	// Carrier policy is table-driven: an unknown prefix is invalid, a known but
	// disabled carrier reports "<carrier>_not_supported" (e.g. safaricom_not_supported).
	carrier := carrierFor(subscriber)
	if carrier == nil {
		return PhoneResult{Valid: false, Error: "phone_invalid"}
	}
	if !carrier.Enabled {
		return PhoneResult{Valid: false, Error: carrier.Code + "_not_supported"}
	}

	// Check bogus or test phone number
	if IsBogusEthiopianPhone(subscriber) {
		return PhoneResult{Valid: false, Error: "phone_bogus_or_sequential"}
	}

	// Normalize to +2519XXXXXXXX
	normalized := "+251" + subscriber

	return PhoneResult{
		Valid:      true,
		Normalized: normalized,
		Error:      "",
	}
}

// IsValidPhone checks if a phone number is valid (boolean helper)
func IsValidPhone(phone string) bool {
	result := ValidateEthiopianPhone(phone)
	return result.Valid
}
