'use client';

import { useState } from 'react';
import Link from 'next/link';
import { AuthSidePanel } from '@/features/auth/components/auth-side-panel';
import { CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const [contact, setContact] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (contact) {
      setSent(true);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <AuthSidePanel />

      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="space-y-1">
            <h1 className="text-[32px] font-bold text-sc-primary">Quên mật khẩu</h1>
            <p className="text-[15px] text-sc-muted">Nhập thông tin để đặt lại mật khẩu</p>
          </div>

          {sent ? (
            <div className="space-y-4 text-center py-6 bg-blue-50 rounded-xl p-6 border border-blue-200">
              <CheckCircle2 className="h-10 w-10 text-blue-600 mx-auto" />
              <h3 className="font-bold text-navy-900 text-lg">Mã xác nhận đã được gửi!</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Vui lòng kiểm tra hộp thư hoặc tin nhắn tại <strong>{contact}</strong> để tiến hành đặt lại mật khẩu.
              </p>
              <Link href="/login" className="inline-block mt-2">
                <button className="rounded-lg bg-sc-primary text-white px-6 py-2.5 text-xs font-bold shadow">
                  Quay lại đăng nhập
                </button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Email hoặc số điện thoại</label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="Nhập email hoặc số điện thoại"
                  required
                  className="w-full rounded-[10px] border border-sc-input-line/60 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#162E6B] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-sc-primary hover:bg-sc-primary-hover text-white py-2.5 text-sm font-bold transition-all shadow-md cursor-pointer"
                >
                  Gửi mã xác nhận
                </button>

                <Link href="/login" className="block w-full">
                  <button
                    type="button"
                    className="w-full rounded-[10px] border border-sc-input-line/60 bg-white hover:bg-slate-50 text-slate-700 py-2.5 text-sm font-semibold transition-all cursor-pointer"
                  >
                    Quay lại đăng nhập
                  </button>
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

