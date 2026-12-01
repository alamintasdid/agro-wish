import React, { useState, useEffect } from 'react';
import {
  Layers,
  Sprout,
  TrendingUp,
  Calendar,
  Droplets,
  Sparkles,
  CheckCircle2,
  Filter
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const FALLBACK_COMBINATIONS = [
  {
    id: 'maize_yardlong',
    name_bn: 'ভুট্টা + বরবটি আন্তঃফসল',
    name_en: 'Maize + Yardlong Bean Intercropping',
    primary_crop_bn: 'ভুট্টা',
    secondary_crop_bn: 'বরবটি',
    seasons: ['রবি', 'খরিপ-১'],
    suitable_soils: ['দোআঁশ', 'বেলে', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.42,
    land_advantage_percentage: 42,
    spacing_layout_bn: 'ভুট্টার সারি থেকে সারি ৭৫ সেমি এবং মাঝখানে ১ সারি বরবটি (১৫ সেমি দূরত্বে)।',
    spacing_layout_en: 'Maize rows 75 cm apart with 1 inter-row of Yardlong Bean at 15 cm spacing.',
    root_stratification_bn: 'ভুট্টার গভীর শিকড় ও বরবটির অগভীর শিকড় মাটির ভিন্ন স্তর থেকে পুষ্টি নেয়।',
    canopy_synergy_bn: 'উঁচু ভুট্টার নিচে বরবটি আংশিক ছায়া ও আর্দ্রতা পায়।',
    nutrient_synergy_bn: 'বরবটি মাটিতে ৩০-৪০ কেজি/হে. নাইট্রোজেন সংবন্ধন করে সারের খরচ কমায়।',
    harvest_schedule_bn: 'বরবটি ৫০-৮৫ দিনে এবং ভুট্টা ১৩৫-১৪৫ দিনে সংগ্রহ।',
    cost_per_decimal: 520,
    revenue_per_decimal: 1220,
    risk_level: 'কম (Low)',
    source: 'BARI'
  },
  {
    id: 'potato_spinach',
    name_bn: 'আলু + লালশাক / পালংশাক সাথী ফসল',
    name_en: 'Potato + Red Amaranth / Spinach Companion',
    primary_crop_bn: 'আলু',
    secondary_crop_bn: 'লালশাক / পালংশাক',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.38,
    land_advantage_percentage: 38,
    spacing_layout_bn: 'আলুর ৬০ সেমি ভেলির মাঝে অগভীর লালশাক/পালং বপন।',
    spacing_layout_en: 'Short-duration leafy greens sown between 60 cm potato ridges.',
    root_stratification_bn: 'অগভীর শাক দ্রুত উঠে আসায় আলুর কন্দ বৃদ্ধিতে বাধা দেয় না।',
    canopy_synergy_bn: 'প্রাথমিক পর্যায়ে আগাছা দমন ও মাটির আর্দ্রতা সংরক্ষণ করে।',
    nutrient_synergy_bn: 'মাটির উপরিভাগের অবশিষ্ট পুষ্টি সাথী ফসল কাজে লাগায়।',
    harvest_schedule_bn: '২৫-৩৫ দিনে শাক বিক্রি করে নগদ আয়; ৯০ দিনে আলু উত্তোলন।',
    cost_per_decimal: 980,
    revenue_per_decimal: 2150,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'bittergourd_turmeric',
    name_bn: 'করলা (মাচা) + হলুদ ছায়া-সাথী চাষ',
    name_en: 'Bitter Gourd Trellis + Turmeric Understory',
    primary_crop_bn: 'করলা',
    secondary_crop_bn: 'হলুদ',
    seasons: ['খরিপ-১', 'খরিপ-২'],
    suitable_soils: ['দোআঁশ', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.55,
    land_advantage_percentage: 55,
    spacing_layout_bn: 'উপরে মাচায় করলা (১.৫ মি. x ১.৫ মি.) এবং নিচে ছায়ায় ৪৫ সেমি দূরত্বে হলুদ।',
    spacing_layout_en: 'Overhead bitter gourd trellis above 45 cm spaced turmeric beds.',
    root_stratification_bn: 'করলার মূল ও হলুদের রাইজোম স্তর আলাদাভাবে পুষ্টি গ্রহণ করে।',
    canopy_synergy_bn: 'মাচার আংশিক ছায়া হলুদের পাতার পোড়া রোধ করে ফলন বাড়ায়।',
    nutrient_synergy_bn: 'হলুদের মালচিং মাটির আর্দ্রতা ও জৈব কার্বন ধরে রাখে।',
    harvest_schedule_bn: 'করলা ৫৫-১১০ দিনে ধাপে ধাপে এবং হলুদ ২৩০-২৫০ দিনে উত্তোলন।',
    cost_per_decimal: 760,
    revenue_per_decimal: 1780,
    risk_level: 'কম (Low)',
    source: 'DAE / BARI'
  }
];

/**
 * Displays scientifically validated Bangladeshi mixed-cropping combinations with filters and actions.
 */
export default function MixedCroppingView({ onNavigateToRoadmap, onNavigateToProfit }) {
  const { lang } = useLanguage();
  const [combinations, setCombinations] = useState(FALLBACK_COMBINATIONS);
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [soilFilter, setSoilFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/recommendations/mixed-crops')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.success && Array.isArray(data.combinations) && data.combinations.length > 0) {
          setCombinations(data.combinations);
        }
      })
      .catch(() => {
        // Keep built-in fallback combinations when offline
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = combinations.filter((c) => {
    const matchSeason = seasonFilter === 'ALL' || (c.seasons || []).includes(seasonFilter);
    const matchSoil = soilFilter === 'ALL' || (c.suitable_soils || []).includes(soilFilter);
    return matchSeason && matchSoil;
  });

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-bold border border-emerald-200">
            <Layers className="w-3.5 h-3.5" />
            <span>{lang === 'bn' ? 'সর্বোচ্চ জমি উৎপাদনশীলতা (LER > 1.25)' : 'Maximum Land Productivity (LER > 1.25)'}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-bangla">
            {lang === 'bn' ? 'বৈজ্ঞানিক মিশ্র ও আন্তঃফসল চাষ মডেল' : 'Scientific Mixed & Intercropping Models'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 font-bangla">
            {lang === 'bn'
              ? 'একই জমিতে শিকড়, সূর্যালোক ও নাইট্রোজেন সমন্বয়ের মাধ্যমে একক চাষের তুলনায় ২৮%-৫৫% বেশি আয় নিশ্চিত করুন।'
              : 'Increase land-use efficiency by 28%-55% using root stratification, canopy layering, and legume nitrogen fixation.'}
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Filter className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <select
            aria-label={lang === 'bn' ? 'মৌসুম ফিল্টার' : 'Season filter'}
            value={seasonFilter}
            onChange={(e) => setSeasonFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 font-bangla"
          >
            <option value="ALL">{lang === 'bn' ? 'সকল মৌসুম' : 'All Seasons'}</option>
            <option value="রবি">{lang === 'bn' ? 'রবি (শীত)' : 'Rabi (Winter)'}</option>
            <option value="খরিপ-১">{lang === 'bn' ? 'খরিপ-১ (গ্রীষ্ম)' : 'Kharif-1 (Summer)'}</option>
            <option value="খরিপ-২">{lang === 'bn' ? 'খরিপ-২ (বর্ষা)' : 'Kharif-2 (Monsoon)'}</option>
          </select>

          <select
            aria-label={lang === 'bn' ? 'মাটি ফিল্টার' : 'Soil filter'}
            value={soilFilter}
            onChange={(e) => setSoilFilter(e.target.value)}
            className="px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 font-bangla"
          >
            <option value="ALL">{lang === 'bn' ? 'সকল মাটি' : 'All Soils'}</option>
            <option value="দোআঁশ">{lang === 'bn' ? 'দোআঁশ' : 'Loamy'}</option>
            <option value="পলি">{lang === 'bn' ? 'পলি' : 'Silty'}</option>
            <option value="বেলে">{lang === 'bn' ? 'বেলে' : 'Sandy'}</option>
            <option value="এঁটেল">{lang === 'bn' ? 'এঁটেল' : 'Clay'}</option>
          </select>
        </div>
      </div>

      {loading && (
        <div className="text-center py-6 text-xs text-slate-500 font-bangla">
          {lang === 'bn' ? 'মিশ্র চাষের তথ্য লোড হচ্ছে...' : 'Loading mixed cropping models...'}
        </div>
      )}

      {/* Grid of Combinations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((combo) => {
          const estNetPerDecimal = (combo.revenue_per_decimal || 0) - (combo.cost_per_decimal || 0);
          return (
            <div
              key={combo.id}
              className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs hover:shadow-md transition flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="px-2.5 py-0.5 bg-emerald-100 text-emerald-800 rounded-full text-[11px] font-bold">
                        LER {combo.ler} (+{combo.land_advantage_percentage}%)
                      </span>
                      <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-full text-[11px] font-semibold">
                        {(combo.seasons || []).join(' / ')}
                      </span>
                      {combo.source && (
                        <span className="px-2 py-0.5 bg-teal-50 text-teal-800 rounded-full text-[10px] font-bold border border-teal-200">
                          {combo.source}
                        </span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 font-bangla">
                      {lang === 'bn' ? combo.name_bn : combo.name_en}
                    </h3>
                  </div>
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                    <Sprout className="w-5 h-5" />
                  </div>
                </div>

                {/* Economics per decimal */}
                <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-100 text-center">
                  <div>
                    <div className="text-[10px] text-slate-500 font-bangla">
                      {lang === 'bn' ? 'ব্যয়/শতক' : 'Cost/Dec'}
                    </div>
                    <div className="text-sm font-bold text-slate-800">৳{combo.cost_per_decimal}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-bangla">
                      {lang === 'bn' ? 'আয়/শতক' : 'Rev/Dec'}
                    </div>
                    <div className="text-sm font-bold text-emerald-700">৳{combo.revenue_per_decimal}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-bangla">
                      {lang === 'bn' ? 'নিট লাভ' : 'Net Profit'}
                    </div>
                    <div className="text-sm font-extrabold text-teal-700">৳{estNetPerDecimal}</div>
                  </div>
                </div>

                {/* Agronomic Details */}
                <div className="space-y-2 text-xs text-slate-700 font-bangla">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{lang === 'bn' ? 'দূরত্ব ও বিন্যাস:' : 'Layout:'}</strong>{' '}
                      {lang === 'bn' ? combo.spacing_layout_bn : combo.spacing_layout_en || combo.spacing_layout_bn}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{lang === 'bn' ? 'সমন্বয় সুবিধা:' : 'Synergy:'}</strong>{' '}
                      {combo.nutrient_synergy_bn || combo.canopy_synergy_bn}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Droplets className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{lang === 'bn' ? 'সংগ্রহ সময়সূচি:' : 'Harvest:'}</strong>{' '}
                      {combo.harvest_schedule_bn}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onNavigateToProfit && onNavigateToProfit(combo)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition cursor-pointer font-bangla"
                >
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'মুনাফা বিশ্লেষণ' : 'Analyze Profit'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateToRoadmap && onNavigateToRoadmap(combo)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition cursor-pointer font-bangla"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'চাষ রোডম্যাপ' : 'View Roadmap'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 text-sm text-slate-500 font-bangla">
          {lang === 'bn'
            ? 'নির্বাচিত মৌসুম ও মাটির জন্য কোনো মিশ্র চাষ মডেল পাওয়া যায়নি।'
            : 'No mixed cropping models matched the selected season and soil.'}
        </div>
      )}
    </div>
  );
}
