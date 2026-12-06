import React, { useState, useEffect } from 'react';
import { Compass, Plus, Trash2, CheckCircle2, AlertCircle, Lock, Sparkles, ArrowRight } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const SOIL_OPTIONS = [
  { value: 'LOAMY', bn: 'দোআঁশ (Loamy)', en: 'Loamy' },
  { value: 'CLAY_LOAM', bn: 'এঁটেল দোআঁশ (Clay Loam)', en: 'Clay Loam' },
  { value: 'SANDY_LOAM', bn: 'বেলে দোআঁশ (Sandy Loam)', en: 'Sandy Loam' },
  { value: 'CLAY', bn: 'এঁটেল (Clay)', en: 'Clay' },
  { value: 'SILTY', bn: 'পলি (Silty)', en: 'Silty' }
];

const ELEVATION_OPTIONS = [
  { value: 'HIGH_LAND', bn: 'উঁচু জমি', en: 'High Land' },
  { value: 'MEDIUM_HIGH', bn: 'মাঝারি উঁচু', en: 'Medium High' },
  { value: 'MEDIUM_LOW', bn: 'মাঝারি নিচু', en: 'Medium Low' },
  { value: 'LOW_LAND', bn: 'নিচু জমি', en: 'Low Land' }
];

const OWNERSHIP_OPTIONS = [
  { value: 'OWNED', bn: 'নিজস্ব মালিকানা', en: 'Owned' },
  { value: 'LEASED', bn: 'লিজ / ইজারা', en: 'Leased' },
  { value: 'SHARED', bn: 'বর্গা চাষ', en: 'Sharecrop' }
];

/**
 * Multi-plot land manager supporting Bangladeshi measurement units.
 */
export default function LandManager({ onRecommendForPlot }) {
  const { lang } = useLanguage();
  const token = localStorage.getItem('agrowish_token');

  const [lands, setLands] = useState([]);
  const [conversions, setConversions] = useState({ decimal: 0, katha: 0, bigha: 0, acre: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const [form, setForm] = useState({
    plot_name: '',
    area: '',
    unit: 'decimal',
    soil_type: 'LOAMY',
    elevation_level: 'MEDIUM_HIGH',
    irrigation_facility: true,
    ownership_status: 'OWNED'
  });

  const loadLands = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/lands', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'জমির তথ্য লোড করা যায়নি।');
      }
      setLands(data.lands || []);
      setConversions(data.conversions || { decimal: data.total_decimals || 0, katha: 0, bigha: 0, acre: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLands();
  }, [token]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    try {
      const res = await fetch('/api/lands', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'জমি যুক্ত করা যায়নি।');
      }
      setStatus(data.message || (lang === 'bn' ? 'জমি সফলভাবে যুক্ত হয়েছে।' : 'Plot added successfully.'));
      setForm((prev) => ({ ...prev, plot_name: '', area: '' }));
      await loadLands();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSyncTotalToProfile = async () => {
    setError('');
    setStatus('');
    try {
      const res = await fetch('/api/lands/sync-profile', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'প্রোফাইলে সংযুক্ত করা যায়নি।');
      setStatus(data.message);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleApplyPlotToProfile = async (landId) => {
    setError('');
    setStatus('');
    try {
      const res = await fetch(`/api/lands/${landId}/apply-to-profile`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'প্লট প্রয়োগ করা যায়নি।');
      setStatus(data.message);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (landId) => {
    setError('');
    setStatus('');
    try {
      const res = await fetch(`/api/lands/${landId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'জমি মুছতে সমস্যা হয়েছে।');
      }
      setStatus(data.message || (lang === 'bn' ? 'জমি মুছে ফেলা হয়েছে।' : 'Plot removed.'));
      await loadLands();
    } catch (err) {
      setError(err.message);
    }
  };

  if (!token) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-slate-200 text-center space-y-3">
        <Lock className="w-10 h-10 text-emerald-700 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900 font-bangla">
          {lang === 'bn' ? 'জমি ব্যবস্থাপনার জন্য লগইন প্রয়োজন' : 'Login Required for Land Management'}
        </h3>
        <p className="text-xs text-slate-600 font-bangla">
          {lang === 'bn'
            ? 'আপনার খামারের একাধিক প্লট, শতক/কাঠা/বিঘা হিসাব সংরক্ষণ করতে অনুগ্রহ করে লগইন করুন।'
            : 'Please sign in to manage multiple farm plots and unit conversions.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Unit Summary Cards */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass className="w-5 h-5 text-emerald-700" />
            <h2 className="text-xl font-bold text-slate-900 font-bangla">
              {lang === 'bn' ? 'খামারের জমি ও একক রূপান্তর' : 'Farm Plots & Land Unit Conversions'}
            </h2>
          </div>
          {lands.length > 0 && (
            <button
              type="button"
              onClick={handleSyncTotalToProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow-xs transition cursor-pointer font-bangla self-start sm:self-auto"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'মোট জমি প্রোফাইলে প্রয়োগ করুন' : 'Sync Total to Farm Profile'}</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { labelBn: 'শতক (Decimal)', labelEn: 'Decimals', value: conversions.decimal },
            { labelBn: 'কাঠা (Katha)', labelEn: 'Katha', value: conversions.katha },
            { labelBn: 'বিঘা (Bigha)', labelEn: 'Bigha', value: conversions.bigha },
            { labelBn: 'একর (Acre)', labelEn: 'Acre', value: conversions.acre }
          ].map((u) => (
            <div key={u.labelEn} className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-4 text-center">
              <div className="text-[11px] font-semibold text-emerald-800 font-bangla">
                {lang === 'bn' ? u.labelBn : u.labelEn}
              </div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{u.value ?? 0}</div>
            </div>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {status && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}

      {/* Add Plot Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4"
      >
        <h3 className="text-base font-bold text-slate-900 font-bangla flex items-center gap-2">
          <Plus className="w-4 h-4 text-emerald-700" />
          <span>{lang === 'bn' ? 'নতুন জমির প্লট যোগ করুন' : 'Add New Land Plot'}</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1 font-bangla">
              {lang === 'bn' ? 'প্লটের নাম' : 'Plot Name'} *
            </label>
            <input
              type="text"
              required
              placeholder={lang === 'bn' ? 'যেমন: উত্তর মাঠের জমি' : 'e.g. North Field Plot'}
              value={form.plot_name}
              onChange={(e) => setForm({ ...form, plot_name: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bangla"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-semibold text-slate-700 mb-1 font-bangla">
                {lang === 'bn' ? 'পরিমাণ' : 'Area'} *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                required
                placeholder="35"
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1 font-bangla">
                {lang === 'bn' ? 'একক' : 'Unit'}
              </label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bangla"
              >
                <option value="decimal">{lang === 'bn' ? 'শতক' : 'Decimal'}</option>
                <option value="katha">{lang === 'bn' ? 'কাঠা' : 'Katha'}</option>
                <option value="bigha">{lang === 'bn' ? 'বিঘা' : 'Bigha'}</option>
                <option value="acre">{lang === 'bn' ? 'একর' : 'Acre'}</option>
                <option value="hectare">{lang === 'bn' ? 'হেক্টর' : 'Hectare'}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1 font-bangla">
              {lang === 'bn' ? 'মাটির ধরন' : 'Soil Type'}
            </label>
            <select
              value={form.soil_type}
              onChange={(e) => setForm({ ...form, soil_type: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bangla"
            >
              {SOIL_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {lang === 'bn' ? o.bn : o.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1 font-bangla">
              {lang === 'bn' ? 'জমির উচ্চতা' : 'Elevation'}
            </label>
            <select
              value={form.elevation_level}
              onChange={(e) => setForm({ ...form, elevation_level: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bangla"
            >
              {ELEVATION_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {lang === 'bn' ? o.bn : o.en}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1 font-bangla">
              {lang === 'bn' ? 'মালিকানার ধরন' : 'Ownership'}
            </label>
            <select
              value={form.ownership_status}
              onChange={(e) => setForm({ ...form, ownership_status: e.target.value })}
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl font-bangla"
            >
              {OWNERSHIP_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {lang === 'bn' ? o.bn : o.en}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700 font-bangla">
              <input
                type="checkbox"
                checked={form.irrigation_facility}
                onChange={(e) => setForm({ ...form, irrigation_facility: e.target.checked })}
                className="w-4 h-4 accent-emerald-700"
              />
              <span>{lang === 'bn' ? 'সেচ সুবিধা রয়েছে' : 'Irrigation Available'}</span>
            </label>
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl shadow transition cursor-pointer font-bangla"
        >
          {lang === 'bn' ? 'জমি সংরক্ষণ করুন' : 'Save Plot'}
        </button>
      </form>

      {/* Plot List */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-3">
        <h3 className="text-base font-bold text-slate-900 font-bangla">
          {lang === 'bn' ? `সংরক্ষিত জমিসমূহ (${lands.length})` : `Saved Plots (${lands.length})`}
        </h3>

        {loading ? (
          <div className="text-xs text-slate-500">{lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...'}</div>
        ) : lands.length === 0 ? (
          <div className="text-xs text-slate-500 font-bangla">
            {lang === 'bn' ? 'এখনও কোনো জমির প্লট যোগ করা হয়নি।' : 'No land plots recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {lands.map((land) => (
              <div key={land.land_id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-slate-900 font-bangla">{land.plot_name}</div>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                    <span className="font-semibold text-emerald-700">{land.area_decimals} শতক</span>
                    <span>•</span>
                    <span>{land.soil_type}</span>
                    <span>•</span>
                    <span>{land.elevation_level}</span>
                    <span>•</span>
                    <span>{land.irrigation_facility ? 'সেচযুক্ত' : 'বৃষ্টি-নির্ভর'}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleApplyPlotToProfile(land.land_id)}
                    className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-[11px] font-bold transition cursor-pointer font-bangla"
                  >
                    {lang === 'bn' ? 'প্রোফাইলে সেট করুন' : 'Use in Profile'}
                  </button>
                  {onRecommendForPlot && (
                    <button
                      type="button"
                      onClick={() => onRecommendForPlot(land.land_id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-bold transition cursor-pointer font-bangla"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{lang === 'bn' ? 'সুপারিশ পান' : 'Get Advice'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(land.land_id)}
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition cursor-pointer"
                    aria-label="Delete plot"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
