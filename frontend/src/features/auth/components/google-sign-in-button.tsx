'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ROLE_HOME } from '@/types/role';
import { useAuthProviders, useGoogleLogin } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

/** Minimal typing of Google Identity Services (https://accounts.google.com/gsi/client). */
interface Gsi {
  accounts: { id: {
    initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: 'popup' | 'redirect'; auto_select?: boolean; use_fedcm_for_prompt?: boolean }) => void;
    renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
  } };
}
declare global { interface Window { google?: Gsi } }

const SRC = 'https://accounts.google.com/gsi/client';
let loading: Promise<void> | null = null;
function loadGsi(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { loading = null; reject(new Error('gsi')); };
    document.head.appendChild(s);
  });
  return loading;
}

/**
 * Google's own "Đăng nhập với Google" button: clicking it opens Google's sign-in in a popup window; the ID token it
 * returns is checked by Core (POST /auth/google). Hidden when Core has no GOOGLE_CLIENT_ID.
 */
export function GoogleSignInButton({ next, text = 'signin_with' }: { next?: string | null; text?: 'signin_with' | 'signup_with' | 'continue_with' }) {
  const router = useRouter();
  const providers = useAuthProviders();
  const google = useGoogleLogin();
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const clientId = providers.data?.googleClientId ?? null;
  const goRef = useRef(google.mutate);
  goRef.current = google.mutate;

  useEffect(() => {
    if (!clientId || !box.current) return;
    let cancelled = false;
    loadGsi().then(() => {
      if (cancelled || !box.current || !window.google) return;
      window.google.accounts.id.initialize({
        client_id: clientId,
        ux_mode: 'popup',
        callback: (r) => {
          if (!r.credential) return;
          goRef.current(r.credential, {
            onSuccess: (session) => router.replace(next && next.startsWith('/') && !next.startsWith('//') ? next : ROLE_HOME[session.role]),
          });
        },
      });
      box.current.innerHTML = '';
      window.google.accounts.id.renderButton(box.current, {
        type: 'standard', theme: 'outline', size: 'large', text, shape: 'rectangular', logo_alignment: 'center', locale: 'vi',
        width: Math.min(400, box.current.clientWidth || 360),
      });
    }).catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
  }, [clientId, next, router, text]);

  if (!clientId) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-3 text-[13px] text-sc-chip-text">
        <span className="h-px flex-1 bg-sc-line" /> hoặc <span className="h-px flex-1 bg-sc-line" />
      </div>
      <div ref={box} className="flex min-h-[44px] w-full justify-center" aria-busy={google.isPending} />
      {google.isPending && <p className="text-center text-[13px] text-sc-muted">Đang đăng nhập bằng Google…</p>}
      {google.error && <p role="alert" className="text-center text-[13px] text-sc-danger-text">{googleError(google.error)}</p>}
      {failed && <p role="alert" className="text-center text-[13px] text-sc-danger-text">Không tải được nút Google. Kiểm tra kết nối mạng rồi tải lại trang.</p>}
    </div>
  );
}

/** 403 (locked / waiting for approval) reads like a password login; 401/503 carry Core's own Vietnamese sentence. */
function googleError(e: unknown): string {
  const status = (e as { status?: number }).status;
  const message = (e as { message?: string }).message ?? '';
  if (status === 403) return authErrorMessage(e);
  return /[à-ỹ]/i.test(message) ? message : 'Đăng nhập Google không thành công. Hãy thử lại.';
}
