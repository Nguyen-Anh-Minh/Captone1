'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Info, Loader2, SendHorizontal, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/field';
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

/** "Trợ lý AI" screen (Figma frame 9): quick prompts on the left, chat on the right. */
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
          const reply: ChatMessage = res
            ? { id: newId(), role: 'assistant', content: res.reply }
            : { id: newId(), role: 'assistant', content: ASSISTANT_DISABLED_REPLY, system: true };
          setMessages((prev) => [...prev, reply]);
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
    <div className="grid grid-cols-[280px_1fr] gap-5">
      <aside className="space-y-5">
        <section className="rounded-card border border-primary/30 bg-surface p-5 shadow-subtle">
          <h2 className="flex items-center gap-2 text-base font-semibold text-navy-800">
            <Sparkles className="h-4 w-4" strokeWidth={1.5} />
            Gợi ý nhanh
          </h2>
          <ul className="mt-3 flex flex-col items-start gap-2">
            {QUICK_PROMPTS.map((p) => (
              <li key={p}>
                <button
                  type="button"
                  onClick={() => send(p)}
                  disabled={chat.isPending}
                  className="rounded-full border border-border px-3 py-1 text-left text-xs text-slate-700 transition-colors hover:border-primary/40 hover:bg-primary-light disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                >
                  {p}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <p className="px-1 text-xs leading-relaxed text-muted">
          AI chỉ gợi ý, quyết định phụ thuộc vào bạn. Thông tin cá nhân (tên, SĐT, email…) được che trước khi gửi cho AI.
        </p>
      </aside>

      <section className="flex h-[calc(100vh-220px)] min-h-[520px] flex-col rounded-card border border-primary/30 bg-surface shadow-subtle">
        <header className="flex items-center gap-2 border-b border-border px-5 py-4">
          <span
            className={cn('h-2.5 w-2.5 rounded-full', ASSISTANT_API_READY ? 'bg-match-high' : 'bg-slate-300')}
            aria-hidden="true"
          />
          <h2 className="text-base font-semibold text-navy-800">Trợ lý AI</h2>
          {!ASSISTANT_API_READY && <span className="text-xs text-muted">· chưa được bật</span>}
        </header>

        {!ASSISTANT_API_READY && (
          <div className="mx-5 mt-4 flex items-start gap-2 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
            Tính năng Trợ lý AI chưa được bật. Bạn vẫn có thể thử giao diện, nhưng câu hỏi chưa được gửi tới AI.
          </div>
        )}

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {chat.isPending && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={1.5} />
              Trợ lý đang trả lời…
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-end gap-3 border-t border-border p-4">
          <label htmlFor="assistant-input" className="sr-only">
            Nhập câu hỏi
          </label>
          <Textarea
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
            placeholder="Hỏi về kỹ năng, CV, việc làm… (Enter để gửi, Shift+Enter xuống dòng)"
            className="resize-none"
          />
          <Button
            type="submit"
            disabled={!draft.trim() || chat.isPending}
            leftIcon={<SendHorizontal className="h-4 w-4" strokeWidth={1.5} />}
          >
            Gửi
          </Button>
        </form>
      </section>
    </div>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user';
  return (
    <div className={cn('flex gap-2', mine ? 'justify-end' : 'justify-start')}>
      {!mine && (
        <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-navy-800">
          <Bot className="h-4 w-4" strokeWidth={1.5} />
        </span>
      )}
      <p
        className={cn(
          'max-w-[75%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
          mine && 'rounded-br-sm bg-navy-800 text-white',
          !mine && !message.system && 'rounded-bl-sm bg-slate-100 text-main',
          message.system && 'rounded-bl-sm border border-amber-200 bg-amber-50 text-amber-900',
        )}
      >
        {message.content}
      </p>
    </div>
  );
}
