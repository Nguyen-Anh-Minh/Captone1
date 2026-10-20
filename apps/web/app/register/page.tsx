'use client';
import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { api } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('password') !== f.get('confirm')) return setError('Passwords do not match');
    try {
      await api('/auth/register', { method: 'POST', body: JSON.stringify({
        fullName: f.get('fullName'), email: f.get('email'), password: f.get('password'), role: f.get('role'),
      }) });
      router.push('/login');
    } catch (err) { setError((err as Error).message); }
  }
  return (
    <div className="card">
      <h1>Create account</h1>
      <form onSubmit={submit}>
        <select name="role" defaultValue="STUDENT">
          <option value="STUDENT">Job seeker (student)</option>
          <option value="BUSINESS">Recruiter (company)</option>
        </select>
        <input name="fullName" placeholder="Full name" required />
        <input name="email" type="email" placeholder="Email" required />
        <input name="password" type="password" placeholder="Password (min 8)" minLength={8} required />
        <input name="confirm" type="password" placeholder="Confirm password" required />
        {error && <span className="error">{error}</span>}
        <button type="submit">Sign up</button>
      </form>
    </div>
  );
}
