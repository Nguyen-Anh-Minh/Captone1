'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Loader2, Send } from 'lucide-react';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { cn } from '@/utils/cn';
import { useAssistantChat } from '../api/assistant-api';
import type { ChatMessage } from '../types';

const QUICK_PROMPTS = [
  'Mình còn thiếu kỹ năng gì?',
  'Góp ý hồ sơ CV',
  'Công việc nào phù hợp với mình nhất?',
  'Đơn ứng tuyển của mình thế nào?',
  'Mức lương của công việc như thế nào?',
  'Tạo lộ trình học cho mình',
];

const GREETING: ChatMessage = {
  id: 'greeting',
  role: 'assistant',
  content:
    'Xin chào! Mình là trợ lý AI của Smart Career. Mình giúp bạn về kỹ năng, lộ trình học, CV, đơn ứng tuyển và luyện phỏng vấn.',
};

const MAX_LENGTH = 1000;

let nextId = 0;
const newId = () => `m${Date.now()}-${(nextId += 1)}`;

/** "Trợ lý AI" (UI Design Document v1.2, 2.1.14), powered by the server-side Gemini gateway. */
/** `sidebarTop`: composed by the app layer (e.g. the student's profile card), so this feature stays independent. */
export function AssistantChat({ sidebarTop }: { sidebarTop?: ReactNode }) {
  const chat = useAssistantChat();
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [draft, setDraft] = useState('');
  const [conversationId, setConversationId] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, chat.isPending]);

  function send(text: string) {
    const message = text.trim();
    if (!message || chat.isPending) return;
    setMessages((prev) => [...prev, { id: newId(), role: 'user', content: message }]);
    setDraft('');
    chat.mutate(
      { message, conversationId },
      {
        onSuccess: (res) => {
          if (res) setConversationId(res.conversationId);
          setMessages((prev) => [
            ...prev,
            { id: newId(), role: 'assistant', content: res.reply },
          ]);
        },
        onError: (e) =>
          setMessages((prev) => [
            ...prev,
            { id: newId(), role: 'assistant', system: true, content: `Không gửi được câu hỏi: ${e.message}` },
          ]),
      },
    );
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    send(draft);
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <aside className="space-y-5">
        {sidebarTop}
        <ScCard className="p-5">
          <h2 className="text-[18px] font-bold text-sc-primary">Gợi ý nhanh</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((p) => (
              <ScChip key={p} label={p} onSelect={chat.isPending ? undefined : () => send(p)} />
            ))}
          </div>
        </ScCard>
        <p className="px-1 text-[12px] leading-relaxed text-sc-muted">
          AI chỉ gợi ý, quyết định phụ thuộc vào bạn. Thông tin cá nhân (tên, SĐT, email…) được che trước khi gửi cho AI.
        </p>
      </aside>

      <ScCard className="flex h-[calc(100vh-240px)] min-h-[560px] flex-col">
        <header className="flex items-center gap-2.5 px-6 pb-2 pt-5">
          <span className="h-3 w-3 rounded-full bg-sc-success-text" aria-hidden="true" />
          <h1 className="text-[18px] font-bold text-sc-primary">Trợ lý AI</h1>
        </header>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-6 py-3" aria-live="polite">
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {chat.isPending && (
            <div className="flex items-center gap-2 text-[13px] text-sc-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
              Trợ lý đang trả lời…
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-3 px-6 pb-6 pt-3">
          <label htmlFor="assistant-input" className="sr-only">
            Nhập câu hỏi
          </label>
          <textarea
            id="assistant-input"
            rows={1}
            maxLength={MAX_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
            placeholder="Nhập câu hỏi của bạn ..."
            className="h-11 w-full resize-none rounded-[10px] border border-sc-line bg-white px-4 py-2.5 text-[14px] text-sc-ink outline-none placeholder:text-sc-placeholder focus:border-sc-primary"
          />
          <ScButton type="submit" disabled={!draft.trim() || chat.isPending} className="h-11 w-24 shrink-0" leftIcon={<Send className="h-4 w-4" />}>
            Gửi
          </ScButton>
        </form>
      </ScCard>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user';
  return (
    <div className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
      <p
        className={cn(
          'max-w-[80%] whitespace-pre-line px-4 py-2.5 text-[14px] leading-relaxed',
          mine && 'rounded-2xl rounded-br-md bg-sc-primary text-white',
          !mine && !message.system && 'rounded-2xl rounded-bl-md bg-sc-info-bg text-sc-ink',
          message.system && 'rounded-2xl border border-sc-error-bg bg-white text-sc-danger-text',
        )}
      >
        {message.content}
      </p>
    </div>
  );
}
