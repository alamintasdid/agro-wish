import React, { useState } from 'react';
import { Calendar, CheckCircle2, Circle, Sparkles } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const DEFAULT_ROADMAPS = [
  {
    id: 'maize_yardlong',
    title_bn: 'ভুট্টা + বরবটি মিশ্র চাষ (৬ ধাপের রোডম্যাপ)',
    title_en: 'Maize + Yardlong Bean 6-Stage Roadmap',
    season: 'রবি / খরিপ-১',
    total_duration_days: 145,
    stages: [
      {
        stage: 1,
        days: 'দিন ১ - ৭',
        title_bn: 'জমি তৈরি ও জৈব সার প্রয়োগ',
        title_en: 'Land Preparation & Basal Compost',
        tasks_bn: ['৩-৪টি চাষ ও মই দিয়ে মাটি ঝুরঝুরে করা', 'শতক প্রতি ২০ কেজি পচা গোবর/কম্পোস্ট ও ভিত্তি সার মেশানো'],
        tip_bn: 'বপনের আগে মাটিতে পর্যাপ্ত জো থাকা জরুরি।'
      },
      {
        stage: 2,
        days: 'দিন ৮ - ১৫',
        title_bn: 'সারিবদ্ধ বীজ বপন ও আন্তঃফসল স্থাপন',
        title_en: 'Row Sowing & Intercrop Seeding',
        tasks_bn: ['৭৫ সেমি দূরে ভুট্টার সারি ও ২৫ সেমি দূরে গাছ স্থাপন', 'দুই সারির মাঝখানে ১৫ সেমি দূরত্বে বরবটি বপন'],
        tip_bn: 'বীজ শোধন (প্রোভ্যাক্স) করে বপন করলে চারা গজানো ভালো হয়।'
      },
      {
        stage: 3,
        days: 'দিন ১৬ - ৪০',
        title_bn: 'প্রাথমিক পরিচর্যা ও প্রথম সেচ',
        title_en: 'Early Weeding & First Irrigation',
        tasks_bn: ['২০-২৫ দিনে আগাছা দমন ও গোড়ায় হালকা মাটি তুলে দেওয়া', 'প্রথম হালকা সেচ প্রয়োগ'],
        tip_bn: 'জমিতে পানি জমতে দেবেন না।'
      },
      {
        stage: 4,
        days: 'দিন ৪১ - ৬৫',
        title_bn: 'উপরি সার ও বালাই ব্যবস্থাপনা',
        title_en: 'Top Dressing & Pest Surveillance',
        tasks_bn: ['ভুট্টায় ২য় কিস্তি ইউরিয়া উপরি প্রয়োগ', 'বরবটির জাব পোকা দমনে হলুদ ফাঁদ ও নিম তেল স্প্রে'],
        tip_bn: 'ফল আর্মিওয়ার্মের জন্য ফেরোমন ফাঁদ ব্যবহার করুন।'
      },
      {
        stage: 5,
        days: 'দিন ৫০ - ৯০',
        title_bn: 'সাথী ফসল (বরবটি) ধাপে ধাপে সংগ্রহ',
        title_en: 'Staggered Companion Harvest',
        tasks_bn: ['প্রতি ৩-৪ দিন পরপর কচি বরবটি তুলে বাজারজাতকরণ', 'নগদ অর্থে ভুট্টার পরবর্তী সেচ ব্যয় নির্বাহ'],
        tip_bn: 'সময়মতো বরবটি তুললে নতুন ফুল ও ফল বাড়ে।'
      },
      {
        stage: 6,
        days: 'দিন ১৩০ - ১৪৫',
        title_bn: 'মূল ফসল সংগ্রহ ও মাটি পুনরুদ্ধার',
        title_en: 'Main Harvest & Residue Recycling',
        tasks_bn: ['ভুট্টার মোচার খোসা খড়ের রং হলে সংগ্রহ ও রোদে শুকানো', 'গাছের অবশিষ্টাংশ ও বরবটির লতা কম্পোস্টের জন্য সংরক্ষণ'],
        tip_bn: 'বরবটির শিকড় মাটিতে রেখে দিলে পরবর্তী ফসলের নাইট্রোজেন বাড়ে।'
      }
    ]
  },
  {
    id: 'potato_spinach',
    title_bn: 'আলু + লালশাক সাথী চাষ (৬ ধাপের রোডম্যাপ)',
    title_en: 'Potato + Red Amaranth 6-Stage Roadmap',
    season: 'রবি',
    total_duration_days: 90,
    stages: [
      { stage: 1, days: 'দিন ১ - ৫', title_bn: 'ভেলি ও নালা তৈরি', title_en: 'Ridge & Furrow Prep', tasks_bn: ['৬০ সেমি দূরে ভেলি তৈরি', 'ভিত্তি সার প্রয়োগ'], tip_bn: 'নিষ্কাশন নালা পরিষ্কার রাখুন।' },
      { stage: 2, days: 'দিন ৬ - ১০', title_bn: 'বীজ আলু ও লালশাক বপন', title_en: 'Tuber Planting & Greens Sowing', tasks_bn: ['ভেলিতে আলু রোপণ', 'ভেলির ঢালে লালশাক বীজ বপন'], tip_bn: 'শাকের বীজের সাথে শুকনো ছাই মিশিয়ে বুনুন।' },
      { stage: 3, days: 'দিন ১১ - ২৫', title_bn: 'হালকা সেচ ও চারা পর্যবেক্ষণ', title_en: 'Light Irrigation', tasks_bn: ['অঙ্কুরোদগমের পর হালকা সেচ'], tip_bn: 'ভেলির মাথা ডুবে যাওয়ার মতো সেচ দেবেন না।' },
      { stage: 4, days: 'দিন ২৫ - ৩৫', title_bn: 'লালশাক সংগ্রহ ও মাটি তোলা', title_en: 'Leafy Greens Harvest & Earthing Up', tasks_bn: ['সব লালশাক তুলে বিক্রি করা', 'আলুর গোড়ায় মাটি তুলে দিয়ে ইউরিয়া প্রয়োগ'], tip_bn: 'নগদ আয় দিয়ে পরের স্প্রে খরচ মেটান।' },
      { stage: 5, days: 'দিন ৩৬ - ৭০', title_bn: 'নাবি ধসা রোগ প্রতিরোধ', title_en: 'Late Blight Protection', tasks_bn: ['কুয়াশা থাকলে ম্যানকোজেব স্প্রে'], tip_bn: 'আবহাওয়া পূর্বাভাস প্রতিদিন দেখুন।' },
      { stage: 6, days: 'দিন ৮৫ - ৯০', title_bn: 'আলু উত্তোলন ও গ্রেডিং', title_en: 'Harvest & Grading', tasks_bn: ['গাছ হলুদ হলে তোলার ১০ দিন আগে সেচ বন্ধ', 'ক্ষতহীন আলু গ্রেডিং করে সংরক্ষণ'], tip_bn: 'ছায়ায় বাতাস চলাচলযুক্ত স্থানে আলু শুকান।' }
    ]
  },
  {
    id: 'bittergourd_turmeric',
    title_bn: 'করলা + হলুদ মিশ্র চাষ (৬ ধাপের রোডম্যাপ)',
    title_en: 'Bitter Gourd + Turmeric 6-Stage Roadmap',
    season: 'খরিপ-১ / খরিপ-২',
    total_duration_days: 240,
    stages: [
      { stage: 1, days: 'দিন ১ - ১০', title_bn: 'মাদা তৈরি ও হলুদের বেড', title_en: 'Pit & Bed Prep', tasks_bn: ['উঁচু বেডে হলুদ রোপণ ও করলার মাদা তৈরি'], tip_bn: 'বর্ষার পানি যেন না জমে।' },
      { stage: 2, days: 'দিন ১১ - ২৫', title_bn: 'মাচা নির্মাণ ও বীজ বপন', title_en: 'Trellis Setup', tasks_bn: ['বাঁশ ও নাইলন নেটে মাচা তৈরি', 'মালচিং প্রয়োগ'], tip_bn: 'খড় দিয়ে মালচিং করলে আগাছা কমে।' },
      { stage: 3, days: 'দিন ২৬ - ৫৪', title_bn: 'লতা বাউনি ও মাছি পোকা দমন', title_en: 'Vine Training & Pheromone Traps', tasks_bn: ['লতা মাচায় তুলে দেওয়া', 'কিউ-ল্যুর ফেরোমন ফাঁদ স্থাপন'], tip_bn: 'জৈব ফাঁদ ফলন ৩০% পর্যন্ত বাঁচায়।' },
      { stage: 4, days: 'দিন ৫৫ - ১১০', title_bn: 'করলা সংগ্রহ ও বিপণন', title_en: 'Bitter Gourd Harvest', tasks_bn: ['নিয়মিত করলা সংগ্রহ'], tip_bn: 'পোকা আক্রান্ত ফল মাটিতে পুঁতে ফেলুন।' },
      { stage: 5, days: 'দিন ১১১ - ১৮০', title_bn: 'হলুদের কন্দ গঠন ও পরিচর্যা', title_en: 'Turmeric Rhizome Growth', tasks_bn: ['করলার লতা সরিয়ে হলুদের গোড়ায় মাটি দেওয়া'], tip_bn: 'প্রয়োজনে জৈব সার প্রয়োগ করুন।' },
      { stage: 6, days: 'দিন ২৩০ - ২৪০', title_bn: 'হলুদ উত্তোলন ও প্রক্রিয়াজাতকরণ', title_en: 'Turmeric Harvest', tasks_bn: ['পাতা শুকালে হলুদ উত্তোলন, সেদ্ধ ও রোদে শুকানো'], tip_bn: 'পরবর্তী মৌসুমের বীজ হলুদ আলাদা করে রাখুন।' }
    ]
  }
];

/**
 * Interactive 6-stage cultivation timeline with task completion toggles.
 */
export default function FarmingRoadmapView({ roadmapData }) {
  const { lang } = useLanguage();
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [completedStages, setCompletedStages] = useState({});

  const activeRoadmap = roadmapData && Array.isArray(roadmapData.stages) && roadmapData.stages.length > 0
    ? roadmapData
    : DEFAULT_ROADMAPS[selectedPresetIdx];

  const toggleStage = (stageNum) => {
    setCompletedStages((prev) => ({ ...prev, [stageNum]: !prev[stageNum] }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700">
            <Calendar className="w-4 h-4" />
            <span>{activeRoadmap.season || 'রবি / খরিপ'} • {activeRoadmap.total_duration_days || 120} দিন</span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 font-bangla">
            {lang === 'bn'
              ? activeRoadmap.title_bn || 'ফসল চাষাবাদ রোডম্যাপ'
              : activeRoadmap.title_en || activeRoadmap.title_bn || 'Cultivation Roadmap'}
          </h2>
        </div>

        {!roadmapData && (
          <select
            aria-label="Roadmap preset"
            value={selectedPresetIdx}
            onChange={(e) => {
              setSelectedPresetIdx(Number(e.target.value));
              setCompletedStages({});
            }}
            className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold font-bangla"
          >
            {DEFAULT_ROADMAPS.map((r, i) => (
              <option key={r.id} value={i}>
                {lang === 'bn' ? r.title_bn : r.title_en}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {(activeRoadmap.stages || []).map((st) => {
          const isDone = Boolean(completedStages[st.stage]);
          return (
            <div
              key={st.stage}
              className={`rounded-3xl p-5 border transition space-y-3 ${
                isDone
                  ? 'bg-emerald-50/70 border-emerald-300'
                  : 'bg-white border-slate-200/80'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold mb-1">
                    ধাপ {st.stage} • {st.days}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 font-bangla">
                    {lang === 'bn' ? st.title_bn : st.title_en || st.title_bn}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => toggleStage(st.stage)}
                  className="text-emerald-700 hover:scale-105 transition cursor-pointer"
                  aria-label={`Toggle stage ${st.stage}`}
                >
                  {isDone ? <CheckCircle2 className="w-6 h-6" /> : <Circle className="w-6 h-6 text-slate-300" />}
                </button>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-700 font-bangla list-disc pl-4">
                {(st.tasks_bn || []).map((task, idx) => (
                  <li key={idx}>{task}</li>
                ))}
              </ul>

              {st.tip_bn && (
                <div className="p-2.5 bg-amber-50/80 border border-amber-200/70 rounded-xl text-[11px] text-amber-900 flex items-start gap-1.5 font-bangla">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{st.tip_bn}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
