import { EmployerDashboard } from '@/features/employer-dashboard/components/employer-dashboard';

export const metadata = { title: 'Dashboard nhà tuyển dụng | Smart Career' };

/** HR Dashboard (MASTER PROMPT HR §7.1): replaces the old "post a job" home; the job form moved to /employer/jobs/new. */
export default function Page() {
  return <EmployerDashboard />;
}
