import { ScPage } from '@/components/sc/page';
import { KnowledgeAdmin } from '@/features/admin-knowledge/components/knowledge-admin';

export const metadata = { title: 'Quản lý tri thức nghề nghiệp | Smart Career' };

export default function Page() {
  return (
    <ScPage className="max-w-none lg:px-8">
      <KnowledgeAdmin />
    </ScPage>
  );
}
