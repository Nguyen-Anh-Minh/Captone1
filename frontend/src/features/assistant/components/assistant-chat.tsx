'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowUpRight, Send, Sparkles } from 'lucide-react';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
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
          <h2 className="text-[16px] font-semibold text-slate-900">Gợi ý nhanh</h2>
          <ul className="mt-2 -mx-2">
            {QUICK_PROMPTS.map((p) => (
              <li key={p}>
                <button type="button" disabled={chat.isPending} onClick={() => send(p)}
                  className="group flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-[14px] text-slate-700 transition-colors duration-fast hover:bg-sc-info-bg hover:text-sc-primary disabled:opacity-50">
                  {p}
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition-colors group-hover:text-sc-primary" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </ScCard>
        <p className="px-1 text-[12px] leading-relaxed text-sc-muted">
          AI chỉ gợi ý, quyết định phụ thuộc vào bạn. Thông tin cá nhân (tên, SĐT, email…) được che trước khi gửi cho AI.
        </p>
      </aside>

      <ScCard className="flex h-[calc(100vh-240px)] min-h-[560px] flex-col">
        <header className="flex items-center gap-3 border-b border-slate-100 px-6 py-4">
          <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-sc-primary text-white" aria-hidden="true">
            <Sparkles className="h-5 w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-sc-success-text" />
          </span>
          <div>
            <h1 className="text-[17px] font-semibold text-slate-900">Trợ lý AI</h1>
            <p className="text-[12px] text-slate-500">Kỹ năng, lộ trình học, CV, đơn ứng tuyển, phỏng vấn</p>
          </div>
        </header>

        <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-6 py-3" aria-live="polite">
          {messages.map((m) => (
            <MessageBubble key={m.id} message={m} />
          ))}
          {chat.isPending && (
            <div className="flex items-end gap-2" role="status" aria-label="Trợ lý đang trả lời">
              <BotAvatar />
              <span className="flex gap-1 rounded-2xl rounded-bl-md bg-slate-100 px-4 py-3" aria-hidden="true">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="h-2 w-2 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />
                ))}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={onSubmit} className="flex items-center gap-3 border-t border-slate-100 px-6 pb-5 pt-4">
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

function BotAvatar() {
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sc-info-bg text-sc-primary" aria-hidden="true">
      <Sparkles className="h-4 w-4" />
    </span>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const mine = message.role === 'user';
  return (
    <div className={cn('flex animate-fade-up items-end gap-2', mine ? 'justify-end' : 'justify-start')}>
      {!mine && <BotAvatar />}
      <p
        className={cn(
          'max-w-[80%] whitespace-pre-line px-4 py-2.5 text-[14px] leading-relaxed',
          mine && 'rounded-2xl rounded-br-md bg-sc-primary text-white',
          !mine && !message.system && 'rounded-2xl rounded-bl-md bg-slate-100 text-slate-800',
          message.system && 'rounded-2xl border border-sc-error-bg bg-white text-sc-danger-text',
        )}
      >
        {message.content}
      </p>
    </div>
  );
}
