'use client';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { api, Session, setSession } from '@/lib/api';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      const s = await api<Session>('/auth/login', { method: 'POST', body: JSON.stringify({ email: f.get('email'), password: f.get('password') }) });
      setSession(s);
      router.push('/jobs');
    } catch (err) { setError((err as Error).message); }
  }
  return (
    <div className="card">
      <h1>Log in</h1>
      <form onSubmit={submit}>
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password" required />
        {error && <span className="error">{error}</span>}
        <button type="submit">Log in</button>
      </form>
    </div>
  );
}
