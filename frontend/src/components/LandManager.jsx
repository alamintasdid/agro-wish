import React, { useState, useEffect, useMemo } from 'react';
import {
  Compass,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Lock,
  Sparkles,
  ArrowRight,
  Layers,
  TrendingUp,
  Droplet,
  Calendar,
  Info,
  BarChart3
} from 'lucide-react';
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

const SEASON_FILTERS = [
  { value: 'ALL', bn: 'সব মৌসুম', en: 'All Seasons' },
  { value: 'রবি', bn: 'রবি (শীতকালীন)', en: 'Rabi (Winter)' },
  { value: 'খরিপ-১', bn: 'খরিপ-১ (গ্রীষ্ম)', en: 'Kharif-1 (Summer)' },
  { value: 'খরিপ-২', bn: 'খরিপ-২ (বর্ষা)', en: 'Kharif-2 (Monsoon)' }
];

function getOptionLabel(options, value, lang) {
  const found = options.find((o) => o.value === value);
  if (!found) return value || '';
  return lang === 'bn' ? found.bn : found.en;
}

function formatBDT(amount) {
  const num = Number(amount) || 0;
  return `৳${num.toLocaleString('en-US')}`;
}

/**
 * Multi-plot land manager supporting Bangladeshi measurement units
 * and an automatic full crop cultivation suitability chart for saved plots.
 */
export default function LandManager({ onRecommendForPlot }) {
  const { lang } = useLanguage();
  const token = localStorage.getItem('agrowish_token');

  const [lands, setLands] = useState([]);
  const [conversions, setConversions] = useState({ decimal: 0, katha: 0, bigha: 0, acre: 0 });
  const [cropChartData, setCropChartData] = useState({
    total_plots: 0,
    total_decimals: 0,
    combined_crops: [],
    plot_charts: []
  });
  const [selectedPlotId, setSelectedPlotId] = useState('ALL');
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [loading, setLoading] = useState(false);
  const [chartLoading, setChartLoading] = useState(false);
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
    setChartLoading(true);
    setError('');
    try {
      const [landsRes, chartRes] = await Promise.all([
        fetch('/api/lands', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/lands/crop-chart', { headers: { Authorization: `Bearer ${token}` } })
      ]);

      const data = await landsRes.json();
      if (!landsRes.ok || !data.success) {
        throw new Error(data.message || 'জমির তথ্য লোড করা যায়নি।');
      }
      const nextLands = data.lands || [];
      setLands(nextLands);
      setConversions(data.conversions || { decimal: data.total_decimals || 0, katha: 0, bigha: 0, acre: 0 });

      if (chartRes.ok) {
        const chartJson = await chartRes.json();
        if (chartJson.success) {
          setCropChartData({
            total_plots: chartJson.total_plots || 0,
            total_decimals: chartJson.total_decimals || 0,
            combined_crops: chartJson.combined_crops || [],
            plot_charts: chartJson.plot_charts || []
          });
          setSelectedPlotId((prev) => {
            if (prev === 'ALL') return 'ALL';
            const stillExists = (chartJson.plot_charts || []).some((p) => String(p.land_id) === String(prev));
            return stillExists ? prev : 'ALL';
          });
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setChartLoading(false);
    }
  };

  useEffect(() => {
    loadLands();
  }, [token]);

  const activePlotChart = useMemo(() => {
    if (selectedPlotId === 'ALL') return null;
    return (cropChartData.plot_charts || []).find((p) => String(p.land_id) === String(selectedPlotId)) || null;
  }, [cropChartData.plot_charts, selectedPlotId]);

  const displayedCrops = useMemo(() => {
    const baseList = activePlotChart
      ? activePlotChart.suitable_crops || []
      : cropChartData.combined_crops || [];

    if (seasonFilter === 'ALL') return baseList;
    return baseList.filter(
      (c) => Array.isArray(c.seasons) && (c.seasons.includes(seasonFilter) || c.seasons.includes('সারা বছর'))
    );
  }, [activePlotChart, cropChartData.combined_crops, seasonFilter]);

  const maxChartRevenue = useMemo(() => {
    if (displayedCrops.length === 0) return 1;
    return Math.max(1, ...displayedCrops.map((c) => Math.max(c.est_revenue_avg || 0, c.est_cost || 0)));
  }, [displayedCrops]);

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
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2 mt-0.5 font-bangla">
                    <span className="font-semibold text-emerald-700">
                      {land.area_decimals} {lang === 'bn' ? 'শতক' : 'Decimals'}
                    </span>
                    <span>•</span>
                    <span>{getOptionLabel(SOIL_OPTIONS, land.soil_type, lang)}</span>
                    <span>•</span>
                    <span>{getOptionLabel(ELEVATION_OPTIONS, land.elevation_level, lang)}</span>
                    <span>•</span>
                    <span>{getOptionLabel(OWNERSHIP_OPTIONS, land.ownership_status, lang)}</span>
                    <span>•</span>
                    <span>
                      {land.irrigation_facility
                        ? (lang === 'bn' ? 'সেচযুক্ত' : 'Irrigated')
                        : (lang === 'bn' ? 'বৃষ্টি-নির্ভর' : 'Rainfed')}
                    </span>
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

      {/* Automatic Full Crop Suitability Chart for Saved Plots */}
      <section className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
              <BarChart3 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 font-bangla">
                {lang === 'bn' ? 'সংরক্ষিত জমির উপযোগী ফসল চাষের পূর্ণাঙ্গ চার্ট' : 'Full Crop Cultivation Chart for Saved Plots'}
              </h3>
              <p className="text-xs text-slate-500 font-bangla">
                {lang === 'bn'
                  ? 'আপনার জমির মাটি, উচ্চতা ও সেচ সুবিধা অনুযায়ী উপযোগিতা, খরচ ও সম্ভাব্য লাভের তুলনামূলক হিসাব।'
                  : 'Suitability score, itemized cost, and revenue comparison based on your saved plot conditions.'}
              </p>
            </div>
          </div>
        </div>

        {chartLoading ? (
          <div className="py-8 text-center text-xs text-slate-500 font-bangla">
            {lang === 'bn' ? 'জমির ফসল চার্ট তৈরি হচ্ছে...' : 'Generating crop suitability chart...'}
          </div>
        ) : lands.length === 0 ? (
          <div className="p-6 text-center rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-bangla">
            {lang === 'bn'
              ? 'ফসলের উপযোগিতা চার্ট দেখতে উপরে অন্তত একটি জমির প্লট যোগ করুন।'
              : 'Add at least one land plot above to view the crop suitability chart.'}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Plot Selector & Season Filter Bar */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedPlotId('ALL')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer font-bangla border ${
                    selectedPlotId === 'ALL'
                      ? 'bg-emerald-700 text-white border-emerald-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {lang === 'bn' ? `সকল জমি (${cropChartData.total_decimals} শতক)` : `All Plots (${cropChartData.total_decimals} dec)`}
                </button>
                {(cropChartData.plot_charts || []).map((pc) => (
                  <button
                    key={pc.land_id}
                    type="button"
                    onClick={() => setSelectedPlotId(String(pc.land_id))}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer font-bangla border ${
                      String(selectedPlotId) === String(pc.land_id)
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {pc.plot_name} ({pc.area_decimals} {lang === 'bn' ? 'শতক' : 'dec'})
                  </button>
                ))}
              </div>

              {/* Season Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={lang === 'bn' ? 'মৌসুম ফিল্টার' : 'Filter by Season'}>
                {SEASON_FILTERS.map((sf) => (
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
            </div>

            {/* Active Plot Saved Requirements Bar */}
            {activePlotChart && (
              <div className="flex flex-wrap items-center gap-2 p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-100 text-xs font-bangla">
                <span className="font-bold text-emerald-900">
                  {lang === 'bn' ? 'নির্বাচিত প্লটের শর্তাবলি:' : 'Active Plot Requirements:'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-semibold">
                  <Compass className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  {activePlotChart.area_decimals} {lang === 'bn' ? 'শতক' : 'Decimals'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-semibold">
                  <Layers className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  {getOptionLabel(SOIL_OPTIONS, activePlotChart.soil_type, lang)}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  {getOptionLabel(ELEVATION_OPTIONS, activePlotChart.elevation_level, lang)}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-semibold">
                  <Droplet className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  {activePlotChart.irrigation_facility
                    ? (lang === 'bn' ? 'সেচ সুবিধা রয়েছে' : 'Irrigation Available')
                    : (lang === 'bn' ? 'বৃষ্টি-নির্ভর (সেচ নেই)' : 'Rainfed (No Irrigation)')}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-slate-700 font-semibold">
                  {getOptionLabel(OWNERSHIP_OPTIONS, activePlotChart.ownership_status, lang)}
                </span>
              </div>
            )}

            {displayedCrops.length === 0 ? (
              <div className="p-6 text-center rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900 font-bangla">
                {lang === 'bn'
                  ? 'নির্বাচিত মৌসুমে এই জমির শর্ত অনুযায়ী কোনো ফসল মেলেনি। অন্য মৌসুম বা "সব মৌসুম" নির্বাচন করে দেখুন।'
                  : 'No matching crops for the selected season filter. Try selecting "All Seasons".'}
              </div>
            ) : (
              <>
                {/* Visual Comparison Bar Chart (Suitability % & Cost vs Expected Revenue) */}
                <div className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-slate-900 font-bangla">
                      {lang === 'bn'
                        ? 'ফসলভিত্তিক উপযোগিতা ও আনুমানিক খরচ বনাম সম্ভাব্য আয় চার্ট'
                        : 'Crop Suitability & Estimated Cost vs. Expected Revenue Chart'}
                    </h4>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600 font-bangla">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                        {lang === 'bn' ? 'সম্ভাব্য গড় আয় (৳)' : 'Est. Avg Revenue (৳)'}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-amber-500 inline-block" />
                        {lang === 'bn' ? 'আনুমানিক খরচ (৳)' : 'Est. Cost (৳)'}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {displayedCrops.map((crop) => {
                      const revWidth = Math.max(8, Math.round(((crop.est_revenue_avg || 0) / maxChartRevenue) * 100));
                      const costWidth = Math.max(6, Math.round(((crop.est_cost || 0) / maxChartRevenue) * 100));
                      return (
                        <div key={`bar-${crop.crop_id}`} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 font-bold text-slate-900 font-bangla">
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
                                {crop.suitability_score}% • {lang === 'bn' ? crop.suitability_grade_bn : crop.suitability_grade_en}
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
                                {formatBDT(crop.est_cost)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Full Detailed Cultivation Chart Table */}
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-left border-collapse text-xs">
                    <caption className="sr-only">
                      {lang === 'bn'
                        ? 'সংরক্ষিত জমির জন্য চাষযোগ্য ফসলের পূর্ণাঙ্গ চার্ট'
                        : 'Full cultivable crop suitability table for saved land plots'}
                    </caption>
                    <thead className="bg-emerald-900 text-white font-bangla">
                      <tr>
                        <th scope="col" className="py-3 px-4 font-bold whitespace-nowrap">
                          {lang === 'bn' ? 'ফসল ও শ্রেণি' : 'Crop & Category'}
                        </th>
                        <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                          {lang === 'bn' ? 'মৌসুম' : 'Season'}
                        </th>
                        <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                          {lang === 'bn' ? 'উপযোগিতা' : 'Suitability'}
                        </th>
                        <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap">
                          {lang === 'bn' ? 'উপযোগী জাত ও মেয়াদ' : 'Certified Varieties'}
                        </th>
                        <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap text-right">
                          {lang === 'bn' ? 'আনুমানিক খরচ' : 'Est. Cost'}
                        </th>
                        <th scope="col" className="py-3 px-3 font-bold whitespace-nowrap text-right">
                          {lang === 'bn' ? 'সম্ভাব্য আয় ও নিট লাভ' : 'Est. Revenue & Profit'}
                        </th>
                        <th scope="col" className="py-3 px-4 font-bold min-w-[200px]">
                          {lang === 'bn' ? 'জমির শর্তের সাথে সামঞ্জস্য' : 'Suitability Notes'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {displayedCrops.map((crop) => (
                        <tr key={`row-${crop.crop_id}`} className="hover:bg-emerald-50/40 transition-colors align-top">
                          <td className="py-3.5 px-4 font-bangla">
                            <div className="font-bold text-slate-900 text-sm">
                              {lang === 'bn' ? crop.name_bn : crop.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {lang === 'bn' ? crop.name : crop.name_bn}
                            </div>
                            <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                              {crop.category}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 font-bangla">
                            <div className="flex flex-wrap gap-1">
                              {(crop.seasons || []).map((s) => (
                                <span
                                  key={s}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold text-[11px] whitespace-nowrap"
                                >
                                  <Calendar className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                                  {s}
                                </span>
                              ))}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-1">
                              {lang === 'bn' ? `সেচ চাহিদা: ${crop.water_need}` : `Water: ${crop.water_need}`}
                            </div>
                          </td>

                          <td className="py-3.5 px-3 font-bangla whitespace-nowrap">
                            <div className="font-extrabold text-slate-900 tabular-nums">{crop.suitability_score}%</div>
                            <div className="w-20 bg-slate-100 rounded-full h-1.5 mt-1 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  crop.suitability_tier === 'HIGH'
                                    ? 'bg-emerald-600'
                                    : crop.suitability_tier === 'MEDIUM'
                                    ? 'bg-teal-500'
                                    : 'bg-amber-500'
                                }`}
                                style={{ width: `${crop.suitability_score}%` }}
                              />
                            </div>
                            <span
                              className={`inline-block mt-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                crop.suitability_tier === 'HIGH'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : crop.suitability_tier === 'MEDIUM'
                                  ? 'bg-teal-100 text-teal-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {lang === 'bn' ? crop.suitability_grade_bn : crop.suitability_grade_en}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 font-bangla">
                            <ul className="space-y-1">
                              {(crop.varieties || []).slice(0, 2).map((v) => (
                                <li key={v.name} className="text-[11px] text-slate-700 leading-snug">
                                  <span className="font-bold text-slate-900">
                                    {lang === 'bn' ? v.name_bn : v.name}
                                  </span>
                                  <span className="text-slate-500"> ({v.duration})</span>
                                </li>
                              ))}
                            </ul>
                          </td>

                          <td className="py-3.5 px-3 text-right font-bold text-slate-800 tabular-nums whitespace-nowrap">
                            {formatBDT(crop.est_cost)}
                          </td>

                          <td className="py-3.5 px-3 text-right tabular-nums whitespace-nowrap font-bangla">
                            <div className="font-bold text-slate-800">
                              {formatBDT(crop.est_revenue_min)} – {formatBDT(crop.est_revenue_max)}
                            </div>
                            <div className="text-[11px] font-extrabold text-emerald-700 mt-0.5">
                              {lang === 'bn' ? 'লাভ:' : 'Profit:'} {formatBDT(crop.est_profit_avg)}
                            </div>
                            <div className="text-[10px] font-semibold text-teal-700">
                              ROI: {crop.roi_pct}%
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-bangla">
                            <ul className="space-y-1 text-[11px] text-slate-600 leading-snug">
                              {(lang === 'bn' ? crop.match_reasons_bn : crop.match_reasons_en || [])
                                .slice(0, 3)
                                .map((reason, idx) => (
                                  <li key={idx} className="flex items-start gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                                    <span>{reason}</span>
                                  </li>
                                ))}
                            </ul>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Advisory Footer Note */}
                <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 font-bangla">
                  <Info className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    {lang === 'bn'
                      ? 'এই চার্টের খরচ, ফলন ও সম্ভাব্য লাভ BRRI, BARI, BJRI ও DAE-এর আদর্শ মানদণ্ড অনুযায়ী আপনার সংরক্ষিত জমির আয়তন ও শর্তের ভিত্তিতে আনুমানিক হিসাব।'
                      : 'Estimated cost, varieties, and expected profit are calculated from BRRI, BARI, BJRI, and DAE reference benchmarks scaled to your saved plot area and conditions.'}
                  </span>
                </div>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
