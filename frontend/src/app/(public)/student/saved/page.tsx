import { SavedJobsPage } from '@/features/jobs/components/saved-jobs';

export const metadata = { title: 'Việc đã lưu | Smart Career' };

/** Saved jobs (GET /students/me/bookmarks): also previewed on the student overview. */
export default function Page() {
  return <SavedJobsPage />;
}
