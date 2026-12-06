/**
 * agroWish Frontend - Resource Inventory & Farming Goal Manager
 * SRS Reference: FR-05 (Budget/Goal), FR-06 (Resource Inventory), FR-07 (Validation), FR-11 (Resource Planning), FR-27 (Data Isolation)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Waves,
  Feather,
  Egg,
  Wheat,
  Recycle,
  Droplet,
  Plus,
  Trash2,
  Wallet,
  Target,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ShieldAlert,
  BarChart3,
  Sprout,
  TrendingUp,
  Layers,
  Compass,
  Info,
  RefreshCw
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const RESOURCE_TYPES = [
  { value: 'pond', label: 'পুকুর / জলাশয় (Pond)', defaultUnit: 'শতক', icon: Waves },
  { value: 'livestock', label: 'গবাদিপশু - গরু/মহিষ/ছাগল (Livestock)', defaultUnit: 'টি', icon: Feather },
  { value: 'poultry', label: 'হাঁস-মুরগি / পোল্ট্রি (Poultry)', defaultUnit: 'টি', icon: Egg },
  { value: 'crop_residue', label: 'ফসলের উচ্ছিষ্ট / খড়-নাড়া (Crop Residue)', defaultUnit: 'কেজি', icon: Wheat },
  { value: 'organic_material', label: 'জৈব সার / কম্পোস্ট / কচুরিপানা (Organic)', defaultUnit: 'কেজি', icon: Recycle },
  { value: 'water', label: 'সেচ বা পানির উৎস (Water Source)', defaultUnit: 'পাম্প/ঘণ্টা', icon: Droplet }
];

const RISK_OPTIONS = [
  { value: 'LOW', label: 'কম ঝুঁকি ও স্থায়ী আয়' },
  { value: 'MEDIUM', label: 'সুষম ঝুঁকি ও লাভ' },
  { value: 'HIGH', label: 'উচ্চ মুনাফা (বাণিজ্যিক)' }
];

const GOAL_PRESETS = [
  'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
  'সর্বোচ্চ বাণিজ্যিক মুনাফা অর্জন',
  'কম খরচে জৈব ও সমন্বিত চাষ',
  'পারিবারিক পুষ্টি ও স্বল্প ঝুঁকি'
];

const LAND_SOURCE_LABELS = {
  lands: { bn: 'সংরক্ষিত জমি প্লট থেকে', en: 'From Saved Land Plots' },
  profile: { bn: 'খামার প্রোফাইল থেকে', en: 'From Farm Profile' },
  default_1_bigha: { bn: 'আদর্শ ১ বিঘা (৩৩ শতক)', en: 'Standard 1 Bigha (33 Dec)' }
};

const LOCAL_RESOURCE_PREVIEWS = {
  pond: {
    bn: ['মিশ্র মাছ চাষ (রুই, কাতলা, তেলাপিয়া)', 'পুকুরপাড়ে লাউ, শিম, পেঁপে ও কলা', 'মাছ ও হাঁস/পোল্ট্রি সমন্বিত চাষ'],
    en: ['Mixed fish culture (Rui, Catla, Tilapia)', 'Pond-dyke gourd, bean, papaya & banana', 'Integrated fish-duck/poultry farming']
  },
  livestock: {
    bn: ['গোবর থেকে কেঁচো সার (ভার্মিকম্পোস্ট)', 'উন্নত গো-খাদ্য ঘাস (নেপিয়ার পাংচং)', 'জৈব সার-ভিত্তিক আলু, টমেটো, বেগুন', 'বায়োগ্যাস ও বায়ো-স্লারি সার'],
    en: ['Vermicompost from cow dung', 'High-yield fodder grass (Napier)', 'Organic-manured potato, tomato & brinjal', 'Biogas & bio-slurry fertilizer']
  },
  poultry: {
    bn: ['পোল্ট্রি লিটার কম্পোস্টে ভুট্টা ও সবজি', 'পুকুর থাকলে পোল্ট্রি-কাম-ফিশ চাষ', 'পোল্ট্রি ফিডের জন্য ভুট্টা ও সয়াবিন'],
    en: ['Maize & veggies with poultry litter compost', 'Poultry-cum-fish farming (with pond)', 'Hybrid maize & soybean for feed']
  },
  crop_residue: {
    bn: ['ধানের খড়ে অয়েস্টার (ঝিনুক) মাশরুম চাষ', 'খড়ের মালচিংয়ে আলু, রসুন ও তরমুজ', 'কম্পোস্ট ও ইউরিয়া-মোলাসেস খড় (UMS)'],
    en: ['Oyster mushroom on rice straw', 'Straw-mulched potato, garlic & watermelon', 'Compost & Urea-Molasses Straw (UMS)']
  },
  organic_material: {
    bn: ['কচুরিপানায় ভাসমান সবজি বেড (ধাপ চাষ)', 'বিষমুক্ত নিরাপদ সবজি (টমেটো, বেগুন, শিম)', 'বাণিজ্যিক ভার্মিকম্পোস্ট ও ট্রাইকো-কম্পোস্ট'],
    en: ['Floating beds with water hyacinth', 'Safe organic vegetables (tomato, brinjal)', 'Commercial vermicompost / tricho-compost']
  },
  water: {
    bn: ['বোরো ধান (ব্রি ধান৮৯, ১০০ — AWD সেচ)', 'বারোমাসি ও গ্রীষ্মকালীন উচ্চমূল্যের সবজি', 'সেচভিত্তিক ভুট্টা, আলু, পেঁয়াজ ও রসুন'],
    en: ['High-yield Boro rice (BRRI dhan89, 100 - AWD)', 'Year-round & summer vegetables', 'Irrigated maize, potato, onion & garlic']
  }
};

function formatBDT(amount) {
  const n = Math.round(Number(amount) || 0);
  return `৳${n.toLocaleString('en-US')}`;
}

export default function ResourceManager({ onGenerateIntegrated }) {
  const { lang } = useLanguage();
  const [resources, setResources] = useState([]);
  const [goals, setGoals] = useState({
    budget: '',
    farming_goal: 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
    risk_preference: 'MEDIUM'
  });

  const [newResource, setNewResource] = useState({
    resource_name: '',
    resource_type: 'pond',
    quantity: '',
    unit: 'শতক',
    notes: ''
  });

  const [loading, setLoading] = useState(true);
  const [savingGoals, setSavingGoals] = useState(false);
  const [addingResource, setAddingResource] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resErrors, setResErrors] = useState({});
  const [chartData, setChartData] = useState(null);
  const [chartLoading, setChartLoading] = useState(false);
  const [affordabilityFilter, setAffordabilityFilter] = useState('ALL');
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [resourceTypeFilter, setResourceTypeFilter] = useState('ALL');

  const nameInputRef = useRef(null);

  const fetchCultivationChart = async () => {
    const token = localStorage.getItem('agrowish_token');
    if (!token) return;
    setChartLoading(true);
    try {
      const res = await fetch('/api/resources/cultivation-chart', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setChartData(data);
      }
    } catch {
      // keep previous chart snapshot on transient network error
    } finally {
      setChartLoading(false);
    }
  };

  const fetchResourcesAndGoals = async () => {
    const token = localStorage.getItem('agrowish_token');
    if (!token) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/resources', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setResources(data.resources || []);
        if (data.goals) {
          setGoals({
            budget: data.goals.budget !== undefined && data.goals.budget !== null ? String(data.goals.budget) : '',
            farming_goal: data.goals.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
            risk_preference: data.goals.risk_preference || 'MEDIUM'
          });
        }
      }
    } catch (err) {
      setErrorMsg('সম্পদের তথ্য লোড করতে সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResourcesAndGoals();
    fetchCultivationChart();
  }, []);

  const handleSaveGoals = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const numBudget = parseFloat(goals.budget);
    if (goals.budget === '' || isNaN(numBudget) || numBudget < 0) {
      setErrorMsg('বাজেট সঠিকভাবে লিখুন (কমপক্ষে ০ টাকা)।');
      return;
    }

    const token = localStorage.getItem('agrowish_token');
    setSavingGoals(true);
    try {
      const res = await fetch('/api/resources/goals', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          budget: numBudget,
          farming_goal: goals.farming_goal,
          risk_preference: goals.risk_preference
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'লক্ষ্য সংরক্ষণ ব্যর্থ হয়েছে।');
      setStatusMsg(data.message || 'লক্ষ্য ও বাজেট সংরক্ষিত হয়েছে!');
      fetchCultivationChart();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSavingGoals(false);
    }
  };

  const handleResourceTypeChange = (typeVal) => {
    const found = RESOURCE_TYPES.find((t) => t.value === typeVal);
    setNewResource((prev) => ({
      ...prev,
      resource_type: typeVal,
      unit: found ? found.defaultUnit : prev.unit
    }));
  };

  const validateResourceField = (field, value) => {
    if (field === 'resource_name' && (!value || value.trim().length < 2)) {
      return 'সম্পদের নাম কমপক্ষে ২ অক্ষরের হতে হবে';
    }
    if (field === 'quantity') {
      const n = parseFloat(value);
      if (value === '' || isNaN(n) || n <= 0) return 'পরিমাণ শূন্যের বেশি সংখ্যা লিখুন';
    }
    if (field === 'unit' && (!value || !value.trim())) {
      return 'একক উল্লেখ করুন';
    }
    return '';
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');

    const errs = {};
    const nameErr = validateResourceField('resource_name', newResource.resource_name);
    if (nameErr) errs.resource_name = nameErr;
    const qtyErr = validateResourceField('quantity', newResource.quantity);
    if (qtyErr) errs.quantity = qtyErr;
    const unitErr = validateResourceField('unit', newResource.unit);
    if (unitErr) errs.unit = unitErr;

    setResErrors(errs);
    if (Object.keys(errs).length > 0) {
      nameInputRef.current?.focus();
      return;
    }

    const token = localStorage.getItem('agrowish_token');
    setAddingResource(true);
    try {
      const res = await fetch('/api/resources', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          resource_name: newResource.resource_name.trim(),
          resource_type: newResource.resource_type,
          quantity: parseFloat(newResource.quantity),
          unit: newResource.unit.trim(),
          notes: newResource.notes.trim()
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'সম্পদ যোগ করতে সমস্যা হয়েছে।');

      setResources((prev) => [data.resource, ...prev]);
      setNewResource((prev) => ({ ...prev, resource_name: '', quantity: '', notes: '' }));
      setResErrors({});
      setStatusMsg(data.message || 'নতুন খামার সম্পদ যুক্ত হয়েছে!');
      fetchCultivationChart();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setAddingResource(false);
    }
  };

  const handleDeleteResource = async (resourceId) => {
    setStatusMsg('');
    setErrorMsg('');
    const token = localStorage.getItem('agrowish_token');
    try {
      const res = await fetch(`/api/resources/${resourceId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'মুছে ফেলা সম্ভব হয়নি।');
      setResources((prev) => prev.filter((r) => r.resource_id !== resourceId));
      setStatusMsg(data.message || 'সম্পদটি তালিকা থেকে সরানো হয়েছে।');
      fetchCultivationChart();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200/80 shadow-xs flex flex-col items-center justify-center min-h-[280px]">
        <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin mb-3" />
        <p className="text-sm text-slate-600 font-medium">খামারের সম্পদ ও লক্ষ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Status & Error Live Regions */}
      {statusMsg && (
        <div role="status" aria-live="polite" className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2.5 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2.5 text-xs sm:text-sm font-medium">
          <AlertCircle className="w-5 h-5 text-rose-500 flex-shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Farming Goals & Budget Card (FR-05) */}
      <section aria-labelledby="goals-heading" className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl">
              <Target className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="goals-heading" className="text-lg sm:text-xl font-bold text-slate-900">
                বাজেট ও চাষাবাদের লক্ষ্য নির্ধারণ
              </h2>
              <p className="text-xs text-slate-500">
                আপনার নির্ধারিত পুঁজি ও ঝুঁকির পছন্দ অনুযায়ী এআই ফসল ও সমন্বিত চাষ বাছাই করবে।
              </p>
            </div>
          </div>
          {onGenerateIntegrated && (
            <button
              type="button"
              onClick={onGenerateIntegrated}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-12 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition-all cursor-pointer self-start sm:self-auto"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              <span>সমন্বিত সুপারিশ তৈরি করুন</span>
            </button>
          )}
        </div>

        <form onSubmit={handleSaveGoals} noValidate className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <div>
            <label htmlFor="goal-budget" className="block text-xs font-semibold text-slate-700 mb-1.5">
              মোট বিনিয়োগ বাজেট (টাকা) <span className="text-rose-500" aria-hidden="true">*</span>
            </label>
            <div className="relative">
              <Wallet className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" aria-hidden="true" />
              <input
                id="goal-budget"
                name="budget"
                type="number"
                min="0"
                step="any"
                required
                value={goals.budget}
                onChange={(e) => setGoals((p) => ({ ...p, budget: e.target.value }))}
                className="w-full min-h-12 pl-10 pr-12 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
                placeholder="যেমন: ৩৫০০০"
              />
              <span className="absolute right-3.5 top-3.5 text-xs font-bold text-slate-400">৳</span>
            </div>
          </div>

          <div>
            <label htmlFor="goal-target" className="block text-xs font-semibold text-slate-700 mb-1.5">
              প্রধান লক্ষ্য (Farming Goal)
            </label>
            <select
              id="goal-target"
              name="farming_goal"
              value={goals.farming_goal}
              onChange={(e) => setGoals((p) => ({ ...p, farming_goal: e.target.value }))}
              className="w-full min-h-12 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
            >
              {GOAL_PRESETS.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="goal-risk" className="block text-xs font-semibold text-slate-700 mb-1.5">
              ঝুঁকি গ্রহণের মাত্রা
            </label>
            <div className="flex gap-2">
              <select
                id="goal-risk"
                name="risk_preference"
                value={goals.risk_preference}
                onChange={(e) => setGoals((p) => ({ ...p, risk_preference: e.target.value }))}
                className="flex-1 min-h-12 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              >
                {RISK_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
              <button
                type="submit"
                disabled={savingGoals}
                className="px-5 min-h-12 bg-slate-900 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl transition-all cursor-pointer"
              >
                {savingGoals ? 'সংরক্ষণ...' : 'সংরক্ষণ'}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* 2. Add New Resource + Recorded Resource Inventory List (FR-06, FR-11) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Form: Add Resource */}
        <section aria-labelledby="add-resource-heading" className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
            <Plus className="w-5 h-5 text-emerald-600" aria-hidden="true" />
            <h2 id="add-resource-heading" className="text-base sm:text-lg font-bold text-slate-900">
              নতুন খামার সম্পদ যোগ করুন
            </h2>
          </div>

          <form onSubmit={handleAddResource} className="mt-4 space-y-4">
            <div>
              <label htmlFor="res-type" className="block text-xs font-semibold text-slate-700 mb-1.5">
                সম্পদের ধরন <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <select
                id="res-type"
                name="resource_type"
                value={newResource.resource_type}
                onChange={(e) => handleResourceTypeChange(e.target.value)}
                className="w-full min-h-12 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800"
              >
                {RESOURCE_TYPES.map((rt) => (
                  <option key={rt.value} value={rt.value}>{rt.label}</option>
                ))}
              </select>

              {(() => {
                const guide = chartData?.resource_type_guides?.[newResource.resource_type];
                const examples = lang === 'bn'
                  ? (guide?.quick_examples_bn || LOCAL_RESOURCE_PREVIEWS[newResource.resource_type]?.bn || [])
                  : (guide?.quick_examples_en || LOCAL_RESOURCE_PREVIEWS[newResource.resource_type]?.en || []);
                return (
                  <div className="mt-2 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-1.5 font-bangla">
                    <div className="text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
                      <Sprout className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>
                        {lang === 'bn' ? 'এই সম্পদ দিয়ে যা চাষ করা যায়:' : 'What you can cultivate with this resource:'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {examples.slice(0, 3).map((ex, idx) => (
                        <span
                          key={idx}
                          className="inline-block text-[11px] px-2 py-0.5 rounded-lg bg-white text-emerald-800 border border-emerald-200 font-medium"
                        >
                          {ex}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>

            <div>
              <label htmlFor="res-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                সম্পদের নাম বা বিবরণ <span className="text-rose-500" aria-hidden="true">*</span>
              </label>
              <input
                ref={nameInputRef}
                id="res-name"
                name="resource_name"
                type="text"
                required
                aria-invalid={resErrors.resource_name ? 'true' : undefined}
                aria-describedby={resErrors.resource_name ? 'res-name-err' : undefined}
                value={newResource.resource_name}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewResource((p) => ({ ...p, resource_name: val }));
                  if (resErrors.resource_name) {
                    setResErrors((p) => ({ ...p, resource_name: validateResourceField('resource_name', val) }));
                  }
                }}
                onBlur={(e) => setResErrors((p) => ({ ...p, resource_name: validateResourceField('resource_name', e.target.value) }))}
                placeholder="যেমন: বাড়ির পুকুর / ২টি দুগ্ধবতী গাভী"
                className={`w-full min-h-12 px-3 py-2.5 bg-slate-50 border rounded-xl text-sm ${
                  resErrors.resource_name ? 'border-rose-400' : 'border-slate-200'
                }`}
              />
              {resErrors.resource_name && (
                <p id="res-name-err" className="text-xs text-rose-600 mt-1">{resErrors.resource_name}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="res-qty" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  পরিমাণ <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <input
                  id="res-qty"
                  name="quantity"
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  aria-invalid={resErrors.quantity ? 'true' : undefined}
                  aria-describedby={resErrors.quantity ? 'res-qty-err' : undefined}
                  value={newResource.quantity}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewResource((p) => ({ ...p, quantity: val }));
                    if (resErrors.quantity) {
                      setResErrors((p) => ({ ...p, quantity: validateResourceField('quantity', val) }));
                    }
                  }}
                  onBlur={(e) => setResErrors((p) => ({ ...p, quantity: validateResourceField('quantity', e.target.value) }))}
                  placeholder="যেমন: ১০"
                  className={`w-full min-h-12 px-3 py-2.5 bg-slate-50 border rounded-xl text-sm ${
                    resErrors.quantity ? 'border-rose-400' : 'border-slate-200'
                  }`}
                />
                {resErrors.quantity && (
                  <p id="res-qty-err" className="text-xs text-rose-600 mt-1">{resErrors.quantity}</p>
                )}
              </div>

              <div>
                <label htmlFor="res-unit" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  একক <span className="text-rose-500" aria-hidden="true">*</span>
                </label>
                <input
                  id="res-unit"
                  name="unit"
                  type="text"
                  required
                  value={newResource.unit}
                  onChange={(e) => setNewResource((p) => ({ ...p, unit: e.target.value }))}
                  placeholder="শতক / টি / কেজি"
                  className="w-full min-h-12 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
                />
              </div>
            </div>

            <div>
              <label htmlFor="res-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                অতিরিক্ত নোট (ঐচ্ছিক)
              </label>
              <input
                id="res-notes"
                name="notes"
                type="text"
                value={newResource.notes}
                onChange={(e) => setNewResource((p) => ({ ...p, notes: e.target.value }))}
                placeholder="যেমন: সারা বছর পানি থাকে বা প্রতিদিন গোবর পাওয়া যায়"
                className="w-full min-h-12 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={addingResource}
              className="w-full min-h-12 py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-2xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer text-sm"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{addingResource ? 'যোগ করা হচ্ছে...' : 'সম্পদ তালিকায় যোগ করুন'}</span>
            </button>
          </form>
        </section>

        {/* Recorded Resource Inventory List */}
        <section aria-labelledby="resource-list-heading" className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <h2 id="resource-list-heading" className="text-base sm:text-lg font-bold text-slate-900">
              নিবন্ধিত খামার সম্পদসমূহ ({resources.length} টি)
            </h2>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              সমন্বিত চাষে ব্যবহৃত হবে
            </span>
          </div>

          {resources.length === 0 ? (
            <div className="py-12 text-center space-y-2 text-slate-500">
              <ShieldAlert className="w-10 h-10 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">এখনো কোনো বিস্তারিত সম্পদ যোগ করা হয়নি।</p>
              <p className="text-xs">বাম পাশের ফরম থেকে পুকুর, গবাদিপশু, হাঁস-মুরগি বা খড়/কম্পোস্ট যোগ করুন।</p>
            </div>
          ) : (
            <div tabIndex={0} role="region" aria-label="নিবন্ধিত খামার সম্পদের তালিকা" className="mt-4 overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <caption className="visually-hidden">কৃষকের নিবন্ধিত খামার সম্পদসমূহ</caption>
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-700">
                  <tr>
                    <th scope="col" className="py-3 px-3 font-bold">সম্পদের নাম</th>
                    <th scope="col" className="py-3 px-3 font-bold">ধরন</th>
                    <th scope="col" className="py-3 px-3 font-bold">পরিমাণ</th>
                    <th scope="col" className="py-3 px-3 font-bold text-right">পদক্ষেপ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {resources.map((item) => {
                    const typeMeta = RESOURCE_TYPES.find((t) => t.value === item.resource_type) || RESOURCE_TYPES[0];
                    const IconComp = typeMeta.icon;
                    return (
                      <tr key={item.resource_id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-800">{item.resource_name}</div>
                          {item.notes && <div className="text-[11px] text-slate-500 mt-0.5">{item.notes}</div>}
                        </td>
                        <td className="py-3 px-3">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200">
                            <IconComp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                            <span>{typeMeta.label.split('(')[0].trim()}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 font-bold text-slate-700">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteResource(item.resource_id)}
                            aria-label={`${item.resource_name} মুছে ফেলুন`}
                            className="inline-flex items-center justify-center min-w-10 min-h-10 p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* 2.5 Possible Cultivation List for Saved Farm Resources */}
      {(() => {
        const resCultList = chartData?.resource_cultivation_list || [];
        const savedTypeKeys = [...new Set(resCultList.map((item) => item.resource_type))];
        const activeFilter =
          resourceTypeFilter === 'ALL' || savedTypeKeys.includes(resourceTypeFilter)
            ? resourceTypeFilter
            : 'ALL';
        const filteredResList = activeFilter === 'ALL'
          ? resCultList
          : resCultList.filter((item) => item.resource_type === activeFilter);

        return (
          <section
            aria-labelledby="saved-resource-cultivation-heading"
            className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-5"
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl shrink-0">
                  <Sprout className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="saved-resource-cultivation-heading" className="text-lg sm:text-xl font-bold text-slate-900 font-bangla">
                    {lang === 'bn'
                      ? 'সংরক্ষিত খামার সম্পদ অনুযায়ী সম্ভাব্য চাষের তালিকা'
                      : 'Possible Cultivation List for Saved Farm Resources'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-bangla">
                    {lang === 'bn'
                      ? 'আপনার সংরক্ষিত প্রতিটি সম্পদ (পুকুর, গবাদিপশু, হাঁস-মুরগি, খড়, জৈব সার ও সেচ) কাজে লাগিয়ে কী কী চাষ ও উৎপাদন করা সম্ভব তার পূর্ণাঙ্গ তালিকা।'
                      : 'Tailored cultivation, fish, mushroom, compost, and integrated farming options unlocked by each saved resource.'}
                  </p>
                </div>
              </div>

              {resCultList.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={lang === 'bn' ? 'সম্পদ ফিল্টার' : 'Resource Type Filter'}>
                  <button
                    type="button"
                    aria-pressed={activeFilter === 'ALL'}
                    onClick={() => setResourceTypeFilter('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer font-bangla border ${
                      activeFilter === 'ALL'
                        ? 'bg-emerald-800 text-white border-emerald-800'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {lang === 'bn' ? `সব সংরক্ষিত সম্পদ (${resCultList.length})` : `All Saved (${resCultList.length})`}
                  </button>
                  {savedTypeKeys.map((tKey) => {
                    const rtMeta = RESOURCE_TYPES.find((rt) => rt.value === tKey);
                    const shortLabel = rtMeta ? rtMeta.label.split('(')[0].trim() : tKey;
                    return (
                      <button
                        key={tKey}
                        type="button"
                        aria-pressed={activeFilter === tKey}
                        onClick={() => setResourceTypeFilter(tKey)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer font-bangla border ${
                          activeFilter === tKey
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {resCultList.length === 0 ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 text-xs text-emerald-900 font-bangla">
                  {lang === 'bn'
                    ? 'উপরে "নতুন খামার সম্পদ যোগ করুন" ফরম থেকে যেকোনো একটি সম্পদ যোগ করলেই সেই সম্পদ দিয়ে কী কী চাষ করা যাবে তার পরিমাণভিত্তিক পূর্ণাঙ্গ তালিকা এখানে স্বয়ংক্রিয়ভাবে তৈরি হবে:'
                    : 'Save any farm resource above to automatically unlock its quantity-scaled cultivation list below:'}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {RESOURCE_TYPES.map((rt) => {
                    const IconComp = rt.icon;
                    const guide = chartData?.resource_type_guides?.[rt.value];
                    const examples = lang === 'bn'
                      ? (guide?.quick_examples_bn || LOCAL_RESOURCE_PREVIEWS[rt.value]?.bn || [])
                      : (guide?.quick_examples_en || LOCAL_RESOURCE_PREVIEWS[rt.value]?.en || []);
                    return (
                      <div key={rt.value} className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
                        <div className="flex items-center gap-2 font-bold text-xs text-slate-900 font-bangla">
                          <span className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                            <IconComp className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span>{rt.label.split('(')[0].trim()}</span>
                        </div>
                        <ul className="space-y-1 text-[11px] text-slate-600 font-bangla">
                          {examples.map((ex, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                              <span>{ex}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {filteredResList.map((resItem) => {
                  const typeMeta = RESOURCE_TYPES.find((rt) => rt.value === resItem.resource_type) || RESOURCE_TYPES[0];
                  const IconComp = typeMeta.icon;
                  return (
                    <div key={`cult-res-${resItem.resource_id}`} className="rounded-2xl border border-slate-200 overflow-hidden">
                      <div className="bg-emerald-50/70 px-4 py-3 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 font-bangla">
                          <span className="p-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700">
                            <IconComp className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <span className="font-bold text-sm text-slate-900">{resItem.resource_name}</span>
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                            {typeMeta.label.split('(')[0].trim()}
                          </span>
                        </div>
                        <span className="px-3 py-1 rounded-xl bg-white border border-emerald-200 text-xs font-extrabold text-emerald-800 font-bangla">
                          {resItem.quantity} {resItem.unit}
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="bg-slate-100 text-slate-700 font-bangla">
                            <tr>
                              <th scope="col" className="py-2.5 px-4 font-bold whitespace-nowrap">
                                {lang === 'bn' ? 'সম্ভাব্য চাষের নাম' : 'Cultivation / Activity'}
                              </th>
                              <th scope="col" className="py-2.5 px-3 font-bold min-w-[170px]">
                                {lang === 'bn' ? 'উপযোগী ফসল / প্রজাতি' : 'Recommended Crops / Species'}
                              </th>
                              <th scope="col" className="py-2.5 px-3 font-bold whitespace-nowrap">
                                {lang === 'bn' ? 'মৌসুম / মেয়াদ' : 'Season / Duration'}
                              </th>
                              <th scope="col" className="py-2.5 px-3 font-bold min-w-[170px]">
                                {lang === 'bn' ? 'সম্ভাব্য ফলন / লাভ বা সাশ্রয়' : 'Expected Output / Benefit'}
                              </th>
                              <th scope="col" className="py-2.5 px-4 font-bold min-w-[220px]">
                                {lang === 'bn' ? 'ব্যবস্থাপনা ও পরামর্শ' : 'Management & Reference'}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {(resItem.possible_cultivations || []).map((cult) => (
                              <tr key={cult.id} className="hover:bg-slate-50/80 transition-colors align-top font-bangla">
                                <td className="py-3 px-4 font-bold text-slate-900">
                                  {lang === 'bn' ? cult.title_bn : cult.title_en}
                                </td>
                                <td className="py-3 px-3 text-slate-700 font-medium">
                                  {lang === 'bn' ? cult.crops_or_species_bn : cult.crops_or_species_en}
                                </td>
                                <td className="py-3 px-3 text-slate-600">
                                  {lang === 'bn' ? cult.season_or_duration_bn : cult.season_or_duration_en}
                                </td>
                                <td className="py-3 px-3 font-bold text-emerald-700">
                                  {lang === 'bn' ? cult.expected_output_or_benefit_bn : cult.expected_output_or_benefit_en}
                                </td>
                                <td className="py-3 px-4 text-slate-600 space-y-1">
                                  <div>{lang === 'bn' ? cult.management_tip_bn : cult.management_tip_en}</div>
                                  {cult.reference_org && (
                                    <span className="inline-block px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                                      {cult.reference_org}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })()}

      {/* 3. Full Cultivation & Integrated-Farming Chart Based on Saved Requirements */}
      {(() => {
        const summary = chartData?.summary;
        const allCrops = chartData?.cultivable_crops || [];
        const integratedOptions = chartData?.integrated_options || [];

        const filteredCrops = allCrops.filter((crop) => {
          const affOk =
            affordabilityFilter === 'ALL' ||
            crop.affordability_status === 'AFFORDABLE' ||
            crop.affordability_status === 'NEAR_BUDGET';
          const seasonOk =
            seasonFilter === 'ALL' ||
            (crop.seasons || []).includes(seasonFilter) ||
            (crop.seasons || []).includes('সারা বছর');
          return affOk && seasonOk;
        });

        const maxRevenue = filteredCrops.reduce((mx, c) => Math.max(mx, c.est_revenue_avg || 0), 1);
        const riskLabel = RISK_OPTIONS.find((r) => r.value === summary?.risk_preference)?.label || summary?.risk_preference;
        const landSourceLabel = LAND_SOURCE_LABELS[summary?.land_source]?.[lang] || LAND_SOURCE_LABELS.default_1_bigha[lang];

        return (
          <section
            aria-labelledby="resource-chart-heading"
            className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/80 shadow-xs space-y-6"
          >
            {/* Header & Filters */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-xl shrink-0">
                  <BarChart3 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="resource-chart-heading" className="text-lg sm:text-xl font-bold text-slate-900 font-bangla">
                    {lang === 'bn'
                      ? 'বাজেট, লক্ষ্য ও খামার সম্পদ অনুযায়ী চাষযোগ্য ফসলের পূর্ণাঙ্গ চার্ট'
                      : 'Full Cultivation & Resource-Based Farming Chart'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 font-bangla">
                    {lang === 'bn'
                      ? 'আপনার সংরক্ষিত বাজেট, লক্ষ্য, ঝুঁকি ও সম্পদের ভিত্তিতে সম্ভাব্য ফসল, ব্যয় সাশ্রয় এবং সমন্বিত চাষের হিসাব স্বয়ংক্রিয়ভাবে হালনাগাদ হয়।'
                      : 'Automatically updates from your saved budget, farming goal, risk level, and recorded farm resources.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1" role="group" aria-label={lang === 'bn' ? 'বাজেট ফিল্টার' : 'Budget Filter'}>
                  {[
                    { value: 'ALL', bn: 'সব ফসল', en: 'All Crops' },
                    { value: 'AFFORDABLE', bn: 'বাজেটের মধ্যে', en: 'Within Budget' }
                  ].map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      aria-pressed={affordabilityFilter === f.value}
                      onClick={() => setAffordabilityFilter(f.value)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer font-bangla border ${
                        affordabilityFilter === f.value
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {lang === 'bn' ? f.bn : f.en}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1" role="group" aria-label={lang === 'bn' ? 'মৌসুম ফিল্টার' : 'Season Filter'}>
                  {[
                    { value: 'ALL', bn: 'সব মৌসুম', en: 'All Seasons' },
                    { value: 'রবি', bn: 'রবি', en: 'Rabi' },
                    { value: 'খরিপ-১', bn: 'খরিপ-১', en: 'Kharif-1' },
                    { value: 'খরিপ-২', bn: 'খরিপ-২', en: 'Kharif-2' }
                  ].map((sf) => (
                    <button
                      key={sf.value}
                      type="button"
                      aria-pressed={seasonFilter === sf.value}
                      onClick={() => setSeasonFilter(sf.value)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer font-bangla border ${
                        seasonFilter === sf.value
                          ? 'bg-teal-700 text-white border-teal-700'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {lang === 'bn' ? sf.bn : sf.en}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={fetchCultivationChart}
                  disabled={chartLoading}
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                  aria-label={lang === 'bn' ? 'চার্ট রিফ্রেশ করুন' : 'Refresh chart'}
                >
                  <RefreshCw className={`w-4 h-4 ${chartLoading ? 'animate-spin text-emerald-700' : ''}`} />
                </button>
              </div>
            </div>

            {chartLoading && !chartData ? (
              <div className="py-10 text-center text-xs text-slate-500 font-bangla">
                {lang === 'bn' ? 'চাষের চার্ট হিসাব করা হচ্ছে...' : 'Computing cultivation chart...'}
              </div>
            ) : !chartData ? (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600 font-bangla">
                {lang === 'bn'
                  ? 'চার্ট দেখতে অনুগ্রহ করে লগইন করে আপনার বাজেট ও খামার সম্পদ সংরক্ষণ করুন।'
                  : 'Please sign in and save your budget and resources to view the cultivation chart.'}
              </div>
            ) : (
              <>
                {/* Active Requirements Summary Bar */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <div className="text-[11px] font-semibold text-emerald-800 flex items-center gap-1 font-bangla">
                      <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'সংরক্ষিত বাজেট' : 'Saved Budget'}</span>
                    </div>
                    <div className="text-base font-extrabold text-slate-900 mt-1 tabular-nums">
                      {summary.budget > 0 ? formatBDT(summary.budget) : (lang === 'bn' ? 'নির্ধারিত নয়' : 'Not Set')}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 font-bangla">
                      <Target className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'মূল লক্ষ্য' : 'Farming Goal'}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-1 line-clamp-2 font-bangla">
                      {summary.farming_goal}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 font-bangla">
                      <ShieldAlert className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'ঝুঁকির মাত্রা' : 'Risk Level'}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-900 mt-1 font-bangla">{riskLabel}</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 font-bangla">
                      <Layers className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'খামার সম্পদ' : 'Farm Resources'}</span>
                    </div>
                    <div className="text-base font-extrabold text-slate-900 mt-1 font-bangla">
                      {summary.total_resources} {lang === 'bn' ? 'টি' : 'items'}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div className="text-[11px] font-semibold text-slate-600 flex items-center gap-1 font-bangla">
                      <Compass className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'কার্যকর জমি' : 'Effective Land'}</span>
                    </div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1 font-bangla">
                      {summary.effective_land_decimals} {lang === 'bn' ? 'শতক' : 'Dec'}
                    </div>
                    <div className="text-[10px] text-slate-500 font-bangla">{landSourceLabel}</div>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200/80">
                    <div className="text-[11px] font-semibold text-teal-800 flex items-center gap-1 font-bangla">
                      <Recycle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lang === 'bn' ? 'জৈব সার সাশ্রয়' : 'Fertilizer Savings'}</span>
                    </div>
                    <div className="text-base font-extrabold text-teal-900 mt-1 tabular-nums">
                      {formatBDT(summary.nutrient_savings_bdt)}
                    </div>
                  </div>
                </div>

                {filteredCrops.length === 0 ? (
                  <div className="p-6 text-center rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 font-bangla">
                    {lang === 'bn'
                      ? 'নির্বাচিত ফিল্টারে কোনো ফসল পাওয়া যায়নি। "সব ফসল" বা "সব মৌসুম" নির্বাচন করে দেখুন।'
                      : 'No crops matched the selected filters. Try switching to "All Crops" or "All Seasons".'}
                  </div>
                ) : (
                  <>
                    {/* Visual Comparison Bar Chart */}
                    <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900 font-bangla flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                          <span>
                            {lang === 'bn'
                              ? 'উপযোগিতা %, সমন্বিত খরচ বনাম সম্ভাব্য গড় আয় চার্ট'
                              : 'Suitability %, Adjusted Cost vs. Expected Revenue Chart'}
                          </span>
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 font-bangla">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                            {lang === 'bn' ? 'সম্ভাব্য গড় আয় (৳)' : 'Est. Avg Revenue (৳)'}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                            {lang === 'bn' ? 'সমন্বিত খরচ (৳)' : 'Adjusted Cost (৳)'}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-3">
                        {filteredCrops.map((crop) => {
                          const revWidth = Math.max(8, Math.round(((crop.est_revenue_avg || 0) / maxRevenue) * 100));
                          const costWidth = Math.max(6, Math.round(((crop.adjusted_cost || 0) / maxRevenue) * 100));
                          return (
                            <div key={`res-bar-${crop.crop_id}`} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 font-bangla">
                                  <span>{lang === 'bn' ? `${crop.name_bn} (${crop.name})` : `${crop.name} (${crop.name_bn})`}</span>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                      crop.suitability_tier === 'HIGH'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : crop.suitability_tier === 'MEDIUM'
                                        ? 'bg-teal-100 text-teal-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {crop.suitability_score}% {lang === 'bn' ? 'উপযোগী' : 'Match'}
                                  </span>
                                  <span
                                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                                      crop.affordability_status === 'AFFORDABLE'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : crop.affordability_status === 'NEAR_BUDGET'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                    }`}
                                  >
                                    {crop.affordability_status === 'AFFORDABLE'
                                      ? (lang === 'bn' ? 'বাজেটের মধ্যে' : 'Affordable')
                                      : crop.affordability_status === 'NEAR_BUDGET'
                                      ? (lang === 'bn' ? 'বাজেটের কাছাকাছি' : 'Near Budget')
                                      : (lang === 'bn' ? 'বাজেটের বাইরে' : 'Over Budget')}
                                  </span>
                                </div>
                                <div className="text-[11px] font-bold text-emerald-700 tabular-nums font-bangla">
                                  {lang === 'bn' ? 'নিট লাভ:' : 'Net Profit:'} {formatBDT(crop.est_profit_avg)} ({crop.roi_pct}% ROI)
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center gap-2">
                                  <span className="w-16 text-[10px] font-semibold text-slate-500 font-bangla shrink-0">
                                    {lang === 'bn' ? 'সম্ভাব্য আয়' : 'Revenue'}
                                  </span>
                                  <div className="flex-1 bg-slate-100 rounded-full h-3 overflow-hidden">
                                    <div
                                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-600 rounded-full transition-all duration-300"
                                      style={{ width: `${revWidth}%` }}
                                    />
                                  </div>
                                  <span className="w-20 text-right text-[11px] font-bold text-slate-800 tabular-nums">
                                    {formatBDT(crop.est_revenue_avg)}
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className="w-16 text-[10px] font-semibold text-slate-500 font-bangla shrink-0">
                                    {lang === 'bn' ? 'খরচ' : 'Cost'}
                                  </span>
                                  <div className="flex-1 bg-slate-100 rounded-full h-2.5 overflow-hidden">
                                    <div
                                      className="h-full bg-amber-500 rounded-full transition-all duration-300"
                                      style={{ width: `${costWidth}%` }}
                                    />
                                  </div>
                                  <span className="w-20 text-right text-[11px] font-semibold text-slate-600 tabular-nums">
                                    {formatBDT(crop.adjusted_cost)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Full Responsive Cultivation Chart Table */}
                    <div className="overflow-x-auto rounded-2xl border border-slate-200">
                      <table className="w-full text-left border-collapse text-xs">
                        <caption className="sr-only">
                          {lang === 'bn'
                            ? 'বাজেট, লক্ষ্য ও খামার সম্পদ অনুযায়ী চাষযোগ্য ফসলের পূর্ণাঙ্গ চার্ট'
                            : 'Full cultivation table based on saved budget, goal, and resources'}
                        </caption>
                        <thead className="bg-emerald-900 text-white font-bangla">
                          <tr>
                            <th scope="col" className="py-3 px-4 font-bold whitespace-nowrap">
                              {lang === 'bn' ? 'ফসল ও শ্রেণি' : 'Crop & Category'}
                            </th>
                            <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                              {lang === 'bn' ? 'মৌসুম ও সেচ' : 'Season & Water'}
                            </th>
                            <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                              {lang === 'bn' ? 'উপযোগিতা ও বাজেট' : 'Suitability & Budget'}
                            </th>
                            <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                              {lang === 'bn' ? 'উপযোগী জাত ও মেয়াদ' : 'Certified Varieties'}
                            </th>
                            <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap text-right">
                              {lang === 'bn' ? 'আনুমানিক ও সমন্বিত খরচ' : 'Est. & Adjusted Cost'}
                            </th>
                            <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap text-right">
                              {lang === 'bn' ? 'আয়, নিট লাভ ও ROI' : 'Revenue, Profit & ROI'}
                            </th>
                            <th scope="col" className="py-3 px-4 font-bold min-w-[210px]">
                              {lang === 'bn' ? 'মিলের কারণ (বাজেট ও সম্পদ)' : 'Match Reasons'}
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {filteredCrops.map((crop) => (
                            <tr key={`row-${crop.crop_id}`} className="hover:bg-slate-50/80 transition-colors align-top">
                              <td className="py-3 px-4 font-bangla">
                                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <Sprout className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                  <span>{crop.name_bn}</span>
                                </div>
                                <div className="text-[11px] text-slate-500">{crop.name} • {crop.category}</div>
                              </td>
                              <td className="py-3 px-3 font-bangla">
                                <div className="font-semibold text-slate-800">{(crop.seasons || []).join(', ')}</div>
                                <div className="text-[11px] text-slate-500">সেচ: {crop.water_need}</div>
                              </td>
                              <td className="py-3 px-3 font-bangla space-y-1">
                                <div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                      crop.suitability_tier === 'HIGH'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : crop.suitability_tier === 'MEDIUM'
                                        ? 'bg-teal-100 text-teal-800'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {crop.suitability_score}%
                                  </span>
                                </div>
                                <div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      crop.affordability_status === 'AFFORDABLE'
                                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                        : crop.affordability_status === 'NEAR_BUDGET'
                                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                        : 'bg-rose-50 text-rose-700 border border-rose-200'
                                    }`}
                                  >
                                    {crop.affordability_status === 'AFFORDABLE'
                                      ? (lang === 'bn' ? 'বাজেটের মধ্যে' : 'Affordable')
                                      : crop.affordability_status === 'NEAR_BUDGET'
                                      ? (lang === 'bn' ? 'বাজেটের কাছাকাছি' : 'Near Budget')
                                      : (lang === 'bn' ? 'বাজেটের বাইরে' : 'Over Budget')}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-3 font-bangla">
                                {(crop.varieties || []).slice(0, 2).map((v, i) => (
                                  <div key={i} className="text-[11px] text-slate-700">
                                    <span className="font-semibold">{v.name_bn || v.name}</span>{' '}
                                    <span className="text-slate-400">({v.duration})</span>
                                  </div>
                                ))}
                              </td>
                              <td className="py-3 px-3 text-right tabular-nums font-bangla">
                                <div className="font-bold text-slate-900">{formatBDT(crop.adjusted_cost)}</div>
                                {crop.fertilizer_savings > 0 && (
                                  <div className="text-[10px] text-emerald-700">
                                    মূল {formatBDT(crop.est_cost)} (সাশ্রয় -{formatBDT(crop.fertilizer_savings)})
                                  </div>
                                )}
                              </td>
                              <td className="py-3 px-3 text-right tabular-nums font-bangla">
                                <div className="font-bold text-emerald-700">{formatBDT(crop.est_revenue_avg)}</div>
                                <div className="text-[11px] font-semibold text-teal-700">
                                  লাভ {formatBDT(crop.est_profit_avg)} • {crop.roi_pct}%
                                </div>
                              </td>
                              <td className="py-3 px-4 font-bangla">
                                <ul className="space-y-1 text-[11px] text-slate-600">
                                  {(crop.match_reasons || []).slice(0, 3).map((mr, i) => (
                                    <li key={i} className="flex items-start gap-1">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                                      <span>{lang === 'bn' ? mr.bn : mr.en}</span>
                                    </li>
                                  ))}
                                </ul>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                {/* Resource-Based Integrated & Waste-to-Value Chart/Cards */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm sm:text-base font-bold text-slate-900 font-bangla flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                      <span>
                        {lang === 'bn'
                          ? 'সংরক্ষিত খামার সম্পদ দিয়ে সমন্বিত চাষ ও বর্জ্য-থেকে-সম্পদ পরিকল্পনা'
                          : 'Resource-Unlocked Integrated & Waste-to-Value Opportunities'}
                      </span>
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {integratedOptions.map((opt) => (
                      <div
                        key={opt.id}
                        className={`p-4 rounded-2xl border space-y-2 ${
                          opt.unlocked
                            ? 'bg-emerald-50/40 border-emerald-200/80'
                            : 'bg-slate-50 border-slate-200/80'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 font-bangla">
                            {lang === 'bn' ? opt.resource_used_bn : opt.resource_used_en}
                          </span>
                          <span className="text-[11px] font-bold text-teal-800 font-bangla">
                            {lang === 'bn' ? opt.estimated_benefit_bn : opt.estimated_benefit_en}
                          </span>
                        </div>
                        <h4 className="text-sm font-bold text-slate-900 font-bangla">
                          {lang === 'bn' ? opt.title_bn : opt.title_en}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed font-bangla">
                          {lang === 'bn' ? opt.description_bn : opt.description_en}
                        </p>
                        <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/70 text-[11px] text-amber-900 flex items-start gap-1.5 font-bangla">
                          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{lang === 'bn' ? opt.safety_note_bn : opt.safety_note_en}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </section>
        );
      })()}
    </div>
  );
}
