/**
 * agroWish Frontend - Personal User Profile ("আমার প্রোফাইল")
 * Separate from Farm Profile. Allows viewing/editing personal account details:
 * - Full Name, Blood Group (optional), Nationality (optional, suggests "বাংলাদেশী")
 * - Locked registration identifier (email or phone) shown as read-only
 * - Optional secondary contact (if registered with only one)
 * - Change Password section enforcing strong password rules
 */

import React, { useState, useEffect } from 'react';
import {
  UserCircle,
  Mail,
  Phone,
  Lock,
  Droplets,
  Globe,
  ShieldCheck,
  Tractor,
  Pencil,
  Save,
  X,
  CheckCircle2,
  Circle,
  AlertCircle,
  KeyRound,
  Eye,
  EyeOff
} from 'lucide-react';

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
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

export default function PersonalProfile({ onUserUpdated }) {
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    blood_group: '',
    nationality: ''
  });

  // Change password state
  const [showPwdForm, setShowPwdForm] = useState(false);
  const [pwdData, setPwdData] = useState({
    current_password: '',
    new_password: '',
    confirm_password: ''
  });
  const [showPwdChars, setShowPwdChars] = useState(false);
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');

  const hydrateForm = (u) => {
    setFormData({
      full_name: u.full_name || '',
      email: u.email || '',
      phone: u.phone || '',
      blood_group: u.blood_group || '',
      nationality: u.nationality || ''
    });
  };

  useEffect(() => {
    const fetchUser = async () => {
      const token = localStorage.getItem('agrowish_token');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/user/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (res.ok && data.success && data.user) {
          setUserData(data.user);
          hydrateForm(data.user);
        } else {
          setErrorMessage(data.message || 'ব্যক্তিগত প্রোফাইল লোড করা যায়নি।');
        }
      } catch {
        setErrorMessage('সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex items-center justify-center min-h-[280px]">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">ব্যক্তিগত প্রোফাইল লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 text-center text-sm text-rose-600">
        {errorMessage || 'ব্যবহারকারীর তথ্য পাওয়া যায়নি।'}
      </div>
    );
  }

  const lockedFields = Array.isArray(userData.locked_fields)
    ? userData.locked_fields
    : (userData.registered_with === 'phone' ? ['phone'] : userData.registered_with === 'both' ? ['email', 'phone'] : ['email']);

  const isEmailLocked = lockedFields.includes('email');
  const isPhoneLocked = lockedFields.includes('phone');

  const handleEditStart = () => {
    hydrateForm(userData);
    setErrorMessage('');
    setSuccessMessage('');
    setIsEditing(true);
  };

  const handleEditCancel = () => {
    hydrateForm(userData);
    setErrorMessage('');
    setIsEditing(false);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    const trimmedName = formData.full_name.trim();
    if (trimmedName.length < 2) {
      setErrorMessage('পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।');
      return;
    }

    const payload = {
      full_name: trimmedName,
      blood_group: formData.blood_group || null,
      nationality: formData.nationality.trim() || null
    };

    if (!isEmailLocked) {
      const cleanEmail = formData.email.trim().toLowerCase();
      if (cleanEmail && !RFC_EMAIL_REGEX.test(cleanEmail)) {
        setErrorMessage('সঠিক ইমেইল ঠিকানা দিন (যেমন: farmer@example.com)।');
        return;
      }
      payload.email = cleanEmail || null;
    }

    if (!isPhoneLocked) {
      const cleanPhone = formData.phone.trim() ? normalizeBdPhone(formData.phone) : '';
      if (cleanPhone && !BD_PHONE_REGEX.test(cleanPhone)) {
        setErrorMessage('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।');
        return;
      }
      payload.phone = cleanPhone || null;
    }

    const token = localStorage.getItem('agrowish_token');
    setSaving(true);
    try {
      const res = await fetch('/api/user/me', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'ব্যক্তিগত প্রোফাইল সংরক্ষণ করা যায়নি।');
      }

      setUserData(data.user);
      hydrateForm(data.user);
      setIsEditing(false);
      setSuccessMessage(data.message || 'আপনার ব্যক্তিগত প্রোফাইল সফলভাবে হালনাগাদ হয়েছে!');
      if (onUserUpdated) {
        onUserUpdated(data.user);
      }
    } catch (err) {
      setErrorMessage(err.message || 'সার্ভার সংযোগে ত্রুটি দেখা দিয়েছে।');
    } finally {
      setSaving(false);
    }
  };

  const pwdChecks = getPasswordChecks(pwdData.new_password);
  const allPwdRulesMet = pwdChecks.minLength && pwdChecks.hasNumber && pwdChecks.hasSpecial;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (!pwdData.current_password || !pwdData.new_password) {
      setPwdError('বর্তমান এবং নতুন পাসওয়ার্ড উভয়ই প্রদান করুন।');
      return;
    }
    if (!allPwdRulesMet) {
      setPwdError('নতুন পাসওয়ার্ডে কমপক্ষে ৮ অক্ষর, ১টি সংখ্যা এবং ১টি বিশেষ চিহ্ন থাকতে হবে।');
      return;
    }
    if (pwdData.new_password !== pwdData.confirm_password) {
      setPwdError('নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মেলেনি।');
      return;
    }

    const token = localStorage.getItem('agrowish_token');
    setPwdSaving(true);
    try {
      const res = await fetch('/api/user/password', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          current_password: pwdData.current_password,
          new_password: pwdData.new_password
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
      }
      setPwdSuccess(data.message || 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!');
      setPwdData({ current_password: '', new_password: '', confirm_password: '' });
    } catch (err) {
      setPwdError(err.message || 'সার্ভার সংযোগে ত্রুটি দেখা দিয়েছে।');
    } finally {
      setPwdSaving(false);
    }
  };

  const joinedDate = userData.created_at
    ? new Date(userData.created_at).toLocaleDateString('bn-BD', { year: 'numeric', month: 'long', day: 'numeric' })
    : '—';

  return (
    <div className="space-y-6">
      {/* Main Personal Profile Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-slate-100 gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center font-extrabold text-xl shadow-md">
              {(userData.full_name || 'কৃ').charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-slate-900">আমার ব্যক্তিগত প্রোফাইল</h2>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                  {userData.role === 'ADMIN' ? (
                    <><ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" /> অ্যাডমিন</>
                  ) : (
                    <><Tractor className="w-3.5 h-3.5" aria-hidden="true" /> কৃষক সদস্য</>
                  )}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                সদস্য আইডি #{userData.id} • যোগদানের তারিখ: {joinedDate}
              </p>
            </div>
          </div>

          {!isEditing ? (
            <button
              type="button"
              onClick={handleEditStart}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all cursor-pointer self-start sm:self-auto"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>প্রোফাইল সম্পাদনা করুন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleEditCancel}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs sm:text-sm font-semibold rounded-xl transition-all cursor-pointer self-start sm:self-auto"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              <span>বাতিল করুন</span>
            </button>
          )}
        </div>

        {/* Feedback Banners */}
        {errorMessage && (
          <div role="alert" className="flex items-start gap-2.5 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs sm:text-sm">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-500" aria-hidden="true" />
            <div className="font-medium">{errorMessage}</div>
          </div>
        )}

        {successMessage && (
          <div role="status" className="flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs sm:text-sm">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" aria-hidden="true" />
            <div className="font-semibold">{successMessage}</div>
          </div>
        )}

        {!isEditing ? (
          /* ================= READ-ONLY PERSONAL SUMMARY ================= */
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <UserCircle className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>সম্পূর্ণ নাম</span>
              </dt>
              <dd className="text-sm sm:text-base font-bold text-slate-900 mt-1.5">{userData.full_name}</dd>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <dt className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>ইমেইল ঠিকানা</span>
                </span>
                {isEmailLocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    <Lock className="w-3 h-3" aria-hidden="true" /> নিবন্ধিত (লকড)
                  </span>
                )}
              </dt>
              <dd className="text-sm font-bold text-slate-900 mt-1.5">
                {userData.email || <span className="text-slate-400 font-normal">যোগ করা হয়নি (ঐচ্ছিক)</span>}
              </dd>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <dt className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Phone className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  <span>মোবাইল নম্বর</span>
                </span>
                {isPhoneLocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                    <Lock className="w-3 h-3" aria-hidden="true" /> নিবন্ধিত (লকড)
                  </span>
                )}
              </dt>
              <dd className="text-sm font-bold text-slate-900 mt-1.5">
                {userData.phone || <span className="text-slate-400 font-normal">যোগ করা হয়নি (ঐচ্ছিক)</span>}
              </dd>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Droplets className="w-4 h-4 text-rose-500" aria-hidden="true" />
                <span>রক্তের গ্রুপ</span>
              </dt>
              <dd className="text-sm font-bold text-slate-900 mt-1.5">
                {userData.blood_group ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                    {userData.blood_group}
                  </span>
                ) : (
                  <span className="text-slate-400 font-normal">উল্লেখ করা হয়নি</span>
                )}
              </dd>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 sm:col-span-2">
              <dt className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Globe className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                <span>জাতীয়তা</span>
              </dt>
              <dd className="text-sm font-bold text-slate-900 mt-1.5">
                {userData.nationality || <span className="text-slate-400 font-normal">উল্লেখ করা হয়নি</span>}
              </dd>
            </div>
          </dl>
        ) : (
          /* ================= EDIT PERSONAL PROFILE FORM ================= */
          <form onSubmit={handleProfileSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Full Name */}
              <div className="sm:col-span-2">
                <label htmlFor="personal-full-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  সম্পূর্ণ নাম <span className="text-rose-500">*</span>
                </label>
                <input
                  id="personal-full-name"
                  type="text"
                  name="full_name"
                  autoComplete="name"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData((p) => ({ ...p, full_name: e.target.value }))}
                  className="w-full py-2.5 px-3.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>

              {/* Email (Locked or Optional Secondary) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="personal-email" className="text-xs font-semibold text-slate-700">
                    ইমেইল ঠিকানা {!isEmailLocked && <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>}
                  </label>
                  {isEmailLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      <Lock className="w-3 h-3" aria-hidden="true" /> পরিবর্তনযোগ্য নয়
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="personal-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    spellCheck={false}
                    readOnly={isEmailLocked}
                    disabled={isEmailLocked}
                    value={formData.email}
                    onChange={(e) => !isEmailLocked && setFormData((p) => ({ ...p, email: e.target.value }))}
                    placeholder={isEmailLocked ? '' : 'অতিরিক্ত ইমেইল যোগ করুন (যেমন: farmer@example.com)'}
                    className={`w-full pl-9 pr-3.5 py-2.5 border rounded-xl text-xs sm:text-sm focus:outline-none ${
                      isEmailLocked
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-white border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500'
                    }`}
                  />
                </div>
                {isEmailLocked && (
                  <p className="text-[11px] text-slate-500 mt-1">নিবন্ধনের সময় ব্যবহৃত ইমেইল পরিবর্তন করা যায় না।</p>
                )}
              </div>

              {/* Phone (Locked or Optional Secondary) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="personal-phone" className="text-xs font-semibold text-slate-700">
                    মোবাইল নম্বর {!isPhoneLocked && <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>}
                  </label>
                  {isPhoneLocked && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                      <Lock className="w-3 h-3" aria-hidden="true" /> পরিবর্তনযোগ্য নয়
                    </span>
                  )}
                </div>
                <div className="relative">
                  <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" aria-hidden="true" />
                  <input
                    id="personal-phone"
                    type="tel"
                    inputMode="tel"
                    name="phone"
                    autoComplete="tel"
                    readOnly={isPhoneLocked}
                    disabled={isPhoneLocked}
                    value={formData.phone}
                    onChange={(e) => !isPhoneLocked && setFormData((p) => ({ ...p, phone: e.target.value }))}
                    placeholder={isPhoneLocked ? '' : '017XXXXXXXX'}
                    className={`w-full pl-9 pr-3.5 py-2.5 border rounded-xl text-xs sm:text-sm focus:outline-none ${
                      isPhoneLocked
                        ? 'bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-white border-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500'
                    }`}
                  />
                </div>
                {isPhoneLocked && (
                  <p className="text-[11px] text-slate-500 mt-1">নিবন্ধনের সময় ব্যবহৃত মোবাইল নম্বর পরিবর্তন করা যায় না।</p>
                )}
              </div>

              {/* Optional Blood Group */}
              <div>
                <label htmlFor="personal-blood-group" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  রক্তের গ্রুপ <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
                </label>
                <select
                  id="personal-blood-group"
                  name="blood_group"
                  value={formData.blood_group}
                  onChange={(e) => setFormData((p) => ({ ...p, blood_group: e.target.value }))}
                  className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                >
                  <option value="">নির্বাচন করুন (ঐচ্ছিক)</option>
                  {BLOOD_GROUPS.map((bg) => (
                    <option key={bg} value={bg}>{bg}</option>
                  ))}
                </select>
              </div>

              {/* Optional Nationality with default suggestion "বাংলাদেশী" */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="personal-nationality" className="text-xs font-semibold text-slate-700">
                    জাতীয়তা <span className="text-slate-400 font-normal">(ঐচ্ছিক)</span>
                  </label>
                  {formData.nationality !== 'বাংলাদেশী' && (
                    <button
                      type="button"
                      onClick={() => setFormData((p) => ({ ...p, nationality: 'বাংলাদেশী' }))}
                      className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                    >
                      পরামর্শ: বাংলাদেশী
                    </button>
                  )}
                </div>
                <input
                  id="personal-nationality"
                  type="text"
                  name="nationality"
                  maxLength={80}
                  value={formData.nationality}
                  onChange={(e) => setFormData((p) => ({ ...p, nationality: e.target.value }))}
                  placeholder="যেমন: বাংলাদেশী"
                  className="w-full py-2.5 px-3.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleEditCancel}
                className="px-5 py-2.5 min-h-11 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl text-xs sm:text-sm cursor-pointer"
              >
                বাতিল করুন
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 min-h-11 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-sm text-xs sm:text-sm cursor-pointer"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সংরক্ষণ করুন'}</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Password Security / Change Password Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-slate-100 text-slate-700 rounded-xl">
              <KeyRound className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">পাসওয়ার্ড নিরাপত্তা</h3>
              <p className="text-xs text-slate-500">আপনার অ্যাকাউন্টের পাসওয়ার্ড পরিবর্তন করতে পারেন।</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowPwdForm((prev) => !prev);
              setPwdError('');
              setPwdSuccess('');
            }}
            className="px-4 py-2 min-h-10 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer self-start sm:self-auto"
          >
            {showPwdForm ? 'বন্ধ করুন' : 'পাসওয়ার্ড পরিবর্তন করুন'}
          </button>
        </div>

        {showPwdForm && (
          <form onSubmit={handlePasswordSubmit} className="pt-4 border-t border-slate-100 space-y-4 max-w-lg">
            {pwdError && (
              <div role="alert" className="flex items-start gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-500" aria-hidden="true" />
                <span>{pwdError}</span>
              </div>
            )}
            {pwdSuccess && (
              <div role="status" className="flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" aria-hidden="true" />
                <span>{pwdSuccess}</span>
              </div>
            )}

            <div>
              <label htmlFor="pwd-current" className="block text-xs font-semibold text-slate-700 mb-1.5">
                বর্তমান পাসওয়ার্ড <span className="text-rose-500">*</span>
              </label>
              <input
                id="pwd-current"
                type={showPwdChars ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={pwdData.current_password}
                onChange={(e) => setPwdData((p) => ({ ...p, current_password: e.target.value }))}
                className="w-full py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="pwd-new" className="block text-xs font-semibold text-slate-700 mb-1.5">
                নতুন পাসওয়ার্ড <span className="text-rose-500">*</span>
              </label>
              <ul
                id="change-pwd-rules"
                className={`mb-2 p-2.5 rounded-xl border text-[11px] space-y-1 ${
                  allPwdRulesMet ? 'bg-emerald-50/70 border-emerald-200' : 'bg-slate-50 border-slate-200'
                }`}
              >
                <li className={`flex items-center gap-1.5 ${pwdChecks.minLength ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                  {pwdChecks.minLength ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
                  <span>কমপক্ষে ৮ অক্ষরের হতে হবে</span>
                </li>
                <li className={`flex items-center gap-1.5 ${pwdChecks.hasNumber ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                  {pwdChecks.hasNumber ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
                  <span>কমপক্ষে ১টি সংখ্যা (0-9) থাকতে হবে</span>
                </li>
                <li className={`flex items-center gap-1.5 ${pwdChecks.hasSpecial ? 'text-emerald-700 font-semibold' : 'text-slate-600'}`}>
                  {pwdChecks.hasSpecial ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> : <Circle className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />}
                  <span>কমপক্ষে ১টি বিশেষ চিহ্ন (!@#$%^&*) থাকতে হবে</span>
                </li>
              </ul>

              <div className="relative">
                <input
                  id="pwd-new"
                  type={showPwdChars ? 'text' : 'password'}
                  autoComplete="new-password"
                  aria-describedby="change-pwd-rules"
                  minLength={8}
                  required
                  value={pwdData.new_password}
                  onChange={(e) => setPwdData((p) => ({ ...p, new_password: e.target.value }))}
                  className="w-full py-2.5 pl-3.5 pr-11 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPwdChars((v) => !v)}
                  aria-label={showPwdChars ? 'পাসওয়ার্ড লুকান' : 'পাসওয়ার্ড দেখান'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPwdChars ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="pwd-confirm" className="block text-xs font-semibold text-slate-700 mb-1.5">
                নতুন পাসওয়ার্ড নিশ্চিত করুন <span className="text-rose-500">*</span>
              </label>
              <input
                id="pwd-confirm"
                type={showPwdChars ? 'text' : 'password'}
                autoComplete="new-password"
                required
                value={pwdData.confirm_password}
                onChange={(e) => setPwdData((p) => ({ ...p, confirm_password: e.target.value }))}
                className="w-full py-2.5 px-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={pwdSaving}
              className="inline-flex items-center gap-2 px-5 py-2.5 min-h-11 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
            >
              <Lock className="w-4 h-4" aria-hidden="true" />
              <span>{pwdSaving ? 'পরিবর্তন হচ্ছে...' : 'নতুন পাসওয়ার্ড সংরক্ষণ করুন'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
