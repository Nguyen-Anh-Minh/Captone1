import { AssistantChat } from '@/features/assistant/components/assistant-chat';
import { PageHeader } from '@/components/layout/page-header';

export const metadata = { title: 'Trợ lý AI | Smart Career' };

export default function Page() {
  return (
    <div className="space-y-6">
      <PageHeader title="Trợ lý AI" description="Hỏi đáp về kỹ năng, CV, việc làm phù hợp và lộ trình học." />
      <AssistantChat />
    </div>
  );
}
