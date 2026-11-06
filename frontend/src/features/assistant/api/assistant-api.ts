import { useMutation } from '@tanstack/react-query';
import { apiClient } from '@/lib/api-client';
import type { ChatRequest, ChatResponse } from '../types';

export function useAssistantChat() {
  return useMutation({
    mutationFn: async (input: ChatRequest): Promise<ChatResponse> => {
      return apiClient<ChatResponse>('/assistant/chat', { method: 'POST', body: JSON.stringify(input) });
    },
  });
}
