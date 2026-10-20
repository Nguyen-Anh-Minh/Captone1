'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

type Job = { id: string; title: string; location: string; jobType: string; company: { name: string } };

export default function JobsPage() {
  const [q, setQ] = useState('');
  const [jobs, setJobs] = useState<Job[] | null>(null);
  const [error, setError] = useState('');

  const load = (query = q) =>
    api<{ items: Job[] }>(`/jobs?q=${encodeURIComponent(query)}`)
      .then((r) => { setJobs(r.items); setError(''); })
      .catch((e: Error) => setError(e.message));

  useEffect(() => { load(''); }, []);

  return (
    <>
      <h1>Jobs</h1>
      <div className="card" style={{ display: 'flex', gap: 8 }}>
        <input style={{ flex: 1 }} placeholder="Position, skill or keyword" value={q} onChange={(e) => setQ(e.target.value)} />
        <button onClick={() => load()}>Search</button>
      </div>
      {error && <p className="error">{error}</p>}
      {jobs === null && !error && <p className="muted">Loading…</p>}
      {jobs?.length === 0 && <p className="muted">No jobs match your search.</p>}
      {jobs?.map((j) => (
        <div className="card" key={j.id}>
          <strong>{j.title}</strong>
          <div className="muted">{j.company.name} · {j.location} · {j.jobType}</div>
        </div>
      ))}
    </>
  );
}
