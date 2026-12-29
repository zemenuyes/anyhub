package config

import (
	"encoding/base64"
	"log"
	"net"
	"net/url"
	"os"
	"strconv"
	"strings"
)

type Config struct {
	DBHost                            string
	DBPort                            string
	DBUser                            string
	DBPassword                        string
	DBName                            string
	DBSSLMode                         string
	DBMaxConns                        int
	DBMinConns                        int
	AppPort                           string
	AppBaseURL                        string
	FrontendURL                       string // public frontend URL used for referral links
	JWTSecret                         string
	AllowOrigin                       string
	OTPEncryptKey                     string
	DevMode                           bool
	DevSkipMasterDataSeed             bool
	EnableDevelopmentPaymentSimulator bool
	EnableDevelopmentOTPConsole       bool
	DevelopmentTestAccountIDs         []int
	UploadDir                         string // directory for uploaded files
	MaxUploadMB                       int    // max file upload size in MB
	RedisAddr                         string // Redis server address (e.g. 127.0.0.1:6379)
	RedisPassword                     string // Redis authentication password
	RedisDB                           int    // Redis database index (default: 0)
	EnableEthiopiaGeoBlock            bool   // Restrict foreign public IP access

	// Telebirr payment integration (empty in unconfigured environments -> fails closed / unavailable)
	TelebirrAppID       string
	TelebirrAppKey      string
	TelebirrShortCode   string
	TelebirrAPIEndpoint string
	TelebirrNotifyURL   string
	TelebirrReturnURL   string

	AfroMessageAPIKey       string
	AfroMessageIdentifierID string
	AfroMessageSender       string

	// Official National ID Provider (NIDP / Fayda eKYC)
	NIDPEnabled       bool
	NIDPEndpoint      string
	NIDPClientID      string
	NIDPClientSecret  string
	NIDPWebhookSecret string
	NIDPTimeoutSec    int

	// Enterprise custom domain routing target
	UltraBaseCNAME string

	// AI Engine configuration
	AIProviderEnv map[string]string
}

func Load() *Config {
	secret := os.Getenv("JWT_SECRET")
	if secret == "" {
		log.Fatal("[FATAL] JWT_SECRET environment variable is required")
	}
	if len(secret) < 32 {
		log.Fatal("[FATAL] JWT_SECRET must be at least 32 characters long")
	}
	otpKey := os.Getenv("OTP_ENCRYPT_KEY")
	if len(otpKey) < 32 {
		log.Fatal("[FATAL] OTP_ENCRYPT_KEY environment variable is required and must be at least 32 characters long")
	}
	if _, err := base64.StdEncoding.DecodeString(otpKey); err != nil {
		log.Fatal("[FATAL] OTP_ENCRYPT_KEY must be a valid base64-encoded string")
	}

	allowOrigin := os.Getenv("ALLOW_ORIGIN")
	if allowOrigin == "" {
		log.Fatal("[FATAL] ALLOW_ORIGIN environment variable is required")
	}

	frontendURL := os.Getenv("FRONTEND_URL")
	if frontendURL == "" {
		log.Fatal("[FATAL] FRONTEND_URL environment variable is required")
	}

	devMode := os.Getenv("APP_ENV") == "development"
	if devMode {
		log.Println("[WARN] APP_ENV=development — explicitly enabled test consoles may be available. Do NOT use in production.")
	}

	appBaseURL := getEnv("APP_BASE_URL", "")
	if appBaseURL == "" {
		log.Fatal("[FATAL] APP_BASE_URL environment variable is required")
	}

	dbUser := getEnv("DB_USER", "")
	if dbUser == "" && os.Getenv("DATABASE_URL") == "" {
		log.Fatal("[FATAL] DB_USER environment variable is required (or set DATABASE_URL)")
	}
	dbName := getEnv("DB_NAME", "")
	if dbName == "" && os.Getenv("DATABASE_URL") == "" {
		log.Fatal("[FATAL] DB_NAME environment variable is required (or set DATABASE_URL)")
	}
	aiProviderEnv := loadAIProviderEnvironment()
	aiProviderMode := aiProviderMode()
	aiProviderOrder := getEnv("AI_PROVIDER_ORDER", "openai,gemini,deepseek,openrouter,custom")
	aiProviderEnv["AI_PROVIDER"] = aiProviderMode
	aiProviderEnv["AI_PROVIDER_ORDER"] = aiProviderOrder

	return &Config{
		DBHost:                            getEnv("DB_HOST", "localhost"),
		DBPort:                            getEnv("DB_PORT", "5432"),
		DBUser:                            getEnv("DB_USER", ""),
		DBPassword:                        getEnv("DB_PASSWORD", ""),
		DBName:                            getEnv("DB_NAME", ""),
		DBSSLMode:                         getEnv("DB_SSLMODE", "disable"),
		DBMaxConns:                        getEnvInt("DB_MAX_CONNS", 25),
		DBMinConns:                        getEnvInt("DB_MIN_CONNS", 5),
		AppPort:                           getEnv("APP_PORT", "8080"),
		AppBaseURL:                        appBaseURL,
		FrontendURL:                       frontendURL,
		JWTSecret:                         secret,
		AllowOrigin:                       allowOrigin,
		OTPEncryptKey:                     otpKey,
		DevMode:                           devMode,
		DevSkipMasterDataSeed:             devMode && getEnvBool("DEV_SKIP_MASTER_DATA_SEED", false),
		// Development-only consoles are gated on DevMode here so a stray
		// environment variable can never switch them on in production.
		EnableDevelopmentPaymentSimulator: devMode && getEnvBool("PAYMENT_SIMULATOR_ENABLED", false),
		EnableDevelopmentOTPConsole:       devMode && getEnvBool("DEV_OTP_CONSOLE_ENABLED", false),
		DevelopmentTestAccountIDs:         getEnvIntList("DEVELOPMENT_TEST_ACCOUNT_IDS"),
		UploadDir:                         getEnv("UPLOAD_DIR", "./uploads"),
		MaxUploadMB:                       getEnvInt("MAX_UPLOAD_MB", 20),
		RedisAddr:                         getEnv("REDIS_ADDR", ""),
		RedisPassword:                     getEnv("REDIS_PASSWORD", ""),
		RedisDB:                           getEnvInt("REDIS_DB", 0),
		EnableEthiopiaGeoBlock:            getEnvBool("ENABLE_ETHIOPIA_GEOBLOCK", false),

		TelebirrAppID:           getEnv("TELEBIRR_APP_ID", ""),
		TelebirrAppKey:          getEnv("TELEBIRR_APP_KEY", ""),
		TelebirrShortCode:       getEnv("TELEBIRR_SHORT_CODE", ""),
		TelebirrAPIEndpoint:     getEnv("TELEBIRR_API_ENDPOINT", ""),
		TelebirrNotifyURL:       getEnv("TELEBIRR_NOTIFY_URL", appBaseURL+"/api/payments/webhook/telebirr"),
		TelebirrReturnURL:       getEnv("TELEBIRR_RETURN_URL", frontendURL+"/payment/callback"),
		AfroMessageAPIKey:       getEnv("AFROMESSAGE_API_KEY", ""),
		AfroMessageIdentifierID: getEnv("AFROMESSAGE_IDENTIFIER_ID", ""),
		AfroMessageSender:       getEnv("AFROMESSAGE_SENDER", ""),

		NIDPEnabled:       getEnvBool("NIDP_ENABLED", false),
		NIDPEndpoint:      getEnv("NIDP_ENDPOINT", ""),
		NIDPClientID:      getEnv("NIDP_CLIENT_ID", ""),
		NIDPClientSecret:  getEnv("NIDP_CLIENT_SECRET", ""),
		NIDPWebhookSecret: getEnv("NIDP_WEBHOOK_SECRET", ""),
		NIDPTimeoutSec:    getEnvInt("NIDP_TIMEOUT_SEC", 15),

		UltraBaseCNAME: getEnv("ULTRA_BASE_CNAME", "domains.huntiq.et"),

		AIProviderEnv: aiProviderEnv,
	}
}

// loadAIProviderEnvironment builds the allowlisted AI settings passed to the
// isolated Python process. Provider credentials stay server-side and are not
// copied from the entire Go process environment.
func loadAIProviderEnvironment() map[string]string {
	legacyGeminiKey := strings.TrimSpace(os.Getenv("GEMINI_API_KEY"))
	legacyGenericKey := strings.TrimSpace(os.Getenv("AI_API_KEY"))
	legacyGeminiModel := getEnv("GEMINI_MODEL", "gemini-3.8-flash")
	if legacyGeminiModel == "gemini-3.5-flash" {
		legacyGeminiModel = "gemini-3.8-flash"
	}

	values := map[string]string{
		"AI_OPENAI_API_KEY":        strings.TrimSpace(os.Getenv("AI_OPENAI_API_KEY")),
		"AI_OPENAI_MODEL":          getEnv("AI_OPENAI_MODEL", "gpt-6-luna"),
		"AI_OPENAI_MODELS":         os.Getenv("AI_OPENAI_MODELS"),
		"AI_GEMINI_API_KEY":        getEnv("AI_GEMINI_API_KEY", legacyGeminiKey),
		"AI_GEMINI_MODEL":          getEnv("AI_GEMINI_MODEL", legacyGeminiModel),
		"AI_GEMINI_MODELS":         os.Getenv("AI_GEMINI_MODELS"),
		"AI_DEEPSEEK_API_KEY":      strings.TrimSpace(os.Getenv("AI_DEEPSEEK_API_KEY")),
		"AI_DEEPSEEK_MODEL":        getEnv("AI_DEEPSEEK_MODEL", "deepseek-flash"),
		"AI_DEEPSEEK_MODELS":       os.Getenv("AI_DEEPSEEK_MODELS"),
		"AI_OPENROUTER_API_KEY":    strings.TrimSpace(os.Getenv("AI_OPENROUTER_API_KEY")),
		"AI_OPENROUTER_MODEL":      getEnv("AI_OPENROUTER_MODEL", "openai/gpt-6-luna"),
		"AI_OPENROUTER_MODELS":     os.Getenv("AI_OPENROUTER_MODELS"),
		"AI_CUSTOM_NAME":           getEnv("AI_CUSTOM_NAME", "Custom AI"),
		"AI_CUSTOM_API_KEY":        strings.TrimSpace(getEnv("AI_CUSTOM_API_KEY", legacyGenericKey)),
		"AI_CUSTOM_BASE_URL":       getEnv("AI_CUSTOM_BASE_URL", getEnv("AI_BASE_URL", "")),
		"AI_CUSTOM_MODEL":          getEnv("AI_CUSTOM_MODEL", getEnv("AI_MODEL", "")),
		"AI_CUSTOM_MODELS":         getEnv("AI_CUSTOM_MODELS", os.Getenv("AI_MODELS")),
		"AI_CUSTOM_API_KEY_HEADER": getEnv("AI_CUSTOM_API_KEY_HEADER", getEnv("AI_API_KEY_HEADER", "Authorization")),
	}
	customPrefix := "Bearer "
	if configuredPrefix, ok := os.LookupEnv("AI_CUSTOM_API_KEY_PREFIX"); ok {
		customPrefix = configuredPrefix
	} else if configuredPrefix, ok := os.LookupEnv("AI_API_KEY_PREFIX"); ok {
		customPrefix = configuredPrefix
	}
	values["AI_CUSTOM_API_KEY_PREFIX"] = customPrefix
	return values
}

func aiProviderMode() string {
	if mode, ok := os.LookupEnv("AI_PROVIDER"); ok {
		mode = strings.ToLower(strings.TrimSpace(mode))
		if mode == "auto" || mode == "openai" || mode == "gemini" || mode == "deepseek" || mode == "openrouter" || mode == "custom" {
			return mode
		}
		log.Printf("[WARN] Unknown AI_PROVIDER %q; using auto", mode)
		return "auto"
	}
	// Preserve the selected provider behavior of older single-key deployments.
	if strings.TrimSpace(os.Getenv("AI_API_KEY")) != "" {
		return "custom"
	}
	if strings.TrimSpace(os.Getenv("GEMINI_API_KEY")) != "" {
		return "gemini"
	}
	return "auto"
}

// IsAllowedOrigin returns true if the request origin is permitted.
// Production allows only the configured origin. Development additionally
// allows HTTP origins hosted on localhost or a loopback IP.
func (c *Config) IsAllowedOrigin(origin string) bool {
	// Exact match — production domain
	if origin != "" && origin == c.AllowOrigin {
		return true
	}
	// Local development only — never allow arbitrary private-LAN origins.
	if c.DevMode {
		if u, err := url.Parse(origin); err == nil {
			if u.Scheme == "http" && u.Host != "" && u.Path == "" && u.Opaque == "" && u.User == nil && u.RawQuery == "" && u.Fragment == "" {
				h := u.Hostname()
				if h == "localhost" {
					return true
				}
				if ip := net.ParseIP(h); ip != nil && ip.IsLoopback() {
					return true
				}
			}
		}
	}
	return false
}

// DSN returns a libpq keyword/value connection string.
// If DATABASE_URL is set (e.g. from Nhost/Render/Heroku), it is used directly.
//
// Every value is quoted because libpq keyword parsing skips whitespace after
// "key=" and reads the next token as the value: an unquoted empty password
// (for example "password= dbname=huntiq") makes "dbname=huntiq" the password,
// silently dropping dbname and connecting to the default database instead.
func (c *Config) DSN() string {
	if url := os.Getenv("DATABASE_URL"); url != "" {
		return url
	}
	parts := []string{
		"host=" + quoteDSNValue(c.DBHost),
		"port=" + quoteDSNValue(c.DBPort),
		"user=" + quoteDSNValue(c.DBUser),
		"dbname=" + quoteDSNValue(c.DBName),
		"sslmode=" + quoteDSNValue(c.DBSSLMode),
	}
	// An empty password is omitted rather than sent as an empty value so the
	// server's configured authentication method decides.
	if c.DBPassword != "" {
		parts = append(parts, "password="+quoteDSNValue(c.DBPassword))
	}
	return strings.Join(parts, " ")
}

// quoteDSNValue wraps a value in single quotes as libpq requires for values
// containing whitespace, quotes or backslashes.
func quoteDSNValue(value string) string {
	escaped := strings.ReplaceAll(value, `\`, `\\`)
	escaped = strings.ReplaceAll(escaped, `'`, `\'`)
	return "'" + escaped + "'"
}

func getEnv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func getEnvInt(key string, fallback int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil && n > 0 {
			return n
		}
	}
	return fallback
}

// NewTestConfig returns an isolated, safe in-memory configuration for testing.
// Secret fields use ephemeral mock test values if not set in the environment.
// Live database fields default to environment variables without hardcoded fallback credentials.
func NewTestConfig() *Config {
	secret := os.Getenv("JWT_SECRET")
	if len(secret) < 32 {
		secret = "test-only-ephemeral-jwt-secret-value-32chars!"
	}
	otpKey := os.Getenv("OTP_ENCRYPT_KEY")
	if len(otpKey) < 32 {
		// Valid base64 encoding of 32 bytes of zeros for test isolation
		otpKey = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA="
	}

	return &Config{
		DBHost:                            getEnv("DB_HOST", "localhost"),
		DBPort:                            getEnv("DB_PORT", "5432"),
		DBUser:                            getEnv("DB_USER", ""),
		DBPassword:                        getEnv("DB_PASSWORD", ""),
		DBName:                            getEnv("DB_NAME", "hulubedej_db"),
		DBSSLMode:                         getEnv("DB_SSLMODE", "disable"),
		DBMaxConns:                        5,
		DBMinConns:                        1,
		AppPort:                           "8080",
		AppBaseURL:                        "http://localhost:8080",
		FrontendURL:                       "http://localhost:3000",
		JWTSecret:                         secret,
		AllowOrigin:                       "http://localhost:3000",
		OTPEncryptKey:                     otpKey,
		DevMode:                           true,
		EnableDevelopmentPaymentSimulator: false,
		EnableDevelopmentOTPConsole:       false,
		DevelopmentTestAccountIDs:         nil,
		UploadDir:                         "./uploads",
		MaxUploadMB:                       20,
		RedisAddr:                         "",
		RedisPassword:                     "",
		RedisDB:                           0,
		EnableEthiopiaGeoBlock:            false,
	}
}

func getEnvBool(key string, fallback bool) bool {
	if v := os.Getenv(key); v != "" {
		v = strings.ToLower(v)
		return v == "true" || v == "1" || v == "yes"
	}
	return fallback
}

func getEnvIntList(key string) []int {
	value := strings.TrimSpace(os.Getenv(key))
	if value == "" {
		return nil
	}
	seen := make(map[int]struct{})
	values := strings.Split(value, ",")
	result := make([]int, 0, len(values))
	for _, part := range values {
		id, err := strconv.Atoi(strings.TrimSpace(part))
		if err != nil || id <= 0 {
			continue
		}
		if _, exists := seen[id]; exists {
			continue
		}
		seen[id] = struct{}{}
		result = append(result, id)
	}
	return result
}
