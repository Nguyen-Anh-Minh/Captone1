'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Bot, Send, Sparkles, User } from 'lucide-react';
import { ScBadge } from '@/components/sc/badge';
import { ScButton } from '@/components/sc/button';
import { ScCard } from '@/components/sc/card';
import { ScChip } from '@/components/sc/chip';
import { ScField, ScSelect } from '@/components/sc/field';

/**
 * FE-1 — AI Career Assistant theo UI Design Document v1.2, mục 2.1.14:
 * 1. Thẻ hồ sơ: avatar "A", "Nguyễn Văn A", chip kỹ năng x5
 * 2. "Việc hợp nhất": Data Analyst Intern (67%)
 * 3. "Gợi ý nhanh": chip x6 → gửi luôn câu hỏi
 * 4. Thẻ "Luyện phỏng vấn": dropdown vị trí + nút bắt đầu
 * 5. Khung chat: tiêu đề "Trợ lý AI" + chấm trạng thái, bong bóng bot/người,
 *    ô "Nhập câu hỏi của bạn ..." + nút "Gửi". Footer (qua layout).
 * Chat demo phía client (trả lời theo kịch bản) — chờ dịch vụ AI thật.
 */

interface ChatMessage {
  role: 'bot' | 'user';
  text: string;
}

const USER_SKILLS = ['Windows', 'Networking', 'SQL', 'Python', 'Office'];

const QUICK_SUGGESTIONS = [
  'Tôi nên học kỹ năng gì tiếp theo?',
  'Review CV của tôi',
  'Việc thực tập phù hợp với tôi?',
  'Cách viết cover letter?',
  'Lương fresher IT là bao nhiêu?',
  'Lộ trình Data Analyst thế nào?',
];

const INTERVIEW_ROLES = ['Data Analyst Intern', 'IT Support', 'Frontend Developer Intern', 'Software Tester'];

const CANNED_ANSWERS: { match: RegExp; reply: string }[] = [
  {
    match: /kỹ năng|skill|học/i,
    reply:
      'Dựa trên hồ sơ của bạn, 3 kỹ năng nên học tiếp theo là: SQL nâng cao (85% việc làm yêu cầu), Python (70%) và Docker (50%). Bạn có muốn mình tạo lộ trình học chi tiết cho từng kỹ năng không?',
  },
  {
    match: /cv|review|ho sơ|hồ sơ/i,
    reply:
      'Mình thấy CV của bạn khá tốt về kỹ năng, nhưng nên bổ sung: (1) số liệu kết quả cụ thể cho mỗi dự án, (2) từ khoá khớp với bản mô tả việc, (3) đưa phần "Kỹ năng" lên đầu để ATS quét dễ hơn.',
  },
  {
    match: /việc|thực tập|job|intern/i,
    reply:
      'Việc hợp nhất với bạn nhất hiện nay là Data Analyst Intern (67%). Ngoài ra có IT Support (52%) và Software Tester (48%). Vào mục "Việc làm" để nộp đơn nhé!',
  },
  {
    match: /cover letter|thư giới thiệu/i,
    reply:
      'Cover letter hiệu quả gồm 3 đoạn: mở đầu nêu vị trí + điểm mạnh nổi bật nhất; thân bài kể 1 thành tích có số liệu; kết bài thể hiện hiểu biết về công ty. Dài tối đa 1 trang nhé!',
  },
  {
    match: /lương|salary/i,
    reply:
      'Mức lương tham khảo fresher IT tại Việt Nam (2026): thực tập 3–8 triệu/tháng, fresher 8–15 triệu/tháng tuỳ vị trí. Data Analyst fresher dao động 10–15 triệu ở các thành phố lớn.',
  },
  {
    match: /lộ trình|roadmap|data analyst/i,
    reply:
      'Lộ trình Data Analyst 6 tháng: Excel nâng cao → SQL → thống kê cơ bản → Python (Pandas) → trực quan hoá (Power BI/Tableau) → dự án portfolio. Xem chi tiết ở trang "Lộ trình học" nhé!',
  },
  {
    match: /phỏng vấn|interview|luyện/i,
    reply:
      'Ok! Bắt đầu luyện phỏng vấn vị trí bạn chọn bên cạnh nhé. Mình sẽ hỏi 5 câu theo cấu trúc STAR (Tình huống - Nhiệm vụ - Hành động - Kết quả). Gõ "Bắt đầu" khi bạn sẵn sàng!',
  },
];

const BOT_GREETING =
  'Xin chào Nguyễn Văn A! 👋 Mình là Trợ lý AI của Smart Career. Mình có thể giúp bạn review CV, gợi ý việc làm phù hợp và lập lộ trình học. Bạn muốn bắt đầu từ đâu?';

export default function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: 'bot', text: BOT_GREETING }]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [practiceRole, setPracticeRole] = useState(INTERVIEW_ROLES[0]);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, typing]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;

    const next = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(next);
    setInput('');
    setTyping(true);

    setTimeout(() => {
      const hit = CANNED_ANSWERS.find((c) => c.match.test(trimmed));
      const reply =
        hit?.reply ??
        'Câu hỏi hay! Hiện mình đang ở chế độ demo nên trả lời được những chủ đề như: kỹ năng nên học, review CV, gợi ý việc làm, cover letter, mức lương và lộ trình học. Bạn thử một trong các gợi ý nhanh nhé!';
      setMessages((prev) => [...prev, { role: 'bot', text: reply }]);
      setTyping(false);
    }, 700);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    send(input);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-sc-ink">Trợ lý AI hướng nghiệp</h1>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
        {/* ===== Cột trái: hồ sơ + gợi ý + luyện phỏng vấn ===== */}
        <aside className="space-y-4">
          {/* Hồ sơ của bạn (mục 2.1.14.1–3) */}
          <ScCard className="p-5">
            <h2 className="text-sm font-bold text-sc-ink">Hồ sơ của bạn</h2>
            <div className="mt-3 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-sc-primary text-base font-extrabold text-white">
                A
              </span>
              <div>
                <p className="text-sm font-bold text-sc-ink">Nguyễn Văn A</p>
                <p className="text-xs text-sc-muted">Sinh viên CNTT — Năm 3</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {USER_SKILLS.map((s) => (
                <ScChip key={s} label={s} />
              ))}
            </div>
            <div className="mt-4 rounded-[8px] bg-sc-surface/40 p-3">
              <p className="text-xs text-sc-muted">Việc hợp nhất</p>
              <p className="mt-0.5 text-sm font-bold text-sc-primary">
                Data Analyst Intern <span className="text-sc-ink">(67%)</span>
              </p>
            </div>
          </ScCard>

          {/* Gợi ý nhanh (mục 2.1.14.4) */}
          <ScCard className="p-5">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-sc-ink">
              <Sparkles className="h-4 w-4 text-sc-primary" strokeWidth={1.8} />
              Gợi ý nhanh
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {QUICK_SUGGESTIONS.map((q) => (
                <ScChip key={q} label={q} onSelect={() => send(q)} />
              ))}
            </div>
          </ScCard>

          {/* Luyện phỏng vấn (mục 2.1.14.5) */}
          <ScCard className="p-5">
            <h2 className="text-sm font-bold text-sc-ink">Luyện phỏng vấn</h2>
            <ScField label="Chọn vị trí" htmlFor="practice-role" className="mt-3">
              <ScSelect
                id="practice-role"
                value={practiceRole}
                onChange={(e) => setPracticeRole(e.target.value)}
              >
                {INTERVIEW_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </ScSelect>
            </ScField>
            <ScButton variant="primary" fullWidth className="mt-3" onClick={() => send(`Luyện phỏng vấn ${practiceRole}`)}>
              Bắt đầu luyện tập
            </ScButton>
          </ScCard>
        </aside>

        {/* ===== Cột phải: khung chat ===== */}
        <ScCard className="flex h-[640px] flex-col">
          {/* Header chat (mục 2.1.14.6) */}
          <div className="flex items-center justify-between border-b border-sc-line px-5 py-3.5">
            <h2 className="flex items-center gap-2 text-base font-bold text-sc-ink">
              <Bot className="h-5 w-5 text-sc-primary" strokeWidth={1.8} />
              Trợ lý AI
            </h2>
            <span className="inline-flex items-center gap-1.5 text-xs text-sc-muted">
              <span className="h-2 w-2 rounded-full bg-sc-success-text" />
              Đang hoạt động
            </span>
          </div>

          {/* Vùng bong bóng chat (mục 2.1.14.7–8) */}
          <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                    m.role === 'bot' ? 'bg-sc-primary text-white' : 'bg-sc-surface text-sc-primary'
                  }`}
                >
                  {m.role === 'bot' ? <Bot className="h-4 w-4" /> : <User className="h-4 w-4" />}
                </span>
                <div
                  className={`max-w-[75%] rounded-[8px] px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.role === 'bot'
                      ? 'bg-[#F5F7FB] text-sc-ink'
                      : 'bg-sc-primary text-white'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {typing && (
              <div className="flex gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sc-primary text-white">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="rounded-[8px] bg-[#F5F7FB] px-3.5 py-2.5 text-sm text-sc-muted">
                  Đang soạn<span className="animate-pulse">...</span>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Ô nhập + Gửi (mục 2.1.14.9–10) */}
          <form onSubmit={submit} className="flex items-center gap-2.5 border-t border-sc-line px-5 py-3.5">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập câu hỏi của bạn ..."
              aria-label="Nhập câu hỏi của bạn"
              className="w-full rounded-[4px] border-[0.5px] border-sc-input-line bg-white px-3.5 py-2.5 text-sm text-sc-ink outline-none transition-shadow placeholder:text-sc-placeholder focus:ring-2 focus:ring-sc-primary/25"
            />
            <ScButton type="submit" variant="primary" leftIcon={<Send className="h-4 w-4" />} disabled={typing}>
              Gửi
            </ScButton>
          </form>
        </ScCard>
      </div>

      {/* Demo note */}
      <p className="mt-4 text-center text-xs text-sc-muted">
        <ScBadge kind="match" icon={null}>DEMO</ScBadge>{' '}
        Trợ lý trả lời theo kịch bản mẫu — sẽ kết nối dịch vụ AI thật ở sprint sau.
      </p>
    </div>
  );
}
