import React, { useState, useEffect, useMemo } from 'react';
import {
  Layers,
  Sprout,
  TrendingUp,
  Calendar,
  Droplets,
  Sparkles,
  CheckCircle2,
  Filter,
  Search,
  ArrowUpDown,
  X
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const SOIL_LABELS_EN = {
  'দোআঁশ': 'Loamy',
  'পলি': 'Silty',
  'বেলে': 'Sandy',
  'এঁটেল': 'Clay'
};

const WATER_LABELS_EN = {
  'স্বল্প': 'Low',
  'মাঝারি': 'Medium',
  'উচ্চ': 'High'
};

function toBnDigits(value) {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(value).replace(/\d/g, (d) => digits[Number(d)]);
}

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
    spacing_layout_bn: 'ভুট্টার সারি ৭৫ সেমি দূরে এবং মাঝখানে ১ সারি বরবটি (১৫ সেমি)।',
    spacing_layout_en: 'Maize rows 75 cm apart with 1 inter-row of Yardlong Bean (15 cm).',
    nutrient_synergy_bn: 'বরবটি মাটিতে ৩০-৪০ কেজি/হে. নাইট্রোজেন সংবন্ধন করে সারের খরচ কমায়।',
    nutrient_synergy_en: 'Yardlong bean fixes 30-40 kg/ha nitrogen in soil, lowering urea requirements.',
    harvest_schedule_bn: 'বরবটি ৫০-৮৫ দিনে এবং ভুট্টা ১৩৫-১৪৫ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest yardlong bean at 50-85 days and maize cobs at 135-145 days.',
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
    secondary_crop_bn: 'লালশাক',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.38,
    land_advantage_percentage: 38,
    spacing_layout_bn: 'আলুর ৬০ সেমি ভেলির ঢালে দ্রুতবর্ধনশীল লালশাক/পালং বপন।',
    spacing_layout_en: 'Leafy greens sown along the slopes of 60 cm potato ridges.',
    nutrient_synergy_bn: 'মাটির উপরিভাগের অবশিষ্ট নাইট্রোজেন শাক দ্রুত কাজে লাগায়।',
    nutrient_synergy_en: 'Fast-growing greens utilize residual topsoil nitrogen without harming tuber growth.',
    harvest_schedule_bn: '২৫-৩৫ দিনে শাক বিক্রি করে নগদ আয়; ৯০ দিনে আলু উত্তোলন।',
    harvest_schedule_en: 'Early cash income from greens at 25-35 days; potato harvest at 90 days.',
    cost_per_decimal: 980,
    revenue_per_decimal: 2150,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'sugarcane_potato_onion',
    name_bn: 'আখ + আলু / পেঁয়াজ সাথী ফসল',
    name_en: 'Sugarcane + Potato / Onion Companion',
    primary_crop_bn: 'আখ',
    secondary_crop_bn: 'আলু / পেঁয়াজ',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'পলি', 'এঁটেল'],
    water_need: 'মাঝারি',
    ler: 1.52,
    land_advantage_percentage: 52,
    spacing_layout_bn: '৯০ সেমি দূরত্বে আখের নালা ও দুই সারির মাঝখানে ২ সারি আলু বা ৪ সারি পেঁয়াজ।',
    spacing_layout_en: 'Sugarcane trenches 90 cm apart with 2 rows of potato or 4 rows of onion between rows.',
    nutrient_synergy_bn: 'সাথী ফসলের অবশিষ্টাংশ ও সার আখের কুশি বৃদ্ধিতে সহায়তা করে।',
    nutrient_synergy_en: 'Residual nutrients and tilth from potato/onion beds boost subsequent sugarcane tillering.',
    harvest_schedule_bn: 'আলু/পেঁয়াজ ৮৫-১১০ দিনে ও আখ ১০-১২ মাসে সংগ্রহ।',
    harvest_schedule_en: 'Harvest potato/onion in 85-110 days for early cash flow; harvest cane at 10-12 months.',
    cost_per_decimal: 1350,
    revenue_per_decimal: 3250,
    risk_level: 'মাঝারি (Medium)',
    source: 'BSRI / BARI'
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
    spacing_layout_bn: 'উপরে মাচায় করলা (১.৫ মি.) এবং নিচে ছায়ায় ৪৫ সেমি দূরত্বে হলুদ।',
    spacing_layout_en: 'Overhead bitter gourd trellis above 45 cm spaced turmeric beds.',
    nutrient_synergy_bn: 'খড়ের মালচিং মাটির আর্দ্রতা ও জৈব গুণাগুণ ধরে রাখে।',
    nutrient_synergy_en: 'Straw mulching preserves soil moisture and organic matter under filtered shade.',
    harvest_schedule_bn: 'করলা ৫৫-১১০ দিনে এবং হলুদ ২৩০-২৪০ দিনে উত্তোলন।',
    harvest_schedule_en: 'Pick bitter gourd at 55-110 days and lift mature turmeric at 230-240 days.',
    cost_per_decimal: 760,
    revenue_per_decimal: 1780,
    risk_level: 'কম (Low)',
    source: 'DAE / BARI'
  },
  {
    id: 'banana_ginger_turmeric',
    name_bn: 'কলা + আদা / হলুদ বহুস্তরী চাষ',
    name_en: 'Banana + Ginger / Turmeric Multi-Tier',
    primary_crop_bn: 'কলা',
    secondary_crop_bn: 'আদা / হলুদ',
    seasons: ['খরিপ-১', 'খরিপ-২', 'রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.58,
    land_advantage_percentage: 58,
    spacing_layout_bn: '২ মি. x ২ মি. দূরত্বে কলা গাছের মাঝখানের উঁচু বেডে ৪৫x২৫ সেমি দূরত্বে আদা/হলুদ রোপণ।',
    spacing_layout_en: 'Banana planted at 2 m x 2 m with ginger/turmeric rhizomes at 45x25 cm on inter-row raised beds.',
    nutrient_synergy_bn: 'জৈব সার ও খড় মালচিং আদা-হলুদের কন্দ ও কলার ছড়ি উভয়ের মান বাড়ায়।',
    nutrient_synergy_en: 'Filtered banana canopy and organic mulch enhance rhizome weight and soil moisture retention.',
    harvest_schedule_bn: 'আদা/হলুদ ২৩০-২৬০ দিনে এবং কলা ১১-১৩ মাসে সংগ্রহ।',
    harvest_schedule_en: 'Harvest ginger/turmeric at 230-260 days and banana bunches at 11-13 months.',
    cost_per_decimal: 1280,
    revenue_per_decimal: 3180,
    risk_level: 'কম (Low)',
    source: 'BARI / DAE'
  },
  {
    id: 'aman_dyke_veg',
    name_bn: 'আমন ধান + আইলে শিম/লাউ সমন্বিত চাষ',
    name_en: 'Aman Rice + Bund Country Bean / Bottle Gourd',
    primary_crop_bn: 'আমন ধান',
    secondary_crop_bn: 'শিম ও লাউ',
    seasons: ['খরিপ-২'],
    suitable_soils: ['দোআঁশ', 'এঁটেল', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.34,
    land_advantage_percentage: 34,
    spacing_layout_bn: 'জমিতে আমন ধান এবং চারপাশের চওড়া আইলে খুঁটি দিয়ে শিম/লাউ চাষ।',
    spacing_layout_en: 'Aman rice in main paddy with Country Bean/Gourd on raised bunds.',
    nutrient_synergy_bn: 'শিম গাছ বাতাস থেকে নাইট্রোজেন মাটিতে যোগ করে।',
    nutrient_synergy_en: 'Country bean vines fix atmospheric nitrogen while utilizing idle paddy bunds.',
    harvest_schedule_bn: 'সবজি ৬০-১১০ দিনে ও আমন ধান ১১৫-১৪০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest bund vegetables at 60-110 days and Aman paddy at 115-140 days.',
    cost_per_decimal: 370,
    revenue_per_decimal: 790,
    risk_level: 'কম (Low)',
    source: 'BRRI / DAE'
  },
  {
    id: 'aus_sesame_mungbean',
    name_bn: 'আউশ ধান + মুগডাল / তিল মিশ্র চাষ',
    name_en: 'Aus Rice + Mungbean / Sesame',
    primary_crop_bn: 'আউশ ধান',
    secondary_crop_bn: 'মুগডাল / তিল',
    seasons: ['খরিপ-১'],
    suitable_soils: ['দোআঁশ', 'বেলে', 'পলি'],
    water_need: 'স্বল্প',
    ler: 1.3,
    land_advantage_percentage: 30,
    spacing_layout_bn: 'উঁচু ও মাঝারি-উঁচু জমিতে বোনা আউশ ধানের ৩ সারির পর ১ সারি মুগডাল বা তিল বপন।',
    spacing_layout_en: 'Direct-seeded Aus rice in 3 rows alternated with 1 row of mungbean or sesame on upland soils.',
    nutrient_synergy_bn: 'মুগডালের নাইট্রোজেন সংবন্ধন ও পাতা ঝরে পরবর্তী রোপা আমনের উর্বরতা বাড়ায়।',
    nutrient_synergy_en: 'Mungbean biomass and N-fixation enrich soil fertility ahead of the Aman rice season.',
    harvest_schedule_bn: 'মুগডাল ৬০-৭০ দিন, তিল ৮৫-৯৫ দিন ও আউশ ধান ৯৫-১১০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest mungbean pods at 60-70 days, sesame at 85-95 days, and Aus rice at 95-110 days.',
    cost_per_decimal: 320,
    revenue_per_decimal: 760,
    risk_level: 'কম (Low)',
    source: 'BRRI / BARI'
  },
  {
    id: 'mustard_pea',
    name_bn: 'সরিষা + মটরশুঁটি / খেসারি সাথী ফসল',
    name_en: 'Mustard + Garden Pea / Grass Pea',
    primary_crop_bn: 'সরিষা',
    secondary_crop_bn: 'মটরশুঁটি / খেসারি',
    seasons: ['রবি'],
    suitable_soils: ['এঁটেল', 'পলি', 'দোআঁশ'],
    water_need: 'স্বল্প',
    ler: 1.34,
    land_advantage_percentage: 34,
    spacing_layout_bn: 'রসালো এঁটেল/পলি মাটিতে সরিষার ২ সারির পর ২ সারি মটরশুঁটি বা রিলে পদ্ধতিতে খেসারি।',
    spacing_layout_en: '2 rows of mustard alternated with 2 rows of garden pea, or relay-sown grass pea on moist clay/silty soils.',
    nutrient_synergy_bn: 'মটর/খেসারি বাতাসের নাইট্রোজেন জমা করায় পরের মৌসুমের ধানের সার সাশ্রয় হয়।',
    nutrient_synergy_en: 'Residual Aman moisture supports both crops while legume N boosts oilseed yield and next paddy crop.',
    harvest_schedule_bn: 'সবুজ মটরশুঁটি ৬৫-৭৫ দিনে, সরিষা ৮০-৯০ দিনে ও খেসারি ১০৫-১১৫ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Pick green peas at 65-75 days, harvest mustard at 80-90 days, and grass pea at 105-115 days.',
    cost_per_decimal: 290,
    revenue_per_decimal: 710,
    risk_level: 'কম (Low)',
    source: 'BARI'
  }
];

/**
 * Displays scientifically validated Bangladeshi mixed-cropping combinations with search, filters, sorting, and actions.
 */
export default function MixedCroppingView({ onNavigateToRoadmap, onNavigateToProfit }) {
  const { lang } = useLanguage();
  const [combinations, setCombinations] = useState(FALLBACK_COMBINATIONS);
  const [seasonFilter, setSeasonFilter] = useState('ALL');
  const [soilFilter, setSoilFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('ler_desc');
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

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matched = combinations.filter((c) => {
      const matchSeason = seasonFilter === 'ALL' || (c.seasons || []).includes(seasonFilter);
      const matchSoil = soilFilter === 'ALL' || (c.suitable_soils || []).includes(soilFilter);
      if (!matchSeason || !matchSoil) return false;
      if (!q) return true;

      const searchableText = [
        c.name_bn,
        c.name_en,
        c.primary_crop_bn,
        c.secondary_crop_bn,
        c.source,
        ...(c.suitable_soils || []),
        ...(c.seasons || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchableText.includes(q);
    });

    return [...matched].sort((a, b) => {
      const netA = (a.revenue_per_decimal || 0) - (a.cost_per_decimal || 0);
      const netB = (b.revenue_per_decimal || 0) - (b.cost_per_decimal || 0);
      if (sortBy === 'profit_desc') {
        if (netB !== netA) return netB - netA;
        return (b.ler || 0) - (a.ler || 0);
      }
      if (sortBy === 'cost_asc') {
        if ((a.cost_per_decimal || 0) !== (b.cost_per_decimal || 0)) {
          return (a.cost_per_decimal || 0) - (b.cost_per_decimal || 0);
        }
        return netB - netA;
      }
      // Default: 'ler_desc'
      if ((b.ler || 0) !== (a.ler || 0)) return (b.ler || 0) - (a.ler || 0);
      return netB - netA;
    });
  }, [combinations, seasonFilter, soilFilter, searchQuery, sortBy]);

  const hasActiveFilters = seasonFilter !== 'ALL' || soilFilter !== 'ALL' || searchQuery.trim() !== '';

  const resetFilters = () => {
    setSeasonFilter('ALL');
    setSoilFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner & Controls */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 text-emerald-800 rounded-full text-xs font-bold border border-emerald-200">
                <Layers className="w-3.5 h-3.5" />
                <span>{lang === 'bn' ? 'সর্বোচ্চ জমি উৎপাদনশীলতা (LER > 1.25)' : 'Maximum Land Productivity (LER > 1.25)'}</span>
              </div>
              <span className="inline-flex items-center px-3 py-1 bg-teal-50 text-teal-800 rounded-full text-xs font-bold border border-teal-200 font-bangla">
                {lang === 'bn'
                  ? `${toBnDigits(filtered.length)}টি মিশ্র চাষ মডেল পাওয়া গেছে`
                  : `${filtered.length} mixed cropping models found`}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 font-bangla">
              {lang === 'bn' ? 'বৈজ্ঞানিক মিশ্র ও আন্তঃফসল চাষ মডেল' : 'Scientific Mixed & Intercropping Models'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 font-bangla">
              {lang === 'bn'
                ? 'একই জমিতে শিকড়, সূর্যালোক ও নাইট্রোজেন সমন্বয়ের মাধ্যমে একক চাষের তুলনায় ২৯%-৫৮% বেশি আয় নিশ্চিত করুন।'
                : 'Increase land-use efficiency by 29%-58% using root stratification, canopy layering, and legume nitrogen fixation.'}
            </p>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
          {/* Search Input */}
          <div className="relative sm:col-span-2 lg:col-span-5">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label={lang === 'bn' ? 'ফসল বা মডেল অনুসন্ধান করুন' : 'Search crops or models'}
              placeholder={
                lang === 'bn'
                  ? 'ফসল খুঁজুন (যেমন: আলু, ভুট্টা, ধান, কলা, মরিচ...)'
                  : 'Search crops (e.g., potato, maize, rice, chili...)'
              }
              className="w-full pl-9 pr-8 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bangla"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={lang === 'bn' ? 'অনুসন্ধান মুছুন' : 'Clear search'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Season Filter */}
          <div className="lg:col-span-2">
            <div className="relative">
              <Filter className="w-3.5 h-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label={lang === 'bn' ? 'মৌসুম ফিল্টার' : 'Season filter'}
                value={seasonFilter}
                onChange={(e) => setSeasonFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 font-bangla"
              >
                <option value="ALL">{lang === 'bn' ? 'সকল মৌসুম' : 'All Seasons'}</option>
                <option value="রবি">{lang === 'bn' ? 'রবি (শীত)' : 'Rabi (Winter)'}</option>
                <option value="খরিপ-১">{lang === 'bn' ? 'খরিপ-১ (গ্রীষ্ম)' : 'Kharif-1 (Summer)'}</option>
                <option value="খরিপ-২">{lang === 'bn' ? 'খরিপ-২ (বর্ষা)' : 'Kharif-2 (Monsoon)'}</option>
              </select>
            </div>
          </div>

          {/* Soil Filter */}
          <div className="lg:col-span-2">
            <select
              aria-label={lang === 'bn' ? 'মাটি ফিল্টার' : 'Soil filter'}
              value={soilFilter}
              onChange={(e) => setSoilFilter(e.target.value)}
              className="w-full px-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 font-bangla"
            >
              <option value="ALL">{lang === 'bn' ? 'সকল মাটি' : 'All Soils'}</option>
              <option value="দোআঁশ">{lang === 'bn' ? 'দোআঁশ' : 'Loamy'}</option>
              <option value="পলি">{lang === 'bn' ? 'পলি' : 'Silty'}</option>
              <option value="বেলে">{lang === 'bn' ? 'বেলে' : 'Sandy'}</option>
              <option value="এঁটেল">{lang === 'bn' ? 'এঁটেল' : 'Clay'}</option>
            </select>
          </div>

          {/* Sort Dropdown */}
          <div className="sm:col-span-2 lg:col-span-3">
            <div className="relative">
              <ArrowUpDown className="w-3.5 h-3.5 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label={lang === 'bn' ? 'সাজানোর ধরন' : 'Sort models'}
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full pl-8 pr-3 py-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 font-bangla"
              >
                <option value="ler_desc">{lang === 'bn' ? 'সাজান: সর্বোচ্চ LER' : 'Sort: Highest LER'}</option>
                <option value="profit_desc">{lang === 'bn' ? 'সাজান: সর্বোচ্চ নিট লাভ' : 'Sort: Highest Net Profit'}</option>
                <option value="cost_asc">{lang === 'bn' ? 'সাজান: কম খরচ (বাজেট সাশ্রয়ী)' : 'Sort: Lowest Cost'}</option>
              </select>
            </div>
          </div>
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
          const waterBadgeClass =
            combo.water_need === 'উচ্চ'
              ? 'bg-sky-50 text-sky-800 border-sky-200'
              : combo.water_need === 'স্বল্প'
              ? 'bg-amber-50 text-amber-800 border-amber-200'
              : 'bg-cyan-50 text-cyan-800 border-cyan-200';
          const soilDisplay = (combo.suitable_soils || [])
            .map((s) => (lang === 'bn' ? s : SOIL_LABELS_EN[s] || s))
            .join(', ');
          const waterDisplay =
            lang === 'bn'
              ? combo.water_need || 'মাঝারি'
              : WATER_LABELS_EN[combo.water_need] || combo.water_need || 'Medium';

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

                {/* Compact Soil & Water Badges */}
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bangla">
                  {soilDisplay && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-100 text-stone-700 border border-stone-200 font-semibold">
                      <span>{lang === 'bn' ? 'মাটি:' : 'Soil:'}</span>
                      <span>{soilDisplay}</span>
                    </span>
                  )}
                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-semibold ${waterBadgeClass}`}>
                    <Droplets className="w-3 h-3" />
                    <span>{lang === 'bn' ? `সেচ: ${waterDisplay}` : `Water: ${waterDisplay}`}</span>
                  </span>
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
                      {lang === 'bn'
                        ? combo.nutrient_synergy_bn || combo.canopy_synergy_bn
                        : combo.nutrient_synergy_en || combo.nutrient_synergy_bn || combo.canopy_synergy_bn}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>{lang === 'bn' ? 'সংগ্রহ সময়সূচি:' : 'Harvest:'}</strong>{' '}
                      {lang === 'bn'
                        ? combo.harvest_schedule_bn
                        : combo.harvest_schedule_en || combo.harvest_schedule_bn}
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
        <div className="bg-white rounded-3xl p-8 text-center border border-slate-200 space-y-3 font-bangla">
          <p className="text-sm text-slate-600">
            {lang === 'bn'
              ? 'নির্বাচিত অনুসন্ধান, মৌসুম ও মাটির জন্য কোনো মিশ্র চাষ মডেল পাওয়া যায়নি।'
              : 'No mixed cropping models matched your search, season, or soil filter.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{lang === 'bn' ? 'সকল ফিল্টার রিসেট করুন' : 'Reset All Filters'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
