/**
 * Chat shapes for the authenticated Core endpoint backed by the internal Gemini gateway.
 */

export type ChatRole = 'user' | 'assistant';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  /** True for local UI notices, such as a network failure. */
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
