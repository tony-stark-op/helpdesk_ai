/**
 * TypeScript interfaces for the Agentic RAG frontend.
 */

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
  reasoningSteps?: ReasoningStep[];
  timestamp: string;
}

export interface Source {
  title: string;
  type: "internal" | "web";
  url?: string;
  content_preview?: string;
  relevance_score?: number;
}

export interface ReasoningStep {
  step: string;
  detail: string;
  status: string;
}

export interface ChatRequest {
  query: string;
  session_id: string;
}

export interface ChatResponse {
  answer: string;
  sources: Source[];
  reasoning_steps: ReasoningStep[];
  session_id: string;
}

export interface HealthResponse {
  status: string;
  collections: Record<string, number>;
  timestamp: string;
}

export interface SSEEvent {
  type: "reasoning" | "source" | "answer" | "done" | "error";
  data: Record<string, unknown>;
}

export interface SuggestionCard {
  icon: string;
  title: string;
  description: string;
  query: string;
  color: string;
}
