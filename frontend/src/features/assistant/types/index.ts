/**
 * Chat shapes for the AI assistant (Figma frame 9). `POST /assistant/chat` is TBD on Core/AI (BE-3);
 * these fields are the FE proposal — confirm them in docs/FEATURE_MAP.md before wiring.
 */

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  /** True for replies generated locally because the assistant is not enabled yet. */
  system?: boolean;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
}

export interface ChatResponse {
  conversationId: string;
  reply: string;
}
