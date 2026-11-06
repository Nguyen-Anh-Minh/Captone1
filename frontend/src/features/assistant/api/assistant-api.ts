import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { ChatRequest, ChatResponse } from '../types';

/**
 * `POST /assistant/chat` does not exist yet and no LLM provider is chosen (OPEN_DECISIONS §2).
 * Per docs/open-questions #3 the UI must say the feature is not enabled. Flip to true once BE-3
 * ships the endpoint; nothing else in the screen changes.
 */
export const ASSISTANT_API_READY = false;

export const ASSISTANT_DISABLED_REPLY =
  'Trợ lý AI chưa được bật trên hệ thống (nhóm đang chọn nhà cung cấp AI). Câu hỏi của bạn chưa được gửi đi. ' +
  'Trong lúc chờ, bạn có thể xem Lộ trình học để biết kỹ năng còn thiếu.';

export function useAssistantChat() {
  return useMutation({
    mutationFn: async (input: ChatRequest): Promise<ChatResponse | null> => {
      if (!ASSISTANT_API_READY) return null;
      return apiClient<ChatResponse>('/assistant/chat', { method: 'POST', body: JSON.stringify(input) });
    },
  });
}
