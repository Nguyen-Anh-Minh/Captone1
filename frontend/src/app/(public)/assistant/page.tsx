import { AssistantChat } from '@/features/assistant/components/assistant-chat';
import { SignedInGate } from '../../signed-in-gate';

export const metadata = { title: 'Trợ lý AI | Smart Career' };

/** FE-1 layout (UI Design Document v1.2, 2.1.14) + FE-2 chat (POST /assistant/chat TBD on Core). */
export default function Page() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-extrabold text-sc-ink">Trợ lý AI</h1>
      <p className="mt-1 text-sm text-sc-muted">Hỏi đáp về kỹ năng, CV, việc làm phù hợp và lộ trình học.</p>
      <SignedInGate role="STUDENT">
        <AssistantChat />
      </SignedInGate>
    </div>
  );
}
