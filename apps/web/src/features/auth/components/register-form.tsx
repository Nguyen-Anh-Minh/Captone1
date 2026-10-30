'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import type { RegisterInput } from '../types';
import { useRegister } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

export function RegisterForm() {
  const register = useRegister();
  const [role, setRole] = useState<'STUDENT' | 'BUSINESS'>('STUDENT');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [mismatch, setMismatch] = useState(false);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get('password'));
    const confirm = String(form.get('confirm'));

    if (password !== confirm) {
      setMismatch(true);
      return;
    }
    setMismatch(false);

    register.mutate({
      fullName: String(form.get('fullName')),
      email: String(form.get('email')),
      password,
      role,
    });
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Left Column: Navy Blue Panel */}
      <div className="md:w-5/12 bg-[#162E6B] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden shrink-0">
        <div className="space-y-8 relative z-10">
          <BrandLogo variant="light" size="md" />

          <div className="space-y-3 pt-6">
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight">
              Bắt đầu hành trình<br />sự nghiệp của bạn
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm">
              Khám phá cơ hội, phát triển kỹ năng và chinh phục mục tiêu.
            </p>
          </div>
        </div>

        {/* Vector Milestone / Roadmap Illustration with 93% Match Badge */}
        <div className="relative mt-8 flex justify-center items-end">
          <div className="relative w-64 h-56 flex items-center justify-center">
            {/* Background circular hill */}
            <div className="absolute inset-x-4 bottom-0 h-32 rounded-t-full bg-blue-600/30" />

            {/* Document icon */}
            <div className="absolute left-6 bottom-16 bg-white rounded-lg p-2.5 shadow-md text-navy-900 border border-slate-100">
              <div className="w-6 h-1.5 bg-blue-500 rounded-full mb-1.5" />
              <div className="w-8 h-1 bg-slate-300 rounded-full mb-1" />
              <div className="w-5 h-1 bg-slate-300 rounded-full" />
            </div>

            {/* Dotted path to milestone */}
            <svg className="w-48 h-32 absolute bottom-4" viewBox="0 0 200 120">
              <path
                d="M 20 100 Q 80 50, 160 30"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="2.5"
                strokeDasharray="4 4"
              />
              <circle cx="20" cy="100" r="4" fill="#FFFFFF" />
              <circle cx="100" cy="62" r="5" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="2" />
              {/* Flag at top */}
              <line x1="160" y1="15" x2="160" y2="35" stroke="#FFFFFF" strokeWidth="2.5" />
              <polygon points="160,15 185,22 160,29" fill="#FFFFFF" />
            </svg>

            {/* Match Badge floating */}
            <div className="absolute right-8 bottom-6 bg-[#0F204E] text-[#86EFAC] text-xs font-extrabold px-3 py-1 rounded-full border border-white/20 shadow-md">
              93% Match
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: White Registration Form */}
      <div className="md:w-7/12 bg-white flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-[440px] space-y-6">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#162E6B]">Tạo tài khoản</h2>
            <p className="text-xs sm:text-sm text-slate-500">Đăng ký để trải nghiệm đầy đủ tính năng</p>
          </div>

          {/* Role Segmented Switcher */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-lg text-xs font-bold">
            <button
              type="button"
              onClick={() => setRole('STUDENT')}
              className={`py-2 rounded-md transition-all ${
                role === 'STUDENT' ? 'bg-[#162E6B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Người tìm việc
            </button>
            <button
              type="button"
              onClick={() => setRole('BUSINESS')}
              className={`py-2 rounded-md transition-all ${
                role === 'BUSINESS' ? 'bg-[#162E6B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Nhà tuyển dụng
            </button>
          </div>

          {register.isSuccess ? (
            <div className="space-y-4 text-center py-6 bg-emerald-50 rounded-xl p-6 border border-emerald-200">
              <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
              <h3 className="font-bold text-emerald-900 text-lg">Đăng ký thành công!</h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                Tài khoản của bạn đã được khởi tạo. Bạn có thể đăng nhập ngay để khám phá việc làm và phân tích CV.
              </p>
              <Link href="/login" className="inline-block mt-2">
                <button className="rounded-lg bg-[#162E6B] text-white px-6 py-2.5 text-xs font-bold shadow">
                  Đến trang đăng nhập
                </button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Họ và tên</label>
                <input
                  name="fullName"
                  type="text"
                  placeholder="Nhập họ và tên"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Email</label>
                <input
                  name="email"
                  type="email"
                  placeholder="Nhập email"
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Số điện thoại</label>
                <input
                  name="phone"
                  type="tel"
                  placeholder="Nhập số điện thoại"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Mật khẩu</label>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Nhập mật khẩu"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 pr-10 focus:border-[#162E6B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Xác nhận mật khẩu</label>
                <div className="relative">
                  <input
                    name="confirm"
                    type={showConfirm ? 'text' : 'password'}
                    placeholder="Nhập lại mật khẩu"
                    required
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 pr-10 focus:border-[#162E6B] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {mismatch && (
                <p className="text-xs text-red-600 font-semibold">Mật khẩu xác nhận không khớp!</p>
              )}

              <div className="flex items-start gap-2 pt-1">
                <input
                  type="checkbox"
                  id="agree"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  required
                  className="mt-0.5 rounded border-slate-300 text-[#162E6B] accent-[#162E6B]"
                />
                <label htmlFor="agree" className="text-[11px] text-slate-600 leading-tight cursor-pointer">
                  Tôi đồng ý với <span className="font-semibold text-slate-800">Điều khoản sử dụng</span> và{' '}
                  <span className="font-semibold text-slate-800">Chính sách bảo mật</span>
                </label>
              </div>

              {register.error && (
                <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 font-medium">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{authErrorMessage(register.error)}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={register.isPending}
                className="w-full rounded-lg bg-[#162E6B] hover:bg-[#0F204E] text-white py-2.5 text-sm font-bold transition-all shadow-md cursor-pointer mt-2"
              >
                {register.isPending ? 'Đang khởi tạo…' : 'Đăng ký'}
              </button>

              <div className="text-center text-xs text-slate-500 pt-2">
                Đã có tài khoản?{' '}
                <Link href="/login" className="font-bold text-blue-600 hover:underline">
                  Đăng nhập
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
