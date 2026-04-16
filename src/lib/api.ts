/**
 * Backend API client with SSE streaming support.
 */

import { ChatResponse, HealthResponse, SSEEvent } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Send a chat message and get a complete response.
 */
export async function sendMessage(
  query: string,
  sessionId: string
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, session_id: sessionId }),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

/**
 * Stream chat response via SSE for real-time reasoning updates.
 */
export async function streamMessage(
  query: string,
  sessionId: string,
  onEvent: (event: SSEEvent) => void
): Promise<void> {
  const response = await fetch(`${API_BASE}/api/chat/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, session_id: sessionId }),
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.status} ${response.statusText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error("No response body");

  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";

    for (const line of lines) {
      if (line.startsWith("data: ")) {
        try {
          const data = JSON.parse(line.slice(6));
          onEvent(data as SSEEvent);
        } catch {
          // Skip malformed data
        }
      }
    }
  }
}

/**
 * Check API health status.
 */
export async function checkHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE}/api/health`);
  if (!response.ok) throw new Error("API unavailable");
  return response.json();
}

/**
 * Trigger document ingestion.
 */
export async function ingestDocuments(): Promise<{ status: string; message: string }> {
  const response = await fetch(`${API_BASE}/api/ingest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });

  if (!response.ok) throw new Error("Ingestion failed");
  return response.json();
}

/**
 * Get all past chat sessions.
 */
export async function fetchSessions(): Promise<
  { sessions: { session_id: string; title: string; timestamp: string }[] }
> {
  const response = await fetch(`${API_BASE}/api/sessions`);
  if (!response.ok) throw new Error("Failed to fetch sessions");
  return response.json();
}

/**
 * Get conversation history for a session.
 */
export async function fetchHistory(
  sessionId: string
): Promise<{ session_id: string; messages: { role: string; content: string; timestamp: string }[] }> {
  const response = await fetch(`${API_BASE}/api/history/${sessionId}`);
  if (!response.ok) throw new Error("Failed to fetch history");
  return response.json();
}

/**
 * Delete a session.
 */
export async function deleteSession(sessionId: string): Promise<void> {
  const response = await fetch(`${API_BASE}/api/sessions/${sessionId}`, {
    method: "DELETE",
  });
  if (!response.ok) throw new Error("Failed to delete session");
}
