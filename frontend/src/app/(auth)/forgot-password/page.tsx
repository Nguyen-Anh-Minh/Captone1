'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BrandLogo } from '@/components/ui/brand-logo';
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
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Column: Navy Blue Panel */}
      <div className="md:w-5/12 bg-[#162E6B] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden shrink-0">
        <div className="space-y-8 relative z-10">
          <BrandLogo variant="light" size="md" />

          <div className="space-y-3 pt-6">
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Đừng lo lắng!<br />Chúng tôi sẽ giúp<br />bạn khôi phục mật<br />khẩu
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm">
              Vui lòng nhập email hoặc số điện thoại đã đăng ký với tài khoản của bạn.
            </p>
          </div>
        </div>

        {/* Vector Padlock and Key Illustration */}
        <div className="relative mt-8 flex justify-center items-end">
          <div className="relative w-64 h-56 flex items-center justify-center">
            {/* Background circular glowing shape */}
            <div className="absolute inset-0 rounded-full bg-blue-600/30 scale-90" />

            {/* Lock and Key SVG */}
            <svg viewBox="0 0 160 160" className="w-40 h-40 relative z-10">
              {/* Padlock Body */}
              <rect x="45" y="65" width="70" height="60" rx="10" fill="#0F204E" stroke="#FFFFFF" strokeWidth="2.5" />
              {/* Shackle */}
              <path
                d="M58,65 L58,45 C58,32 102,32 102,45 L102,65"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="5"
                strokeLinecap="round"
              />
              {/* Keyhole */}
              <circle cx="80" cy="90" r="6" fill="#FFFFFF" />
              <polygon points="78,92 82,92 84,106 76,106" fill="#FFFFFF" />

              {/* Key */}
              <g transform="translate(100, 60) rotate(-35)">
                <circle cx="20" cy="10" r="10" fill="none" stroke="#FFFFFF" strokeWidth="3" />
                <line x1="20" y1="20" x2="20" y2="45" stroke="#FFFFFF" strokeWidth="3" />
                <line x1="20" y1="35" x2="28" y2="35" stroke="#FFFFFF" strokeWidth="3" />
                <line x1="20" y1="42" x2="26" y2="42" stroke="#FFFFFF" strokeWidth="3" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* Right Column: Forgot Password Form */}
      <div className="md:w-7/12 bg-white flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[420px] space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#162E6B]">Quên mật khẩu</h2>
            <p className="text-xs sm:text-sm text-slate-500">Nhập thông tin để đặt lại mật khẩu</p>
          </div>

          {sent ? (
            <div className="space-y-4 text-center py-6 bg-blue-50 rounded-xl p-6 border border-blue-200">
              <CheckCircle2 className="h-10 w-10 text-blue-600 mx-auto" />
              <h3 className="font-bold text-navy-900 text-lg">Mã xác nhận đã được gửi!</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Vui lòng kiểm tra hộp thư hoặc tin nhắn tại <strong>{contact}</strong> để tiến hành đặt lại mật khẩu.
              </p>
              <Link href="/login" className="inline-block mt-2">
                <button className="rounded-lg bg-[#162E6B] text-white px-6 py-2.5 text-xs font-bold shadow">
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
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#162E6B] focus:outline-none"
                />
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="submit"
                  className="w-full rounded-lg bg-[#162E6B] hover:bg-[#0F204E] text-white py-2.5 text-sm font-bold transition-all shadow-md cursor-pointer"
                >
                  Gửi mã xác nhận
                </button>

                <Link href="/login" className="block w-full">
                  <button
                    type="button"
                    className="w-full rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 py-2.5 text-sm font-semibold transition-all cursor-pointer"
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

