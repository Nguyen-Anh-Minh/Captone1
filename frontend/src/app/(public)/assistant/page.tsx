import { ScPage } from '@/components/sc/page';
import { AssistantChat } from '@/features/assistant/components/assistant-chat';
import { SignedInGate } from '../../signed-in-gate';
import { AssistantProfileCard } from './assistant-profile-card';

export const metadata = { title: 'Trợ lý AI | Smart Career' };

/** Figma "9. Trợ lý AI": profile + quick prompts on the left, the chat on the right. */
export default function Page() {
  return (
    <ScPage>
      <SignedInGate role="STUDENT">
        <AssistantChat sidebarTop={<AssistantProfileCard />} />
      </SignedInGate>
    </ScPage>
  );
}
