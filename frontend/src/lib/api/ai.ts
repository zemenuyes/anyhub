import { ApiError, fetchAPI, getCSRFToken, resolveApiUrl } from './core';
import type { AIChatRequest, AIChatResponse } from '@/types/ai';

export async function sendAIChatStream(
  req: AIChatRequest,
  onToken: (token: string) => void,
): Promise<AIChatResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/x-ndjson',
  };
  const csrf = getCSRFToken();
  if (csrf) headers['X-CSRF-Token'] = csrf;

  const res = await fetch(resolveApiUrl('/ai/chat/stream'), {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(req),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    let body: { error?: string; error_code?: string; code?: string } = {};
    try {
      body = JSON.parse(text);
    } catch {
      body.error = text || `API error: ${res.status}`;
    }
    throw new ApiError(body.error || `API error: ${res.status}`, body.error_code || body.code, res.status);
  }

  if (!res.body) throw new ApiError('Streaming response is unavailable', 'STREAM_UNAVAILABLE', res.status);

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const resultRef: { current?: AIChatResponse } = {};

  const handleLine = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as {
      type?: string;
      token?: string;
      response?: AIChatResponse;
      error?: string;
    };
    if (event.type === 'token' && event.token) onToken(event.token);
    if (event.type === 'done' && event.response) resultRef.current = event.response;
    if (event.type === 'error') throw new ApiError(event.error || 'AI request failed', 'AI_UNAVAILABLE', res.status);
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) handleLine(line);
    if (done) break;
  }
  if (buffer.trim()) handleLine(buffer);
  if (!resultRef.current) throw new ApiError('AI stream ended before the reply completed', 'STREAM_INCOMPLETE', res.status);
  return resultRef.current;
}

export async function getAIHealth(): Promise<{ status: string; service: string }> {
  return fetchAPI<{ status: string; service: string }>('/ai/health', {
    method: 'GET',
  });
}

export async function getAIModels(): Promise<string[]> {
  const result = await fetchAPI<{ models: string[] }>('/ai/models');
  return result?.models ?? [];
}

export interface TranslationResult {
  source_language: string;
  translations: {
    en: string;
    am: string;
    or: string;
    ti: string;
  };
  fallback: boolean;
}

export async function translateListingText(text: string, fromLang?: string): Promise<TranslationResult> {
  return fetchAPI<TranslationResult>('/ai/translate', {
    method: 'POST',
    body: JSON.stringify({ text, from_lang: fromLang }),
  });
}
