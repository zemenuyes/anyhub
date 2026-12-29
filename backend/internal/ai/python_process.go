package ai

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

type PythonSupervisor struct {
	cmd       *exec.Cmd
	port      int
	authToken string
	baseURL   string
	httpClient  *http.Client
	// streamClient carries no overall timeout: a streamed chat answer legitimately
	// outlives the fixed request budget and is bounded by the caller's context.
	streamClient  *http.Client
	mu            sync.RWMutex
	stopped       bool
	aiProviderEnv map[string]string
}

// startupTimeout bounds how long Go waits for the Python engine to publish the
// loopback port it bound.
const startupTimeout = 10 * time.Second

func NewPythonSupervisor(providerEnv map[string]string) *PythonSupervisor {
	return &PythonSupervisor{
		httpClient: &http.Client{
			Timeout: 25 * time.Second,
		},
		streamClient:  &http.Client{},
		aiProviderEnv: providerEnv,
	}
}

func (p *PythonSupervisor) Start() error {
	p.mu.Lock()
	defer p.mu.Unlock()

	if p.cmd != nil && p.cmd.Process != nil {
		return nil
	}

	tokenBytes := make([]byte, 24)
	if _, err := rand.Read(tokenBytes); err != nil {
		return fmt.Errorf("failed to generate random auth token: %w", err)
	}
	p.authToken = hex.EncodeToString(tokenBytes)

	pyBin, err := findPythonBinary()
	if err != nil {
		return err
	}

	scriptPath, policyPath, err := resolveScriptAndPolicyPaths()
	if err != nil {
		return err
	}

	args := []string{
		scriptPath,
		"--port", "0",
		"--auth-token", p.authToken,
		"--policy", policyPath,
	}
	cmd := exec.Command(pyBin, args...)
	// The Python service needs the AI provider settings, but must not inherit
	// unrelated application secrets such as database and session credentials.
	env := pythonChildEnvironment()
	for key, value := range p.aiProviderEnv {
		env = append(env, key+"="+value)
	}
	cmd.Env = env

	stdout, err := cmd.StdoutPipe()
	if err != nil {
		return fmt.Errorf("failed to get stdout pipe for python: %w", err)
	}
	cmd.Stderr = os.Stderr

	if err := cmd.Start(); err != nil {
		return fmt.Errorf("failed to start python ai process: %w", err)
	}
	p.cmd = cmd
	p.stopped = false

	portChan := make(chan int, 1)
	errChan := make(chan error, 1)

	go func() {
		scanner := bufio.NewScanner(stdout)
		foundPort := false
		for scanner.Scan() {
			line := scanner.Text()
			if !foundPort && strings.HasPrefix(line, "HUNTIQ_AI_PORT=") {
				pStr := strings.TrimPrefix(line, "HUNTIQ_AI_PORT=")
				port, err := strconv.Atoi(strings.TrimSpace(pStr))
				if err == nil && port > 0 {
					foundPort = true
					portChan <- port
				}
			}
		}
		if !foundPort {
			if err := scanner.Err(); err != nil {
				errChan <- err
			} else {
				errChan <- fmt.Errorf("python process exited without publishing port")
			}
		}
	}()

	select {
	case port := <-portChan:
		p.port = port
		p.baseURL = fmt.Sprintf("http://127.0.0.1:%d", port)
		log.Printf("[HUNTIQ AI] Python AI process successfully initialized on %s (PID: %d)", p.baseURL, cmd.Process.Pid)
	case err := <-errChan:
		p.abortStartLocked(cmd)
		return fmt.Errorf("python ai startup failed: %w", err)
	case <-time.After(startupTimeout):
		p.abortStartLocked(cmd)
		return fmt.Errorf("timeout waiting for python ai startup (%s)", startupTimeout)
	}

	// Verify health check
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	if err := p.healthCheck(ctx); err != nil {
		log.Printf("[HUNTIQ AI] Initial health check warning: %v", err)
	}

	return nil
}

// abortStartLocked tears down a process that never published its port and
// clears the supervisor state so a later Start can retry. Callers hold p.mu.
func (p *PythonSupervisor) abortStartLocked(cmd *exec.Cmd) {
	if cmd != nil && cmd.Process != nil {
		_ = cmd.Process.Kill()
		_, _ = cmd.Process.Wait()
	}
	p.cmd = nil
	p.port = 0
	p.baseURL = ""
	p.stopped = false
}

func pythonChildEnvironment() []string {
	keys := []string{
		"PATH", "LANG", "LC_ALL", "SSL_CERT_FILE", "SSL_CERT_DIR",
		"REQUESTS_CA_BUNDLE", "CURL_CA_BUNDLE",
		"HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "NO_PROXY",
		"http_proxy", "https_proxy", "all_proxy", "no_proxy",
	}
	env := make([]string, 0, len(keys))
	for _, key := range keys {
		if value, ok := os.LookupEnv(key); ok {
			env = append(env, key+"="+value)
		}
	}
	return env
}

func (p *PythonSupervisor) healthCheck(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.baseURL+"/health", nil)
	if err != nil {
		return err
	}
	req.Header.Set("X-Internal-Token", p.authToken)

	resp, err := p.httpClient.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("health check returned status %d", resp.StatusCode)
	}
	return nil
}

func (p *PythonSupervisor) Classify(ctx context.Context, req ClassifyRequest) (*ClassifyResponse, error) {
	p.mu.RLock()
	baseURL := p.baseURL
	token := p.authToken
	p.mu.RUnlock()

	if baseURL == "" {
		return nil, fmt.Errorf("python ai engine is not running")
	}

	bodyBytes, err := json.Marshal(req)
	if err != nil {
		return nil, err
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/classify", bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-Internal-Token", token)

	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("error contacting python ai engine: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("python ai engine error (%d): %s", resp.StatusCode, string(b))
	}

	var res ClassifyResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, fmt.Errorf("invalid json from python ai engine: %w", err)
	}
	return &res, nil
}

func (p *PythonSupervisor) Chat(ctx context.Context, req PythonChatRequest) (*ChatResponse, error) {
	p.mu.RLock()
	baseURL := p.baseURL
	token := p.authToken
	p.mu.RUnlock()

	if baseURL == "" {
		return nil, fmt.Errorf("python ai engine is not running")
	}

	bodyBytes, err := json.Marshal(req)
	if err != nil {
		return nil, err
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/chat", bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-Internal-Token", token)

	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("error contacting python ai engine: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("python ai engine error (%d): %s", resp.StatusCode, string(b))
	}

	var res ChatResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, fmt.Errorf("invalid json from python ai engine: %w", err)
	}
	return &res, nil
}

func (p *PythonSupervisor) ChatStream(ctx context.Context, req PythonChatRequest, onToken func(string)) (*ChatResponse, error) {
	p.mu.RLock()
	baseURL := p.baseURL
	token := p.authToken
	p.mu.RUnlock()
	if baseURL == "" {
		return nil, fmt.Errorf("python ai engine is not running")
	}

	req.Stream = true
	bodyBytes, err := json.Marshal(req)
	if err != nil {
		return nil, err
	}
	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/chat", bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-Internal-Token", token)

	resp, err := p.streamClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("error contacting python ai engine: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("python ai engine error (%d): %s", resp.StatusCode, string(body))
	}

	if !strings.Contains(resp.Header.Get("Content-Type"), "application/x-ndjson") {
		var result ChatResponse
		if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
			return nil, fmt.Errorf("invalid json from python ai engine: %w", err)
		}
		return &result, nil
	}

	var result *ChatResponse
	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 4096), 1024*1024)
	for scanner.Scan() {
		var event struct {
			Type     string        `json:"type"`
			Token    string        `json:"token"`
			Error    string        `json:"error"`
			Response *ChatResponse `json:"response"`
		}
		if err := json.Unmarshal(scanner.Bytes(), &event); err != nil {
			return nil, fmt.Errorf("invalid event from python ai engine: %w", err)
		}
		switch event.Type {
		case "token":
			if onToken != nil && event.Token != "" {
				onToken(event.Token)
			}
		case "error":
			return nil, fmt.Errorf("python ai engine stream error: %s", event.Error)
		case "done":
			result = event.Response
		}
	}
	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("error reading streamed AI response: %w", err)
	}
	if result == nil {
		return nil, fmt.Errorf("python ai engine stream ended without a final response")
	}
	return result, nil
}

func (p *PythonSupervisor) Models(ctx context.Context) ([]string, error) {
	p.mu.RLock()
	baseURL := p.baseURL
	token := p.authToken
	p.mu.RUnlock()
	if baseURL == "" {
		return nil, fmt.Errorf("python ai engine is not running")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, baseURL+"/models", nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("X-Internal-Token", token)
	resp, err := p.httpClient.Do(req)
	if err != nil {
		return nil, fmt.Errorf("error contacting python ai engine: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("python ai engine model list returned status %d", resp.StatusCode)
	}
	var result struct {
		Models []string `json:"models"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&result); err != nil {
		return nil, fmt.Errorf("invalid model list from python ai engine: %w", err)
	}
	return result.Models, nil
}

func (p *PythonSupervisor) Translate(ctx context.Context, req TranslateRequest) (*TranslateResponse, error) {
	p.mu.RLock()
	baseURL := p.baseURL
	token := p.authToken
	p.mu.RUnlock()

	if baseURL == "" {
		return nil, fmt.Errorf("python ai engine is not running")
	}

	bodyBytes, err := json.Marshal(req)
	if err != nil {
		return nil, err
	}

	httpReq, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/translate", bytes.NewReader(bodyBytes))
	if err != nil {
		return nil, err
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("X-Internal-Token", token)

	resp, err := p.httpClient.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("error contacting python ai engine: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(resp.Body)
		return nil, fmt.Errorf("python ai engine error (%d): %s", resp.StatusCode, string(b))
	}

	var res TranslateResponse
	if err := json.NewDecoder(resp.Body).Decode(&res); err != nil {
		return nil, fmt.Errorf("invalid json from python ai engine: %w", err)
	}
	return &res, nil
}

func (p *PythonSupervisor) Stop() {
	p.mu.Lock()
	if p.stopped || p.cmd == nil || p.cmd.Process == nil {
		p.mu.Unlock()
		return
	}
	cmd := p.cmd
	baseURL := p.baseURL
	token := p.authToken
	p.stopped = true
	// Release the lock before the graceful-shutdown round trip so in-flight
	// requests are not blocked behind a process that is going away anyway.
	p.mu.Unlock()

	log.Println("[HUNTIQ AI] Stopping Python AI process gracefully...")

	// Attempt graceful shutdown endpoint
	if baseURL != "" {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		req, err := http.NewRequestWithContext(ctx, http.MethodPost, baseURL+"/shutdown", nil)
		if err == nil {
			req.Header.Set("X-Internal-Token", token)
			_, _ = p.httpClient.Do(req)
		}
		cancel()
	}

	done := make(chan error, 1)
	go func() {
		done <- cmd.Wait()
	}()

	select {
	case <-done:
		log.Println("[HUNTIQ AI] Python AI process stopped cleanly.")
	case <-time.After(3 * time.Second):
		log.Println("[HUNTIQ AI] Python process did not exit in time; killing process...")
		_ = cmd.Process.Kill()
		_, _ = cmd.Process.Wait()
	}

	// Clear the handle so a subsequent Start can bring the engine back up.
	p.mu.Lock()
	p.cmd = nil
	p.port = 0
	p.baseURL = ""
	p.stopped = false
	p.mu.Unlock()
}

func findPythonBinary() (string, error) {
	for _, bin := range []string{"python3", "python"} {
		p, err := exec.LookPath(bin)
		if err == nil && p != "" {
			return p, nil
		}
	}
	return "", fmt.Errorf("no python3 or python binary found in PATH")
}

func resolveScriptAndPolicyPaths() (string, string, error) {
	dir, err := os.Getwd()
	if err != nil {
		dir = "."
	}

	var scriptPath string
	for i := 0; i < 6; i++ {
		try1 := filepath.Join(dir, "backend", "internal", "ai", "python", "script.py")
		if _, err := os.Stat(try1); err == nil {
			scriptPath = try1
			break
		}
		try2 := filepath.Join(dir, "internal", "ai", "python", "script.py")
		if _, err := os.Stat(try2); err == nil {
			scriptPath = try2
			break
		}
		parent := filepath.Dir(dir)
		if parent == dir {
			break
		}
		dir = parent
	}

	if scriptPath == "" {
		return "", "", fmt.Errorf("could not locate backend/internal/ai/python/script.py")
	}

	policyPath := filepath.Join(filepath.Dir(scriptPath), "policy.json")
	if _, err := os.Stat(policyPath); err != nil {
		return "", "", fmt.Errorf("could not locate backend/internal/ai/python/policy.json at %s", policyPath)
	}

	return scriptPath, policyPath, nil
}
