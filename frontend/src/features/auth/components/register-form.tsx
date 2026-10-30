'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, AlertCircle, CheckCircle2, User, Building } from 'lucide-react';
import { BrandLogo } from '@/components/ui/brand-logo';
import { apiClient } from '@/lib/api-client';
import { setSession, type Session } from '@/lib/auth/session';
import { ROLE_HOME } from '@/types/role';
import { useRegister } from '../api/auth-api';
import { authErrorMessage } from '../utils/auth-messages';

export function RegisterForm() {
  const router = useRouter();
  const register = useRegister();
  const [role, setRole] = useState<'STUDENT' | 'BUSINESS'>('STUDENT');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [customError, setCustomError] = useState<string | null>(null);
  const [registeredSuccess, setRegisteredSuccess] = useState(false);
  const [isAutoLoggingIn, setIsAutoLoggingIn] = useState(false);

  // Form field states
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setCustomError(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName) {
      setCustomError('Vui lòng nhập họ và tên hoặc tên đơn vị.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@') || !trimmedEmail.includes('.')) {
      setCustomError('Vui lòng nhập định dạng email hợp lệ (ví dụ: ban@gmail.com).');
      return;
    }
    if (password.length < 8) {
      setCustomError('Mật khẩu phải chứa ít nhất 8 ký tự.');
      return;
    }
    if (password !== confirm) {
      setCustomError('Mật khẩu xác nhận không trùng khớp.');
      return;
    }
    if (!agreeTerms) {
      setCustomError('Vui lòng tích chọn đồng ý với Điều khoản sử dụng và Chính sách bảo mật.');
      return;
    }

    register.mutate(
      { fullName: trimmedName, email: trimmedEmail, password, role },
      {
        onSuccess: async () => {
          setRegisteredSuccess(true);
          setIsAutoLoggingIn(true);
          try {
            const session = await apiClient<Session>('/auth/login', {
              method: 'POST',
              body: JSON.stringify({ email: trimmedEmail, password }),
            });
            setSession(session);
            setTimeout(() => {
              router.replace(ROLE_HOME[session.role] || (role === 'BUSINESS' ? '/employer' : '/student'));
            }, 1000);
          } catch {
            setIsAutoLoggingIn(false);
          }
        },
      },
    );
  }

  // Determine active error message to display
  const displayError = customError || (register.error ? authErrorMessage(register.error) : null);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-[#FAF9F6]">
      {/* Left Column: Navy Blue Panel */}
      <div className="md:w-5/12 bg-[#162E6B] text-white p-8 sm:p-12 flex flex-col justify-between relative overflow-hidden shrink-0">
        <div className="space-y-8 relative z-10">
          <Link href="/" className="inline-block hover:opacity-90 transition-opacity">
            <BrandLogo variant="light" size="md" />
          </Link>

          <div className="space-y-3 pt-4">
            <h1 className="text-3xl sm:text-4xl font-extrabold leading-tight tracking-tight">
              Bắt đầu hành trình<br />sự nghiệp của bạn
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-sm">
              Khám phá cơ hội, phát triển kỹ năng và chinh phục mục tiêu cùng Smart Career.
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
            <p className="text-xs sm:text-sm text-slate-500">Đăng ký để trải nghiệm đầy đủ tính năng hệ thống</p>
          </div>

          {/* Role Segmented Switcher */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl text-xs font-bold border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setRole('STUDENT');
                  setCustomError(null);
                }}
                className={`py-2.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer select-none ${
                  role === 'STUDENT'
                    ? 'bg-[#162E6B] text-white shadow-sm ring-1 ring-[#162E6B]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <User className="h-4 w-4" />
                <span>Người tìm việc</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setRole('BUSINESS');
                  setCustomError(null);
                }}
                className={`py-2.5 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer select-none ${
                  role === 'BUSINESS'
                    ? 'bg-[#162E6B] text-white shadow-sm ring-1 ring-[#162E6B]'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Building className="h-4 w-4" />
                <span>Nhà tuyển dụng</span>
              </button>
            </div>

            <p className="text-[11px] text-slate-500 italic">
              {role === 'STUDENT'
                ? 'Đăng ký tài khoản dành cho sinh viên / ứng viên tìm kiếm việc làm & phân tích CV.'
                : 'Đăng ký tài khoản dành cho nhà tuyển dụng đăng tin và tìm kiếm nhân tài.'}
            </p>
          </div>

          {registeredSuccess ? (
            <div className="space-y-4 text-center py-6 bg-emerald-50 rounded-xl p-6 border border-emerald-200">
              <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
              <h3 className="font-bold text-emerald-900 text-lg">Đăng ký thành công!</h3>
              <p className="text-xs text-emerald-800 leading-relaxed">
                {isAutoLoggingIn
                  ? `Đang tự động đăng nhập vào trang ${role === 'BUSINESS' ? 'Nhà tuyển dụng' : 'Người tìm việc'}…`
                  : `Tài khoản ${role === 'BUSINESS' ? 'Nhà tuyển dụng' : 'Người tìm việc'} của bạn đã sẵn sàng.`}
              </p>
              <Link
                href={role === 'BUSINESS' ? '/employer' : '/student'}
                className="inline-block mt-2"
              >
                <button className="rounded-lg bg-[#162E6B] text-white px-6 py-2.5 text-xs font-bold shadow hover:bg-[#0F204E] transition-colors cursor-pointer">
                  Đi đến trang quản lý ngay
                </button>
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  {role === 'BUSINESS' ? 'Họ tên người đại diện / Tên công ty' : 'Họ và tên'}
                </label>
                <input
                  name="fullName"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder={role === 'BUSINESS' ? 'Nhập tên công ty hoặc người đại diện' : 'Nhập họ và tên'}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:ring-1 focus:ring-[#162E6B] focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">
                  {role === 'BUSINESS' ? 'Email doanh nghiệp' : 'Email'}
                </label>
                <input
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder={role === 'BUSINESS' ? 'hr@congty.com' : 'Nhập email của bạn'}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:ring-1 focus:ring-[#162E6B] focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Số điện thoại</label>
                <input
                  name="phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Nhập số điện thoại"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-[#162E6B] focus:ring-1 focus:ring-[#162E6B] focus:outline-none transition-all"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Mật khẩu</label>
                <div className="relative">
                  <input
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (customError) setCustomError(null);
                    }}
                    placeholder="Nhập mật khẩu (tối thiểu 8 ký tự)"
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 pr-10 focus:border-[#162E6B] focus:ring-1 focus:ring-[#162E6B] focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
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
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      if (customError) setCustomError(null);
                    }}
                    placeholder="Nhập lại mật khẩu"
                    required
                    minLength={8}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-xs sm:text-sm text-slate-900 pr-10 focus:border-[#162E6B] focus:ring-1 focus:ring-[#162E6B] focus:outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm(!showConfirm)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-1">
                <input
                  type="checkbox"
                  id="agree"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  required
                  className="mt-0.5 rounded border-slate-300 text-[#162E6B] accent-[#162E6B] cursor-pointer"
                />
                <label htmlFor="agree" className="text-[11px] text-slate-600 leading-tight cursor-pointer select-none">
                  Tôi đồng ý với <span className="font-semibold text-slate-800">Điều khoản sử dụng</span> và{' '}
                  <span className="font-semibold text-slate-800">Chính sách bảo mật</span>
                </label>
              </div>

              {/* Explicit, high-visibility error display */}
              {displayError && (
                <div className="flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 p-3 text-xs text-red-800 font-semibold shadow-xs">
                  <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                  <div className="flex-1 space-y-1">
                    <p>{displayError}</p>
                    {displayError.includes('đã được đăng ký') && (
                      <Link href="/login" className="text-blue-700 underline font-bold block text-[11px]">
                        → Chuyển đến trang đăng nhập
                      </Link>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={register.isPending}
                className="w-full rounded-lg bg-[#162E6B] hover:bg-[#0F204E] text-white py-2.5 text-sm font-bold transition-all shadow-md cursor-pointer mt-2 disabled:opacity-60"
              >
                {register.isPending ? 'Đang tạo tài khoản…' : 'Đăng ký'}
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
