import React, { useState, useEffect } from 'react';
import { PieChart, TrendingUp, Calculator, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

function computeLocalProfitAnalysis({
  landSize,
  costPerDecimal,
  expectedRevenuePerDecimal,
  baselineCostPerDecimal,
  baselineRevenuePerDecimal
}) {
  const land = Math.max(0.5, parseFloat(landSize) || 1);
  const mixedCost = Math.round(costPerDecimal * land);
  const mixedRev = Math.round(expectedRevenuePerDecimal * land);
  const mixedProfit = mixedRev - mixedCost;
  const mixedRoi = mixedCost > 0 ? parseFloat(((mixedProfit / mixedCost) * 100).toFixed(1)) : 0;

  const baseCost = Math.round(baselineCostPerDecimal * land);
  const baseRev = Math.round(baselineRevenuePerDecimal * land);
  const baseProfit = baseRev - baseCost;
  const baseRoi = baseCost > 0 ? parseFloat(((baseProfit / baseCost) * 100).toFixed(1)) : 0;

  const profitDiff = mixedProfit - baseProfit;
  const improvementPct = baseProfit > 0 ? parseFloat(((profitDiff / baseProfit) * 100).toFixed(1)) : 0;

  const breakdown = [
    { category: 'বীজ ও চারা (Seeds)', percentage: 18, amount: Math.round(mixedCost * 0.18) },
    { category: 'সার ও পুষ্টি (Fertilizer)', percentage: 26, amount: Math.round(mixedCost * 0.26) },
    { category: 'জমি তৈরি (Land Prep)', percentage: 12, amount: Math.round(mixedCost * 0.12) },
    { category: 'সেচ ব্যবস্থা (Irrigation)', percentage: 16, amount: Math.round(mixedCost * 0.16) },
    { category: 'বালাই দমন (Pest Care)', percentage: 10, amount: Math.round(mixedCost * 0.10) },
    { category: 'শ্রমিক ও সংগ্রহ (Labor)', percentage: 18, amount: mixedCost - Math.round(mixedCost * 0.82) }
  ];

  return {
    land_decimals: land,
    mixed_cropping: {
      total_investment: mixedCost,
      expected_revenue: mixedRev,
      net_profit: mixedProfit,
      roi_percentage: mixedRoi,
      itemized_budget: breakdown
    },
    baseline_monoculture: {
      total_investment: baseCost,
      expected_revenue: baseRev,
      net_profit: baseProfit,
      roi_percentage: baseRoi
    },
    comparison: {
      profit_difference: profitDiff,
      improvement_percentage: improvementPct
    },
    sensitivity_scenarios: [
      { label_bn: 'আদর্শ বাজারদর (Baseline)', net_profit: mixedProfit },
      { label_bn: 'উচ্চ চাহিদা (+১৫% দর)', net_profit: Math.round(mixedRev * 1.15 - mixedCost) },
      { label_bn: 'মন্দা বাজার (-১৫% দর)', net_profit: Math.round(mixedRev * 0.85 - mixedCost) }
    ],
    cash_flow_timeline: [
      { phase_bn: '১ম মাস (রোপণ ও সার)', cash_flow: -Math.round(mixedCost * 0.65) },
      { phase_bn: '২য় মাস (সাথী ফসল বিক্রি)', cash_flow: Math.round(mixedRev * 0.30 - mixedCost * 0.20) },
      { phase_bn: '৩য়-৪র্থ মাস (মূল ফসল সংগ্রহ)', cash_flow: Math.round(mixedRev * 0.70 - mixedCost * 0.15) }
    ]
  };
}

/**
 * Interactive side-by-side profit analysis comparing mixed cropping against monoculture.
 */
export default function ProfitAnalysisDashboard({ initialCombo }) {
  const { lang } = useLanguage();
  const [inputs, setInputs] = useState({
    land_size: 50,
    cost_per_decimal: initialCombo?.cost_per_decimal || 520,
    expected_revenue_per_decimal: initialCombo?.revenue_per_decimal || 1220,
    baseline_cost_per_decimal: 420,
    baseline_revenue_per_decimal: 740
  });

  const [analysis, setAnalysis] = useState(() =>
    computeLocalProfitAnalysis({
      landSize: 50,
      costPerDecimal: initialCombo?.cost_per_decimal || 520,
      expectedRevenuePerDecimal: initialCombo?.revenue_per_decimal || 1220,
      baselineCostPerDecimal: 420,
      baselineRevenuePerDecimal: 740
    })
  );

  useEffect(() => {
    if (initialCombo) {
      setInputs((prev) => ({
        ...prev,
        cost_per_decimal: initialCombo.cost_per_decimal || prev.cost_per_decimal,
        expected_revenue_per_decimal: initialCombo.revenue_per_decimal || prev.expected_revenue_per_decimal
      }));
    }
  }, [initialCombo]);

  const runAnalysis = async () => {
    const localResult = computeLocalProfitAnalysis({
      landSize: inputs.land_size,
      costPerDecimal: inputs.cost_per_decimal,
      expectedRevenuePerDecimal: inputs.expected_revenue_per_decimal,
      baselineCostPerDecimal: inputs.baseline_cost_per_decimal,
      baselineRevenuePerDecimal: inputs.baseline_revenue_per_decimal
    });
    setAnalysis(localResult);

    const token = localStorage.getItem('agrowish_token');
    if (!token) return;

    try {
      const res = await fetch('/api/recommendations/profit-analysis', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(inputs)
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAnalysis(data);
      }
    } catch {
      // keep local calculation
    }
  };

  useEffect(() => {
    runAnalysis();
  }, [inputs.cost_per_decimal, inputs.expected_revenue_per_decimal]);

  const mixed = analysis.mixed_cropping || {};
  const base = analysis.baseline_monoculture || {};
  const comp = analysis.comparison || {};
  const budgetItems = mixed.itemized_budget || [];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <PieChart className="w-5 h-5 text-emerald-700" />
            <h2 className="text-xl font-bold text-slate-900 font-bangla">
              {lang === 'bn' ? 'মিশ্র চাষ বনাম একক চাষ: মুনাফা বিশ্লেষণ' : 'Mixed Cropping vs. Monoculture Profit Analysis'}
            </h2>
          </div>
          {initialCombo && (
            <span className="px-3 py-1 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full text-xs font-bold font-bangla">
              {lang === 'bn' ? initialCombo.name_bn : initialCombo.name_en}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1 font-bangla">
              {lang === 'bn' ? 'জমি (শতক)' : 'Land (Decimals)'}
            </label>
            <input
              type="number"
              min="1"
              value={inputs.land_size}
              onChange={(e) => setInputs({ ...inputs, land_size: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1 font-bangla">
              {lang === 'bn' ? 'মিশ্র খরচ/শতক' : 'Mixed Cost/Dec'}
            </label>
            <input
              type="number"
              min="50"
              value={inputs.cost_per_decimal}
              onChange={(e) => setInputs({ ...inputs, cost_per_decimal: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1 font-bangla">
              {lang === 'bn' ? 'মিশ্র আয়/শতক' : 'Mixed Rev/Dec'}
            </label>
            <input
              type="number"
              min="50"
              value={inputs.expected_revenue_per_decimal}
              onChange={(e) => setInputs({ ...inputs, expected_revenue_per_decimal: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 mb-1 font-bangla">
              {lang === 'bn' ? 'একক খরচ/শতক' : 'Solo Cost/Dec'}
            </label>
            <input
              type="number"
              min="50"
              value={inputs.baseline_cost_per_decimal}
              onChange={(e) => setInputs({ ...inputs, baseline_cost_per_decimal: Number(e.target.value) })}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={runAnalysis}
              className="w-full py-2.5 px-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl flex items-center justify-center gap-1.5 cursor-pointer font-bangla"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'হিসাব করুন' : 'Calculate'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Comparison Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-emerald-900 text-white rounded-3xl p-6 space-y-2 shadow-sm">
          <div className="text-xs text-emerald-200 font-semibold font-bangla">
            {lang === 'bn' ? 'মিশ্র চাষ (প্রস্তাবিত)' : 'Mixed Cropping (Recommended)'}
          </div>
          <div className="text-2xl font-extrabold">৳{(mixed.net_profit || 0).toLocaleString()}</div>
          <div className="text-xs text-emerald-100 font-bangla">
            {lang === 'bn'
              ? `বিনিয়োগ ৳${(mixed.total_investment || 0).toLocaleString()} • আয় ৳${(mixed.expected_revenue || 0).toLocaleString()} • ROI ${mixed.roi_percentage || 0}%`
              : `Cost ৳${(mixed.total_investment || 0).toLocaleString()} • Rev ৳${(mixed.expected_revenue || 0).toLocaleString()} • ROI ${mixed.roi_percentage || 0}%`}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-6 border border-slate-200 space-y-2">
          <div className="text-xs text-slate-500 font-semibold font-bangla">
            {lang === 'bn' ? 'প্রচলিত একক চাষ (Baseline)' : 'Baseline Monoculture'}
          </div>
          <div className="text-2xl font-extrabold text-slate-900">৳{(base.net_profit || 0).toLocaleString()}</div>
          <div className="text-xs text-slate-600 font-bangla">
            {lang === 'bn'
              ? `বিনিয়োগ ৳${(base.total_investment || 0).toLocaleString()} • আয় ৳${(base.expected_revenue || 0).toLocaleString()} • ROI ${base.roi_percentage || 0}%`
              : `Cost ৳${(base.total_investment || 0).toLocaleString()} • Rev ৳${(base.expected_revenue || 0).toLocaleString()} • ROI ${base.roi_percentage || 0}%`}
          </div>
        </div>

        <div className="bg-teal-50 rounded-3xl p-6 border border-teal-200 space-y-2">
          <div className="text-xs text-teal-800 font-semibold flex items-center gap-1 font-bangla">
            <TrendingUp className="w-4 h-4" />
            <span>{lang === 'bn' ? 'অতিরিক্ত নিট লাভ' : 'Extra Net Profit'}</span>
          </div>
          <div className="text-2xl font-extrabold text-teal-900 flex items-center gap-1">
            <span>+৳{(comp.profit_difference || 0).toLocaleString()}</span>
            <ArrowUpRight className="w-5 h-5" />
          </div>
          <div className="text-xs font-bold text-teal-700 font-bangla">
            {lang === 'bn'
              ? `একক চাষের তুলনায় +${comp.improvement_percentage || 0}% বেশি মুনাফা`
              : `+${comp.improvement_percentage || 0}% profit advantage over monoculture`}
          </div>
        </div>
      </div>

      {/* Itemized Budget Breakdown */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 space-y-4">
        <h3 className="text-base font-bold text-slate-900 font-bangla">
          {lang === 'bn' ? 'খাতওয়ারি বিনিয়োগ বিভাজন' : 'Itemized Cost Breakdown'}
        </h3>
        <div className="space-y-3">
          {budgetItems.map((item, idx) => (
            <div key={idx} className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-700 font-bangla">
                <span>{item.category || item.label}</span>
                <span>৳{(item.amount || 0).toLocaleString()} ({item.percentage}%)</span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${Math.min(100, item.percentage || 0)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
