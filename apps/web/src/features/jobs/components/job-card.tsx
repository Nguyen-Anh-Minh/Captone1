import type { JobSummary } from '../types';
import { formatSalary, JOB_TYPE_LABEL } from '../utils/format';

export function JobCard({ job }: { job: JobSummary }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="font-semibold text-slate-900">{job.title}</h3>
      <p className="text-sm text-slate-600">{job.company.name}</p>
      <p className="mt-2 text-sm text-slate-500">
        {JOB_TYPE_LABEL[job.jobType]} · {job.location}{job.isRemote ? ' · Remote' : ''} · {formatSalary(job)}
      </p>
    </article>
  );
}
