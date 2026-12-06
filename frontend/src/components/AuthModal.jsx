/**
 * agroWish Frontend - Bangla Agricultural Auth Modal
 * Supports:
 * - Registration with EITHER Email OR 11-digit BD Phone (or optionally both)
 * - Login with single "Email or Phone" input
 * - Strong password policy (8+ chars, >=1 number, >=1 special char) with live rule checklist
 */

import React, { useState } from 'react';
import {
  Sprout,
  Mail,
  Lock,
  User,
  Phone,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  Circle,
  AlertCircle,
  Tractor,
  ShieldCheck,
  X
} from 'lucide-react';

const RFC_EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeBdPhone(raw) {
  let cleaned = String(raw || '').replace(/[\s\-()]+/g, '');
  if (cleaned.startsWith('+8801')) cleaned = '0' + cleaned.slice(4);
  else if (cleaned.startsWith('8801')) cleaned = '0' + cleaned.slice(3);
  return cleaned;
}

function getPasswordChecks(pwd = '') {
  return {
    minLength: pwd.length >= 8,
    hasNumber: /[0-9]/.test(pwd),
    hasSpecial: /[^A-Za-z0-9\s]/.test(pwd)
  };
}

export default function AuthModal({ isOpen, onClose, onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formData, setFormData] = useState({
    full_name: '',
    identifier: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'FARMER'
  });

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});

  if (!isOpen) return null;

  const pwdChecks = getPasswordChecks(formData.password);
  const allPwdRulesMet = pwdChecks.minLength && pwdChecks.hasNumber && pwdChecks.hasSpecial;

  const validateField = (name, value, allValues = formData) => {
    let error = '';

    if (isLogin) {
      if (name === 'identifier') {
        const trimmed = String(value || '').trim();
        if (!trimmed) {
          error = 'ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর দিন';
        } else if (trimmed.includes('@')) {
          if (!RFC_EMAIL_REGEX.test(trimmed.toLowerCase())) {
            error = 'সঠিক ইমেইল ঠিকানা দিন (যেমন: farmer@example.com)';
          }
        } else {
          const normPhone = normalizeBdPhone(trimmed);
          if (!BD_PHONE_REGEX.test(normPhone)) {
            error = 'সঠিক ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)';
          }
        }
      }

      if (name === 'password') {
        if (!value) {
          error = 'পাসওয়ার্ড প্রদান করুন';
        }
      }
      return error;
    }

    // Registration validation
    if (name === 'full_name') {
      const trimmed = String(value || '').trim();
      if (!trimmed) {
        error = 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম লিখুন';
      } else if (trimmed.length < 2) {
        error = 'পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে';
      }
    }

    if (name === 'email') {
      const cleanEmail = String(value || '').trim();
      if (cleanEmail && !RFC_EMAIL_REGEX.test(cleanEmail)) {
        error = 'সঠিক ইমেইল ঠিকানা দিন (যেমন: farmer@example.com)';
      }
    }

    if (name === 'phone') {
      const cleanPhone = normalizeBdPhone(value);
      if (cleanPhone && !BD_PHONE_REGEX.test(cleanPhone)) {
        error = 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)';
      }
    }

    if (name === 'password') {
      if (!value) {
        error = 'পাসওয়ার্ড প্রদান করুন';
      } else {
        const checks = getPasswordChecks(value);
        if (!checks.minLength || !checks.hasNumber || !checks.hasSpecial) {
          error = 'পাসওয়ার্ডে উপরের সবগুলো নিরাপত্তা শর্ত পূরণ করতে হবে';
        }
      }
    }

    if (name === 'confirmPassword') {
      if (!value) {
        error = 'পাসওয়ার্ড পুনরায় লিখুন';
      } else if (value !== allValues.password) {
        error = 'পাসওয়ার্ড মেলেনি (উভয় পাসওয়ার্ড একই হতে হবে)';
      }
    }

    return error;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    const updatedValues = { ...formData, [name]: value };
    setFormData(updatedValues);

    // Only update visible error if the field has already been blurred/submitted
    if (touched[name]) {
      const error = validateField(name, value, updatedValues);
      setFieldErrors((prev) => ({ ...prev, [name]: error }));
    }
    // Re-sync confirmPassword error if password changes after confirm was touched
    if (!isLogin && name === 'password' && touched.confirmPassword) {
      const confirmErr = validateField('confirmPassword', updatedValues.confirmPassword, updatedValues);
      setFieldErrors((prev) => ({ ...prev, confirmPassword: confirmErr }));
    }
    if (!isLogin && (name === 'email' || name === 'phone')) {
      setFieldErrors((prev) => ({ ...prev, contact: '' }));
    }

    if (errorMessage) setErrorMessage('');
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const error = validateField(name, value, formData);
    setFieldErrors((prev) => ({ ...prev, [name]: error }));
  };

  const validateAll = () => {
    const errors = {};
    const allTouched = {};

    if (isLogin) {
      allTouched.identifier = true;
      allTouched.password = true;
      const idErr = validateField('identifier', formData.identifier);
      if (idErr) errors.identifier = idErr;
      const passErr = validateField('password', formData.password);
      if (passErr) errors.password = passErr;
    } else {
      ['full_name', 'email', 'phone', 'password', 'confirmPassword'].forEach((f) => {
        allTouched[f] = true;
      });

      const nameErr = validateField('full_name', formData.full_name);
      if (nameErr) errors.full_name = nameErr;

      const cleanEmail = formData.email.trim();
      const cleanPhone = normalizeBdPhone(formData.phone);

      if (!cleanEmail && !cleanPhone) {
        errors.contact = 'নিবন্ধনের জন্য ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর—যেকোনো একটি প্রদান করুন।';
      } else {
        const emailErr = validateField('email', formData.email);
        if (emailErr) errors.email = emailErr;
        const phoneErr = validateField('phone', formData.phone);
        if (phoneErr) errors.phone = phoneErr;
      }

      const passErr = validateField('password', formData.password);
      if (passErr) errors.password = passErr;

      const confirmErr = validateField('confirmPassword', formData.confirmPassword);
      if (confirmErr) errors.confirmPassword = confirmErr;
    }

    setTouched(allTouched);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setErrorMessage(errors.contact || 'অনুগ্রহ করে সঠিক তথ্য দিয়ে ফরম পূরণ করুন।');
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (!validateAll()) return;

    setLoading(true);

    const endpoint = isLogin ? '/api/auth/login' : '/api/auth/register';
    const payload = isLogin
      ? {
          identifier: formData.identifier.trim(),
          password: formData.password
        }
      : {
          full_name: formData.full_name.trim(),
          email: formData.email.trim() || undefined,
          phone: formData.phone.trim() ? normalizeBdPhone(formData.phone) : undefined,
          password: formData.password,
          role: formData.role
        };

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
      }

      setSuccessMessage(data.message || (isLogin ? 'লগইন সফল হয়েছে!' : 'নিবন্ধন সম্পন্ন হয়েছে!'));

      if (data.token) {
        localStorage.setItem('agrowish_token', data.token);
      }
      if (data.user) {
        localStorage.setItem('agrowish_user', JSON.stringify(data.user));
      }

      setTimeout(() => {
        if (onAuthSuccess) {
          onAuthSuccess(data.user, data.token);
        }
        if (onClose) {
          onClose();
        }
      }, 600);
    } catch (err) {
      setErrorMessage(err.message || 'নেটওয়ার্ক সংযোগে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const switchTab = (toLogin) => {
    setIsLogin(toLogin);
    setErrorMessage('');
    setSuccessMessage('');
    setFieldErrors({});
    setTouched({});
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/65 backdrop-blur-sm overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-6 transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="বন্ধ করুন"
            className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 text-white flex items-center justify-center transition-all cursor-pointer"
            title="বন্ধ করুন"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Agricultural Header Banner */}
        <div className="bg-gradient-to-r from-emerald-700 via-emerald-600 to-teal-700 p-6 text-white text-center relative overflow-hidden">
          <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="absolute -left-8 -top-8 w-28 h-28 bg-emerald-400/20 rounded-full blur-xl pointer-events-none" />

          <div className="inline-flex items-center justify-center w-14 h-14 bg-white/15 backdrop-blur-md rounded-2xl mb-3 shadow-inner border border-white/25">
            <Sprout className="w-8 h-8 text-emerald-200" aria-hidden="true" />
          </div>
          <h2 id="auth-modal-title" className="text-2xl font-bold tracking-tight">agroWish (অ্যাগ্রোউইশ)</h2>
          <p className="text-emerald-100 text-xs sm:text-sm mt-1">
            বাংলাদেশের কৃষকদের নির্ভরযোগ্য ডিজিটাল পরামর্শ ও পরিকল্পনা
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="p-6 pb-2">
          <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => switchTab(true)}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                isLogin
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              লগইন করুন
            </button>
            <button
              type="button"
              onClick={() => switchTab(false)}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-semibold rounded-xl transition-all duration-200 cursor-pointer ${
                !isLogin
                  ? 'bg-white text-emerald-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              নতুন কৃষক নিবন্ধন
            </button>
          </div>
        </div>

        {/* Form Container */}
        <div className="p-6 pt-3">
          {errorMessage && (
            <div role="alert" className="mb-4 flex items-start gap-2.5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs sm:text-sm">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-500" aria-hidden="true" />
              <div>{errorMessage}</div>
            </div>
          )}

          {successMessage && (
            <div role="status" className="mb-4 flex items-center gap-2.5 p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl text-xs sm:text-sm">
              <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-500" aria-hidden="true" />
              <div>{successMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {isLogin ? (
              /* ============== LOGIN IDENTIFIER (EMAIL OR PHONE) ============== */
              <div>
                <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  ইমেইল অথবা মোবাইল নম্বর <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" aria-hidden="true" />
                  <input
                    id="login-identifier"
                    type="text"
                    name="identifier"
                    value={formData.identifier}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="username"
                    spellCheck={false}
                    autoCapitalize="none"
                    enterKeyHint="next"
                    required
                    aria-invalid={fieldErrors.identifier ? 'true' : 'false'}
                    aria-describedby={fieldErrors.identifier ? 'login-identifier-error' : undefined}
                    placeholder="farmer@example.com অথবা 017XXXXXXXX"
                    className={`w-full pl-11 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                      fieldErrors.identifier
                        ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                    }`}
                  />
                </div>
                {fieldErrors.identifier && (
                  <p id="login-identifier-error" className="text-xs text-rose-600 mt-1">{fieldErrors.identifier}</p>
                )}
              </div>
            ) : (
              /* ============== REGISTRATION INPUTS ============== */
              <>
                {/* Full Name */}
                <div>
                  <label htmlFor="reg-full-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    সম্পূর্ণ নাম <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" aria-hidden="true" />
                    <input
                      id="reg-full-name"
                      type="text"
                      name="full_name"
                      value={formData.full_name}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      autoComplete="name"
                      enterKeyHint="next"
                      required
                      aria-invalid={fieldErrors.full_name ? 'true' : 'false'}
                      aria-describedby={fieldErrors.full_name ? 'reg-full-name-error' : undefined}
                      placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                      className={`w-full pl-11 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                        fieldErrors.full_name
                          ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                          : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                      }`}
                    />
                  </div>
                  {fieldErrors.full_name && (
                    <p id="reg-full-name-error" className="text-xs text-rose-600 mt-1">{fieldErrors.full_name}</p>
                  )}
                </div>

                {/* Email OR Phone Group */}
                <div className="p-3.5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-700">
                      যোগাযোগের মাধ্যম <span className="text-rose-500">*</span>
                    </span>
                    <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      ইমেইল বা মোবাইল — যেকোনো একটি দিন
                    </span>
                  </div>

                  {/* Email (Optional if Phone given) */}
                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      ইমেইল ঠিকানা <span className="text-slate-400 font-normal">(মোবাইল দিলে ঐচ্ছিক)</span>
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-email"
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        autoComplete="email"
                        spellCheck={false}
                        autoCapitalize="none"
                        enterKeyHint="next"
                        aria-invalid={fieldErrors.email ? 'true' : 'false'}
                        aria-describedby={fieldErrors.email ? 'reg-email-error' : undefined}
                        placeholder="farmer@example.com"
                        className={`w-full pl-10 pr-4 py-2 bg-white border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                          fieldErrors.email
                            ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p id="reg-email-error" className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="font-semibold">অথবা / এবং</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>

                  {/* Mobile Phone (Optional if Email given) */}
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      মোবাইল নম্বর (১১ ডিজিট) <span className="text-slate-400 font-normal">(ইমেইল দিলে ঐচ্ছিক)</span>
                    </label>
                    <div className="relative">
                      <Phone className="absolute left-3.5 top-2.5 w-4 h-4 text-slate-400" aria-hidden="true" />
                      <input
                        id="reg-phone"
                        type="tel"
                        inputMode="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        autoComplete="tel"
                        enterKeyHint="next"
                        aria-invalid={fieldErrors.phone ? 'true' : 'false'}
                        aria-describedby={fieldErrors.phone ? 'reg-phone-error' : undefined}
                        placeholder="017XXXXXXXX"
                        className={`w-full pl-10 pr-4 py-2 bg-white border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                          fieldErrors.phone
                            ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                            : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                        }`}
                      />
                    </div>
                    {fieldErrors.phone && (
                      <p id="reg-phone-error" className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                    )}
                  </div>

                  {fieldErrors.contact && (
                    <p className="text-xs text-rose-600 font-medium">{fieldErrors.contact}</p>
                  )}
                </div>

                {/* Account Role Selector */}
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    অ্যাকাউন্টের ভূমিকা
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, role: 'FARMER' }))}
                      className={`flex items-center justify-center gap-2 p-2.5 border rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        formData.role === 'FARMER'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <Tractor className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>কৃষক (FARMER)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, role: 'ADMIN' }))}
                      className={`flex items-center justify-center gap-2 p-2.5 border rounded-xl text-xs font-medium transition-all cursor-pointer ${
                        formData.role === 'ADMIN'
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                      }`}
                    >
                      <ShieldCheck className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                      <span>অ্যাডমিন (ADMIN)</span>
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* Password Field */}
            <div>
              <label htmlFor={isLogin ? 'login-password' : 'reg-password'} className="block text-xs font-semibold text-slate-700 mb-1.5">
                পাসওয়ার্ড <span className="text-rose-500">*</span>
              </label>

              {/* Live Password Rules Hint (placed above input per modern-web-guidance) */}
              {!isLogin && (
                <ul
                  id="reg-password-rules"
                  className={`mb-2 p-2.5 rounded-xl border text-[11px] space-y-1 transition-colors ${
                    allPwdRulesMet
                      ? 'bg-emerald-50/70 border-emerald-200'
                      : fieldErrors.password
                      ? 'bg-rose-50/60 border-rose-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <li className={`flex items-center gap-1.5 ${pwdChecks.minLength ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                    {pwdChecks.minLength ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />}
                    <span>কমপক্ষে ৮ অক্ষরের হতে হবে</span>
                  </li>
                  <li className={`flex items-center gap-1.5 ${pwdChecks.hasNumber ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                    {pwdChecks.hasNumber ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />}
                    <span>কমপক্ষে ১টি সংখ্যা (0-9) থাকতে হবে</span>
                  </li>
                  <li className={`flex items-center gap-1.5 ${pwdChecks.hasSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                    {pwdChecks.hasSpecial ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" aria-hidden="true" />}
                    <span>কমপক্ষে ১টি বিশেষ চিহ্ন (!@#$%^&*) থাকতে হবে</span>
                  </li>
                </ul>
              )}

              <div className="relative">
                <Lock className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" aria-hidden="true" />
                <input
                  id={isLogin ? 'login-password' : 'reg-password'}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  autoComplete={isLogin ? 'current-password' : 'new-password'}
                  minLength={isLogin ? undefined : 8}
                  enterKeyHint={isLogin ? 'done' : 'next'}
                  required
                  aria-invalid={fieldErrors.password ? 'true' : 'false'}
                  aria-describedby={
                    !isLogin
                      ? (fieldErrors.password ? 'reg-password-rules reg-password-error' : 'reg-password-rules')
                      : (fieldErrors.password ? 'login-password-error' : undefined)
                  }
                  placeholder="••••••••"
                  className={`w-full pl-11 pr-11 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                    fieldErrors.password
                      ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                      : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান'}
                  className="absolute right-3.5 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  title={showPassword ? 'লুকান' : 'দেখান'}
                >
                  {showPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p id={isLogin ? 'login-password-error' : 'reg-password-error'} className="text-xs text-rose-600 mt-1">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Confirm Password (Registration Only) */}
            {!isLogin && (
              <div>
                <label htmlFor="reg-confirm-password" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  পাসওয়ার্ড নিশ্চিত করুন <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-3 w-5 h-5 text-slate-400" aria-hidden="true" />
                  <input
                    id="reg-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    required
                    aria-invalid={fieldErrors.confirmPassword ? 'true' : 'false'}
                    aria-describedby={fieldErrors.confirmPassword ? 'reg-confirm-password-error' : undefined}
                    placeholder="••••••••"
                    className={`w-full pl-11 pr-4 py-2.5 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                      fieldErrors.confirmPassword
                        ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/20'
                        : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                    }`}
                  />
                </div>
                {fieldErrors.confirmPassword && (
                  <p id="reg-confirm-password-error" className="text-xs text-rose-600 mt-1">
                    {fieldErrors.confirmPassword}
                  </p>
                )}
              </div>
            )}

            {/* Submit Action */}
            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 disabled:opacity-70 text-white font-semibold rounded-xl shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer text-xs sm:text-sm"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5 text-white" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                  <span>অনুরোধ প্রক্রিয়াধীন...</span>
                </div>
              ) : (
                <>
                  <span>{isLogin ? 'লগইন সম্পন্ন করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
