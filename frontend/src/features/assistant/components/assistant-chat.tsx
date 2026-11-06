'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Info, Loader2, Send, Sparkles, User } from 'lucide-react';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { cn } from '@/utils/cn';
import { ASSISTANT_API_READY, ASSISTANT_DISABLED_REPLY, useAssistantChat } from '../api/assistant-api';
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

/** "Trợ lý AI" (UI Design Document v1.2, 2.1.14). POST /assistant/chat is TBD, so replies say it is not enabled. */
export function AssistantChat() {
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
            res
              ? { id: newId(), role: 'assistant', content: res.reply }
              : { id: newId(), role: 'assistant', content: ASSISTANT_DISABLED_REPLY, system: true },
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
    <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr]">
      <aside className="space-y-4">
        <ScCard className="p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-sc-ink">
            <Sparkles className="h-4 w-4 text-sc-primary" strokeWidth={1.8} />
            Gợi ý nhanh
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((p) => (
              <ScChip key={p} label={p} onSelect={chat.isPending ? undefined : () => send(p)} />
            ))}
          </div>
        </ScCard>
        <p className="px-1 text-xs leading-relaxed text-sc-muted">
          AI chỉ gợi ý, quyết định phụ thuộc vào bạn. Thông tin cá nhân (tên, SĐT, email…) được che trước khi gửi cho AI.
        </p>
      </aside>

      <ScCard className="flex h-[calc(100vh-260px)] min-h-[520px] flex-col">
        <header className="flex items-center gap-2 border-b border-sc-line px-5 py-4">
          <span className={cn('h-2.5 w-2.5 rounded-full', ASSISTANT_API_READY ? 'bg-sc-success-text' : 'bg-sc-line')} aria-hidden="true" />
          <h2 className="text-sm font-bold text-sc-ink">Trợ lý AI</h2>
          {!ASSISTANT_API_READY && <ScBadge kind="neutral" icon={null}>Chưa được bật</ScBadge>}
        </header>

        {!ASSISTANT_API_READY && (
          <div className="mx-5 mt-4 flex items-start gap-2 rounded-[8px] bg-sc-surface/40 p-3 text-xs leading-relaxed text-sc-ink">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sc-primary" strokeWidth={1.8} />
            Tính năng Trợ lý AI chưa được bật (nhóm đang chọn nhà cung cấp AI). Bạn vẫn thử được giao diện, nhưng câu hỏi chưa được gửi tới AI.
          </div>
        )}

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {chat.isPending && (
            <div className="flex items-center gap-2 text-xs text-sc-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.8} />
              Trợ lý đang trả lời…
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-end gap-2.5 border-t border-sc-line p-4">
          <label htmlFor="assistant-input" className="sr-only">
            Nhập câu hỏi
          </label>
          <textarea
            id="assistant-input"
            rows={2}
            maxLength={MAX_LENGTH}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(draft);
              }
            }}
            placeholder="Nhập câu hỏi của bạn ... (Enter để gửi, Shift+Enter xuống dòng)"
            className="w-full resize-none rounded-[4px] border-[0.5px] border-sc-input-line bg-white px-3 py-2.5 text-sm text-sc-ink outline-none placeholder:text-sc-placeholder focus:ring-2 focus:ring-sc-primary/25"
          />
          <ScButton type="submit" disabled={!draft.trim() || chat.isPending} leftIcon={<Send className="h-4 w-4" />}>
            Gửi
          </ScButton>
        </form>
      </ScCard>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user';
  const Icon = mine ? User : Bot;
  return (
    <div className={cn('flex items-start gap-2', mine && 'flex-row-reverse')}>
      <span
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
          mine ? 'bg-sc-primary text-white' : 'bg-sc-surface text-sc-primary',
        )}
      >
        <Icon className="h-4 w-4" strokeWidth={1.8} />
      </span>
      <p
        className={cn(
          'max-w-[75%] whitespace-pre-line rounded-[12px] px-4 py-2.5 text-sm leading-relaxed',
          mine && 'bg-sc-primary text-white',
          !mine && !message.system && 'bg-sc-surface/50 text-sc-ink',
          message.system && 'border border-sc-line bg-white text-sc-muted',
        )}
      >
        {message.content}
      </p>
    </div>
  );
}
