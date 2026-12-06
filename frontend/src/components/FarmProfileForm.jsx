/**
 * agroWish Frontend - Farmer Farm Condition & Resource Inventory (View & Edit)
 * Displays a complete read-only summary of saved farm profile data at any time,
 * with an "Edit" button to update all farmer_profiles fields pre-filled.
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  MapPin, 
  Layers, 
  Droplet, 
  Calendar, 
  Wallet, 
  Waves, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  Sparkles, 
  Wheat, 
  HelpCircle,
  Egg,
  Feather,
  Recycle,
  Fish,
  Pencil,
  X,
  Target,
  ShieldAlert
} from 'lucide-react';

const BD_DISTRICTS = [
  'ঢাকা (Dhaka)',
  'বগুড়া (Bogura)',
  'দিনাজপুর (Dinajpur)',
  'রংপুর (Rangpur)',
  'ময়মনসিংহ (Mymensingh)',
  'রাজশাহী (Rajshahi)',
  'যশোর (Jashore)',
  'কুমিল্লা (Cumilla)',
  'মুন্সীগঞ্জ (Munshiganj)',
  'সিলেট (Sylhet)',
  'কুষ্টিয়া (Kushtia)',
  'চুয়াডাঙ্গা (Chuadanga)',
  'টাঙ্গাইল (Tangail)',
  'ফরিদপুর (Faridpur)',
  'বরিশাল (Barishal)',
  'পাবনা (Pabna)',
  'জামালপুর (Jamalpur)',
  'অন্যান্য (Other)'
];

const SOIL_OPTIONS = [
  { value: 'দোআঁশ', label: 'দোআঁশ (Loamy)', desc: 'সব ধরণের ফসলের জন্য আদর্শ' },
  { value: 'বেলে', label: 'বেলে (Sandy)', desc: 'পানি নিষ্কাশন দ্রুত, আলু ও বাদাম উপযোগী' },
  { value: 'এঁটেল', label: 'এঁটেল (Clay)', desc: 'পানি ধারণক্ষমতা বেশি, ধান উপযোগী' },
  { value: 'পলি', label: 'পলি (Silty)', desc: 'নদীর অববাহিকা ও উর্বর পলিযুক্ত মাটি' }
];

const WATER_OPTIONS = [
  { value: 'উচ্চ', label: 'উচ্চ (সেচ সুবিধা নিশ্চিত)' },
  { value: 'মাঝারি', label: 'মাঝারি (সম্পূরক সেচ)' },
  { value: 'স্বল্প', label: 'স্বল্প (বৃষ্টি-নির্ভর)' }
];

const SEASON_OPTIONS = [
  { value: 'রবি', label: 'রবি মৌসুম (অক্টোবর - মার্চ)', tag: 'বোরো, গম, আলু, ভুট্টা' },
  { value: 'খরিপ-১', label: 'খরিপ-১ মৌসুম (মার্চ - জুন)', tag: 'আউশ, পাট, গ্রীষ্মকালীন সবজি' },
  { value: 'খরিপ-২', label: 'খরিপ-২ মৌসুম (জুলাই - নভেম্বর)', tag: 'আমন ধান' }
];

const RISK_OPTIONS = [
  { value: 'LOW', label: 'কম ঝুঁকি (নিরাপদ ও স্থিতিশীল ফলন)' },
  { value: 'MEDIUM', label: 'মাঝারি ঝুঁকি (সুষম মুনাফা)' },
  { value: 'HIGH', label: 'উচ্চ ঝুঁকি (সর্বোচ্চ মুনাফা লক্ষ্য)' }
];

const RESOURCE_OPTIONS = [
  { key: 'dairy', label: 'গবাদিপশু (গরু/মহিষ)', icon: Feather },
  { key: 'poultry', label: 'হাঁস-মুরগি (পোল্ট্রি)', icon: Egg },
  { key: 'crop_residues', label: 'ফসলের উচ্ছিষ্ট (খড়/নাড়া)', icon: Wheat },
  { key: 'compost', label: 'জৈব সার/কম্পোস্ট খামার', icon: Recycle },
  { key: 'fisheries', label: 'মাছ চাষের পুকুর/ঘের', icon: Fish }
];

const DEFAULT_FORM = {
  district: 'বগুড়া (Bogura)',
  upazila: '',
  land_size: '',
  soil_type: 'দোআঁশ',
  water_availability: 'উচ্চ',
  season: 'রবি',
  budget: '',
  farming_goal: 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
  risk_preference: 'MEDIUM',
  has_pond: false,
  pond_size: '',
  existing_resources: []
};

function profileToForm(p) {
  if (!p) return { ...DEFAULT_FORM };
  return {
    district: p.district || 'বগুড়া (Bogura)',
    upazila: p.upazila || '',
    land_size: p.land_size !== null && p.land_size !== undefined && p.land_size !== '' ? p.land_size : '',
    soil_type: p.soil_type || 'দোআঁশ',
    water_availability: p.water_availability || 'উচ্চ',
    season: p.season || 'রবি',
    budget: p.budget !== null && p.budget !== undefined && p.budget !== '' ? p.budget : '',
    farming_goal: p.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
    risk_preference: p.risk_preference || 'MEDIUM',
    has_pond: Boolean(p.has_pond),
    pond_size: p.pond_size !== null && p.pond_size !== undefined ? p.pond_size : '',
    existing_resources: Array.isArray(p.existing_resources) ? p.existing_resources : []
  };
}

export default function FarmProfileForm({ onProfileSaved, onViewRecommendations }) {
  const [formData, setFormData] = useState({ ...DEFAULT_FORM });
  const [savedProfile, setSavedProfile] = useState(null);
  const [isProfileComplete, setIsProfileComplete] = useState(false);
  const [isEditing, setIsEditing] = useState(true);

  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [hadExistingProfile, setHadExistingProfile] = useState(false);
  const [savedRecently, setSavedRecently] = useState(false);

  const savedTimerRef = useRef(null);
  const alertBannerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
    };
  }, []);

  const clearFeedback = () => {
    if (errorMessage) setErrorMessage('');
    if (successMessage) setSuccessMessage('');
    if (savedRecently) setSavedRecently(false);
    if (savedTimerRef.current) {
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = null;
    }
  };

  // Fetch saved farm profile on mount (GET /api/profile/me)
  useEffect(() => {
    const fetchExistingProfile = async () => {
      const token = localStorage.getItem('agrowish_token');
      if (!token) {
        setInitialLoading(false);
        return;
      }

      try {
        const res = await fetch('/api/profile/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();

        if (res.ok && data.success && data.profile) {
          const p = data.profile;
          const complete = Boolean(data.isComplete);
          setSavedProfile(p);
          setIsProfileComplete(complete);
          setFormData(profileToForm(p));
          // Show read-only summary view when saved farm profile exists; edit mode if incomplete
          setIsEditing(!complete);

          setHadExistingProfile(Boolean(data.isComplete));
          if (onProfileSaved) {
            onProfileSaved(p, data.isComplete, false);
          }
        } else {
          setIsEditing(true);
        }
      } catch (err) {
        console.warn('[FarmProfileForm] Could not fetch saved profile:', err);
        setIsEditing(true);
      } finally {
        setInitialLoading(false);
      }
    };

    fetchExistingProfile();
  }, []);

  const validateField = (name, value, currentFormData = formData) => {
    let err = '';

    if (name === 'district') {
      if (!value || !String(value).trim()) err = 'অনুগ্রহ করে আপনার জেলা নির্বাচন করুন';
    }

    if (name === 'upazila') {
      if (!value || !String(value).trim()) err = 'অনুগ্রহ করে আপনার উপজেলা লিখুন';
    }

    if (name === 'land_size') {
      const num = parseFloat(value);
      if (value === '' || isNaN(num) || num <= 0) {
        err = 'জমির পরিমাণ শূন্যের বেশি হতে হবে (শতক এককে লিখুন)';
      }
    }

    if (name === 'budget') {
      const num = parseFloat(value);
      if (value === '' || isNaN(num) || num < 0) {
        err = 'বাজেট সঠিকভাবে লিখুন (কমপক্ষে ০ টাকা)';
      }
    }

    if (name === 'pond_size' && currentFormData.has_pond) {
      if (value !== '' && (isNaN(parseFloat(value)) || parseFloat(value) < 0)) {
        err = 'পুকুরের পরিমাপ সঠিক সংখ্যায় লিখুন';
      }
    }

    return err;
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const finalValue = type === 'checkbox' ? checked : value;
    const updated = { ...formData, [name]: finalValue };
    setFormData(updated);

    const err = validateField(name, finalValue, updated);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));

    clearFeedback();
  };

  const handleResourceToggle = (resourceKey) => {
    clearFeedback();
    setFormData((prev) => {
      const current = prev.existing_resources || [];
      const updated = current.includes(resourceKey)
        ? current.filter((k) => k !== resourceKey)
        : [...current, resourceKey];
      return { ...prev, existing_resources: updated };
    });
  };

  const validateAll = () => {
    const errors = {};
    const districtErr = validateField('district', formData.district);
    if (districtErr) errors.district = districtErr;

    const upazilaErr = validateField('upazila', formData.upazila);
    if (upazilaErr) errors.upazila = upazilaErr;

    const landErr = validateField('land_size', formData.land_size);
    if (landErr) errors.land_size = landErr;

    const budgetErr = validateField('budget', formData.budget);
    if (budgetErr) errors.budget = budgetErr;

    if (formData.has_pond && formData.pond_size !== '') {
      const pondErr = validateField('pond_size', formData.pond_size);
      if (pondErr) errors.pond_size = pondErr;
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleStartEdit = () => {
    setFormData(profileToForm(savedProfile));
    setFieldErrors({});
    setErrorMessage('');
    setSuccessMessage('');
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setFormData(profileToForm(savedProfile));
    setFieldErrors({});
    setErrorMessage('');
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    clearFeedback();

    if (!validateAll()) {
      setErrorMessage('অনুগ্রহ করে ফরমের প্রয়োজনীয় তথ্যগুলো সঠিকভাবে পূরণ করুন।');
      requestAnimationFrame(() => {
        alertBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return;
    }

    const token = localStorage.getItem('agrowish_token');
    if (!token) {
      setErrorMessage('অননুমোদিত অ্যাক্সেস। অনুগ্রহ করে পুনরায় লগইন করুন।');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        district: formData.district,
        upazila: formData.upazila,
        land_size: parseFloat(formData.land_size),
        soil_type: formData.soil_type,
        water_availability: formData.water_availability,
        season: formData.season,
        budget: parseFloat(formData.budget),
        farming_goal: formData.farming_goal?.trim() || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
        risk_preference: formData.risk_preference || 'MEDIUM',
        has_pond: Boolean(formData.has_pond),
        pond_size: formData.has_pond && formData.pond_size !== '' ? parseFloat(formData.pond_size) : 0,
        existing_resources: formData.existing_resources
      };

      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'খামারের তথ্য সংরক্ষণ করতে সমস্যা হয়েছে।');
      }

      const shouldRedirect = !hadExistingProfile;
      setHadExistingProfile(true);
      setSuccessMessage('আপনার খামারের তথ্য সফলভাবে সংরক্ষিত হয়েছে!');
      setSavedRecently(true);
      if (savedTimerRef.current) clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        setSavedRecently(false);
      }, 3500);
      if (onProfileSaved) {
        onProfileSaved(data.profile, true, shouldRedirect);
      }
    } catch (err) {
      setErrorMessage(err.message || 'সার্ভার সংযোগে ত্রুটি দেখা দিয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  const getSoilLabel = (val) => SOIL_OPTIONS.find((s) => s.value === val)?.label || val || '—';
  const getWaterLabel = (val) => WATER_OPTIONS.find((w) => w.value === val)?.label || val || '—';
  const getSeasonLabel = (val) => SEASON_OPTIONS.find((s) => s.value === val)?.label || val || '—';
  const getRiskLabel = (val) => RISK_OPTIONS.find((r) => r.value === val)?.label || val || 'মাঝারি ঝুঁকি';
  const getResourceLabel = (key) => RESOURCE_OPTIONS.find((r) => r.key === key)?.label || key;

  if (initialLoading) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex items-center justify-center min-h-[300px]">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium">খামারের তথ্য লোড হচ্ছে...</p>
        </div>
      </div>
    );
  }

  /* ======================================================================== */
  /* READ-ONLY SUMMARY VIEW (when farm profile is saved & not editing)        */
  /* ======================================================================== */
  if (!isEditing && savedProfile && isProfileComplete) {
    const resourceList = Array.isArray(savedProfile.existing_resources) ? savedProfile.existing_resources : [];
    const formattedUpdatedAt = savedProfile.updated_at
      ? new Date(savedProfile.updated_at).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' })
      : null;

    return (
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6">
        {/* Header with Edit Button */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-slate-100 gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                <Layers className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                সংরক্ষিত খামারের তথ্য
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              আপনার খামারের বর্তমান অবস্থা ও সম্পদের সম্পূর্ণ বিবরণ। প্রয়োজনে যেকোনো সময় পরিবর্তন করতে পারবেন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleStartEdit}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all cursor-pointer"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
              <span>তথ্য সম্পাদনা করুন</span>
            </button>

            {onViewRecommendations && (
              <button
                type="button"
                onClick={onViewRecommendations}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-11 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>ফসল সুপারিশ দেখুন</span>
              </button>
            )}
          </div>
        </div>

        {/* Success Message Banner */}
        {successMessage && (
          <div role="status" className="flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs sm:text-sm">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" aria-hidden="true" />
            <div className="font-semibold">{successMessage}</div>
          </div>
        )}

        {/* Section 1: Land & Soil */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm sm:text-base pb-2.5 border-b border-slate-200/60">
            <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>১. জমি ও ভৌগোলিক তথ্য</span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">জেলা</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{savedProfile.district || '—'}</dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">উপজেলা</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{savedProfile.upazila || '—'}</dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">চাষযোগ্য জমির পরিমাণ</dt>
              <dd className="text-sm font-bold text-emerald-700 mt-1">{savedProfile.land_size} শতক</dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">মাটির ধরন</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{getSoilLabel(savedProfile.soil_type)}</dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70 sm:col-span-2">
              <dt className="text-[11px] font-semibold text-slate-500">পানির প্রাপ্যতা ও সেচ সুবিধা</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{getWaterLabel(savedProfile.water_availability)}</dd>
            </div>
          </dl>
        </div>

        {/* Section 2: Season, Budget & Goals */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm sm:text-base pb-2.5 border-b border-slate-200/60">
            <Calendar className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>২. মৌসুম, বাজেট ও চাষাবাদের লক্ষ্য</span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">চাষাবাদের মৌসুম</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{getSeasonLabel(savedProfile.season)}</dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">নির্ধারিত মোট বাজেট</dt>
              <dd className="text-sm font-bold text-emerald-700 mt-1">
                ৳ {Number(savedProfile.budget || 0).toLocaleString('bn-BD')} টাকা
              </dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">চাষাবাদের লক্ষ্য</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">
                {savedProfile.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা'}
              </dd>
            </div>
            <div className="bg-white p-3.5 rounded-xl border border-slate-200/70">
              <dt className="text-[11px] font-semibold text-slate-500">ঝুঁকি গ্রহণের প্রবণতা</dt>
              <dd className="text-sm font-bold text-slate-900 mt-1">{getRiskLabel(savedProfile.risk_preference)}</dd>
            </div>
          </dl>
        </div>

        {/* Section 3: Pond & Existing Resources */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-4">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-sm sm:text-base pb-2.5 border-b border-slate-200/60">
            <Waves className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>৩. পুকুর ও বিদ্যমান খামার সম্পদ</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200/70">
              <div className="text-[11px] font-semibold text-slate-500">পুকুর / জলাশয়ের তথ্য</div>
              <div className="text-sm font-bold text-slate-900 mt-1">
                {savedProfile.has_pond
                  ? `হ্যাঁ, পুকুর আছে (${savedProfile.pond_size || 0} শতক)`
                  : 'খামারে কোনো পুকুর নেই'}
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200/70">
              <div className="text-[11px] font-semibold text-slate-500 mb-2">বিদ্যমান সহায়ক সম্পদ</div>
              {resourceList.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {resourceList.map((key) => (
                    <span
                      key={key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      {getResourceLabel(key)}
                    </span>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500">কোনো অতিরিক্ত সম্পদ নির্বাচিত হয়নি</div>
              )}
            </div>
          </div>

          {formattedUpdatedAt && (
            <p className="text-[11px] text-slate-400 text-right">
              সর্বশেষ হালনাগাদ: {formattedUpdatedAt}
            </p>
          )}
        </div>
      </div>
    );
  }

  /* ======================================================================== */
  /* EDIT / CREATE FORM VIEW                                                  */
  /* ======================================================================== */
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs">
      {/* Header Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 gap-3">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
              <Layers className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="text-xl font-bold text-slate-900">
              {isProfileComplete ? 'খামারের তথ্য সম্পাদনা করুন' : 'খামারের বর্তমান অবস্থা ও সম্পদ সমীক্ষা'}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            আপনার খামারের মাটি, পানির উৎস, বাজেট, লক্ষ্য ও বিদ্যমান সম্পদ দিন যাতে এআই সঠিক ফসল নির্ধারণ করতে পারে।
          </p>
        </div>

        {isProfileComplete && (
          <button
            type="button"
            onClick={handleCancelEdit}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-10 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer self-start sm:self-auto"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>বাতিল করুন</span>
          </button>
        )}
      </div>

      {/* Alert Banners */}
      <div ref={alertBannerRef}>
        {errorMessage && (
          <div className="mt-6 flex items-start gap-2.5 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs sm:text-sm animate-in fade-in">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-500" />
            <div className="font-medium">{errorMessage}</div>
          </div>
        )}

        {successMessage && (
          <div className="mt-6 flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs sm:text-sm animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
            <div className="font-semibold">{successMessage}</div>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-6">
        
        {/* ============================================================== */}
        {/* CARD 1: জমির ও মাটির তথ্য                                      */}
        {/* ============================================================== */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-5">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base pb-3 border-b border-slate-200/60">
            <MapPin className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>১. জমি ও ভৌগোলিক তথ্য</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* District */}
            <div>
              <label htmlFor="farm-district" className="block text-xs font-semibold text-slate-700 mb-1.5">
                জেলা <span className="text-rose-500">*</span>
              </label>
              <select
                id="farm-district"
                name="district"
                value={formData.district}
                onChange={handleChange}
                className={`w-full py-2.5 px-3 bg-white border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                  fieldErrors.district
                    ? 'border-rose-300 focus:ring-rose-400'
                    : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                }`}
              >
                {BD_DISTRICTS.map((dist, idx) => (
                  <option key={idx} value={dist}>{dist}</option>
                ))}
              </select>
              {fieldErrors.district && (
                <p className="text-xs text-rose-500 mt-1">{fieldErrors.district}</p>
              )}
            </div>

            {/* Upazila */}
            <div>
              <label htmlFor="farm-upazila" className="block text-xs font-semibold text-slate-700 mb-1.5">
                উপজেলা <span className="text-rose-500">*</span>
              </label>
              <input
                id="farm-upazila"
                type="text"
                name="upazila"
                value={formData.upazila}
                onChange={handleChange}
                placeholder="যেমন: শেরপুর, শিবগঞ্জ বা সদর"
                className={`w-full py-2.5 px-3 bg-white border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                  fieldErrors.upazila
                    ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/10'
                    : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                }`}
              />
              {fieldErrors.upazila && (
                <p className="text-xs text-rose-500 mt-1">{fieldErrors.upazila}</p>
              )}
            </div>

            {/* Land Size */}
            <div>
              <label htmlFor="farm-land-size" className="block text-xs font-semibold text-slate-700 mb-1.5">
                চাষযোগ্য জমির পরিমাণ (শতক/শতাংশ) <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="farm-land-size"
                  type="number"
                  step="0.01"
                  min="0.1"
                  name="land_size"
                  value={formData.land_size}
                  onChange={handleChange}
                  placeholder="যেমন: ২৫ বা ৫০"
                  className={`w-full py-2.5 pl-3 pr-14 bg-white border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                    fieldErrors.land_size
                      ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/10'
                      : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                  }`}
                />
                <span className="absolute right-3 top-2.5 text-xs text-slate-400 font-semibold">
                  শতক
                </span>
              </div>
              {fieldErrors.land_size && (
                <p className="text-xs text-rose-500 mt-1">{fieldErrors.land_size}</p>
              )}
            </div>
          </div>

          {/* Soil Type and Water Availability */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                মাটির ধরন <span className="text-rose-500">*</span>
              </span>
              <div className="grid grid-cols-2 gap-2">
                {SOIL_OPTIONS.map((soil) => (
                  <button
                    key={soil.value}
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setFormData((p) => ({ ...p, soil_type: soil.value }));
                    }}
                    className={`p-3 text-left border rounded-xl transition-all cursor-pointer ${
                      formData.soil_type === soil.value
                        ? 'border-emerald-500 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="text-xs font-bold">{soil.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 leading-tight">{soil.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                পানির প্রাপ্যতা ও সেচ সুবিধা <span className="text-rose-500">*</span>
              </span>
              <div className="space-y-2">
                {WATER_OPTIONS.map((water) => (
                  <button
                    key={water.value}
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setFormData((p) => ({ ...p, water_availability: water.value }));
                    }}
                    className={`w-full p-2.5 px-3 flex items-center justify-between border rounded-xl transition-all cursor-pointer ${
                      formData.water_availability === water.value
                        ? 'border-emerald-500 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Droplet className={`w-4 h-4 ${formData.water_availability === water.value ? 'text-emerald-600' : 'text-slate-400'}`} aria-hidden="true" />
                      <span className="text-xs font-medium">{water.label}</span>
                    </div>
                    {formData.water_availability === water.value && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* CARD 2: মৌসুম, বাজেট ও চাষাবাদের লক্ষ্য */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-5">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base pb-3 border-b border-slate-200/60">
            <Calendar className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>২. মৌসুম, বাজেট ও চাষাবাদের লক্ষ্য</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Season Selection */}
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">
                বর্তমান চাষাবাদ মৌসুম <span className="text-rose-500">*</span>
              </span>
              <div className="space-y-2">
                {SEASON_OPTIONS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => {
                      clearFeedback();
                      setFormData((p) => ({ ...p, season: s.value }));
                    }}
                    className={`w-full p-3 text-left border rounded-xl transition-all cursor-pointer ${
                      formData.season === s.value
                        ? 'border-emerald-500 bg-emerald-50/80 text-emerald-900 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{s.label}</span>
                      {formData.season === s.value && <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" />}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">উপযোগী ফসল: {s.tag}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Farming Budget */}
            <div className="space-y-4">
              <div>
                <label htmlFor="farm-budget" className="block text-xs font-semibold text-slate-700 mb-2">
                  চাষাবাদের জন্য নির্ধারিত মোট বাজেট (টাকা) <span className="text-rose-500">*</span>
                </label>
                <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-3">
                  <div className="relative">
                    <Wallet className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" aria-hidden="true" />
                    <input
                      id="farm-budget"
                      type="number"
                      min="0"
                      step="500"
                      name="budget"
                      value={formData.budget}
                      onChange={handleChange}
                      placeholder="যেমন: ২৫০০০"
                      className={`w-full py-2.5 pl-10 pr-16 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                        fieldErrors.budget
                          ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/10'
                          : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                      }`}
                    />
                    <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">
                      ৳ (টাকা)
                    </span>
                  </div>
                  {fieldErrors.budget && (
                    <p className="text-xs text-rose-500">{fieldErrors.budget}</p>
                  )}

                  <div className="text-[11px] text-slate-500 leading-relaxed bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100 flex items-start gap-1.5">
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      বীজ, সার, সেচ, বালাইনাশক এবং শ্রমিকের আনুমানিক মোট খরচ বিবেচনা করে আপনার বাজেট নির্ধারণ করুন।
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Farming Goal & Risk Preference */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200/60">
            <div>
              <label htmlFor="farm-goal" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <Target className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>চাষাবাদের মূল লক্ষ্য</span>
              </label>
              <div className="bg-white p-4 border border-slate-200 rounded-2xl space-y-3">
                <div className="relative">
                  <Wallet className="absolute left-3.5 top-3 w-4 h-4 text-slate-400" />
                  <input
                    type="number"
                    min="0"
                    step="any"
                    name="budget"
                    value={formData.budget}
                    onChange={handleChange}
                    placeholder="যেমন: ২৫০০০"
                    className={`w-full py-2.5 pl-10 pr-12 bg-slate-50 border rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 transition-all ${
                      fieldErrors.budget
                        ? 'border-rose-300 focus:ring-rose-400 bg-rose-50/10'
                        : 'border-slate-200 focus:ring-emerald-500 focus:border-emerald-500'
                    }`}
                  />
                  <span className="absolute right-3.5 top-2.5 text-xs text-slate-400 font-bold">
                    ৳ (টাকা)
                  </span>
                </div>
                {fieldErrors.budget && (
                  <p className="text-xs text-rose-500">{fieldErrors.budget}</p>
                )}

            <div>
              <label htmlFor="farm-risk" className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                <ShieldAlert className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>ঝুঁকি গ্রহণের প্রবণতা</span>
              </label>
              <select
                id="farm-risk"
                name="risk_preference"
                value={formData.risk_preference}
                onChange={handleChange}
                className="w-full py-2.5 px-3 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              >
                {RISK_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* CARD 3: বিদ্যমান খামার সম্পদ */}
        <div className="p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/80 space-y-5">
          <div className="flex items-center gap-2 text-slate-800 font-bold text-base pb-3 border-b border-slate-200/60">
            <Waves className="w-4 h-4 text-emerald-600" aria-hidden="true" />
            <span>৩. বিদ্যমান খামার সম্পদ সমীক্ষা</span>
          </div>

          <div className="p-4 bg-white border border-slate-200 rounded-2xl space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                name="has_pond"
                checked={formData.has_pond}
                onChange={handleChange}
                className="w-5 h-5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
              />
              <span className="text-xs sm:text-sm font-bold text-slate-800">
                খামারে কোনো সক্রিয় পুকুর বা জলাশয় আছে কি?
              </span>
            </label>

            {formData.has_pond && (
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
                <label htmlFor="farm-pond-size" className="block text-xs font-semibold text-slate-700">
                  পুকুরের আয়তন (শতক/শতাংশ)
                </label>
                <div className="relative max-w-xs">
                  <input
                    id="farm-pond-size"
                    type="number"
                    step="0.01"
                    min="0"
                    name="pond_size"
                    value={formData.pond_size}
                    onChange={handleChange}
                    placeholder="যেমন: ১০ শতক"
                    className="w-full py-2 pl-3 pr-12 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <span className="absolute right-3 top-2 text-xs text-slate-400 font-semibold">
                    শতক
                  </span>
                </div>
                {fieldErrors.pond_size && (
                  <p className="text-xs text-rose-500">{fieldErrors.pond_size}</p>
                )}
              </div>
            )}
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              অন্যান্য সহায়ক বা সমন্বিত কৃষি সম্পদ (টিক চিহ্ন দিন):
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {RESOURCE_OPTIONS.map((res) => {
                const IconComponent = res.icon;
                const isChecked = (formData.existing_resources || []).includes(res.key);
                return (
                  <label
                    key={res.key}
                    className={`p-3 border rounded-xl flex items-center gap-2.5 cursor-pointer transition-all ${
                      isChecked
                        ? 'border-emerald-500 bg-emerald-50/80 text-emerald-900 shadow-2xs ring-1 ring-emerald-500/20'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleResourceToggle(res.key)}
                      className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                    />
                    <IconComponent className={`w-4 h-4 ${isChecked ? 'text-emerald-700' : 'text-slate-400'}`} aria-hidden="true" />
                    <span className="text-xs font-medium">{res.label}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Save Feedback Banners (immediately visible near Submit Button) */}
        {errorMessage && (
          <div role="alert" className="flex items-start gap-2.5 p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs sm:text-sm animate-in fade-in">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-rose-500" />
            <div className="font-medium">{errorMessage}</div>
          </div>
        )}

        {successMessage && (
          <div role="status" className="flex items-center gap-2.5 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs sm:text-sm animate-in fade-in">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
            <div className="font-semibold">{successMessage}</div>
          </div>
        )}

        {/* Submit Action (FR-30) */}
        <div className="flex items-center justify-end gap-3 pt-1">
          <button
            type="submit"
            disabled={loading}
            className={`w-full sm:w-auto px-8 py-3.5 ${
              savedRecently
                ? 'bg-emerald-700 hover:bg-emerald-800'
                : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800'
            } disabled:opacity-60 text-white font-bold rounded-2xl shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition-all cursor-pointer text-xs sm:text-sm`}
          >
            {loading ? (
              <>
                <svg className="animate-spin h-4 w-4 text-white" viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>সংরক্ষণ করা হচ্ছে...</span>
              </>
            ) : savedRecently ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>সংরক্ষিত হয়েছে ✓</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>খামারের তথ্য সংরক্ষণ করুন</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
