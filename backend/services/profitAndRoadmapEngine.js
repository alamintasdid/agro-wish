/**
 * Itemized budgeting, monoculture baseline comparison, and 6-stage cultivation roadmap engine.
 */

const BUDGET_SHARES = [
  { key: 'seed', label: 'বীজ ও চারা (Seed & Planting)', ratio: 0.18 },
  { key: 'fertilizer', label: 'সার ও জৈব পুষ্টি (Fertilizer)', ratio: 0.26 },
  { key: 'land_prep', label: 'জমি তৈরি ও চাষ (Land Prep)', ratio: 0.12 },
  { key: 'irrigation', label: 'সেচ ব্যবস্থাপনা (Irrigation)', ratio: 0.16 },
  { key: 'pest_management', label: 'বালাই দমন (Pest Control)', ratio: 0.10 },
  { key: 'labor', label: 'শ্রমিক ও ফসল সংগ্রহ (Labor)', ratio: 0.18 }
];

/**
 * Generates an itemized budget breakdown whose items sum exactly to total_cost.
 */
function calculateItemizedBudget(costPerDecimal, landSize, primaryCropBn = 'প্রধান ফসল', secondaryCropBn = null) {
  const land = Math.max(0.5, parseFloat(landSize) || 1);
  const perDec = Math.max(1, parseFloat(costPerDecimal) || 400);
  const totalCost = Math.round(perDec * land);

  let allocated = 0;
  const breakdown = BUDGET_SHARES.map((share, idx) => {
    const amount = idx === BUDGET_SHARES.length - 1
      ? Math.max(0, totalCost - allocated)
      : Math.round(totalCost * share.ratio);
    allocated += amount;
    return {
      key: share.key,
      category: share.label,
      percentage: Math.round(share.ratio * 100),
      amount
    };
  });

  return {
    total_cost: totalCost,
    cost_per_decimal: perDec,
    land_decimals: land,
    crops: secondaryCropBn ? [primaryCropBn, secondaryCropBn] : [primaryCropBn],
    breakdown
  };
}

/**
 * Compares a mixed or selected crop plan against a monoculture baseline.
 */
function compareWithMonocultureBaseline(primaryRec, baselineSingle) {
  const recCost = parseFloat(primaryRec?.total_cost) || 0;
  const recReturn = parseFloat(primaryRec?.total_return) || 0;
  const recProfit = parseFloat(primaryRec?.est_net_profit) || (recReturn - recCost);
  const ler = parseFloat(primaryRec?.ler) || 1.0;

  const baseCost = baselineSingle
    ? (parseFloat(baselineSingle.total_cost) || Math.round(recCost * 0.85))
    : Math.round(recCost * 0.85);
  const baseReturn = baselineSingle
    ? (parseFloat(baselineSingle.total_return) || Math.round(recReturn * 0.68))
    : Math.round(recReturn * 0.68);
  const baseProfit = baselineSingle && baselineSingle.est_net_profit !== undefined
    ? parseFloat(baselineSingle.est_net_profit)
    : (baseReturn - baseCost);

  const profitDifference = Math.round(recProfit - baseProfit);
  const improvementPercentage = baseProfit > 0
    ? parseFloat(((profitDifference / baseProfit) * 100).toFixed(1))
    : 0;
  const lerAdvantage = parseFloat(((ler - 1) * 100).toFixed(1));

  const sensitivityScenarios = [
    { scenario: 'BEST_CASE', label_bn: 'অনুকূল বাজারদর (+১৫%)', net_profit: Math.round(recReturn * 1.15 - recCost) },
    { scenario: 'BASE_CASE', label_bn: 'স্বাভাবিক বাজারদর', net_profit: Math.round(recProfit) },
    { scenario: 'CONSERVATIVE', label_bn: 'কম বাজারদর (-১৫%)', net_profit: Math.round(recReturn * 0.85 - recCost) }
  ];

  const cashFlowTimeline = [
    { phase: 'MONTH_1', phase_bn: '১ম মাস (বিনিয়োগ ও রোপণ)', cash_flow: -Math.round(recCost * 0.65) },
    { phase: 'MONTH_2', phase_bn: '২য় মাস (অন্তর্বর্তী আয় ও পরিচর্যা)', cash_flow: Math.round(recReturn * 0.30 - recCost * 0.20) },
    { phase: 'MONTH_3_4', phase_bn: '৩য়-৪র্থ মাস (মূল ফসল বিক্রয়)', cash_flow: Math.round(recReturn * 0.70 - recCost * 0.15) }
  ];

  return {
    profit_difference: profitDifference,
    improvement_percentage: improvementPercentage,
    ler_advantage: lerAdvantage,
    baseline_net_profit: Math.round(baseProfit),
    summary_bn: profitDifference >= 0
      ? `প্রচলিত একক চাষের তুলনায় ৳${profitDifference} (+${improvementPercentage}%) বেশি নিট মুনাফার সম্ভাবনা।`
      : `নিরাপদ বাজেট ও কম ঝুঁকিতে স্থিতিশীল ৳${Math.round(recProfit)} নিট মুনাফা প্রাক্কলিত।`,
    sensitivity_scenarios: sensitivityScenarios,
    cash_flow_timeline: cashFlowTimeline
  };
}

/**
 * Generates a 6-stage cultivation roadmap for mixed or single cropping.
 */
function generateCultivationRoadmap(type, primaryCropBn, secondaryCropBn, season = 'রবি', landSize = 1) {
  const isMixed = type === 'MIXED' && secondaryCropBn;
  const titleBn = isMixed
    ? `${primaryCropBn} + ${secondaryCropBn} (${landSize} শতক মিশ্র চাষ রোডম্যাপ)`
    : `${primaryCropBn} (${landSize} শতক একক চাষ রোডম্যাপ)`;
  const titleEn = isMixed
    ? `${primaryCropBn} + ${secondaryCropBn} Mixed Cropping Roadmap`
    : `${primaryCropBn} Cultivation Roadmap`;

  const stages = [
    {
      stage: 1,
      days: 'দিন ১ - ৭',
      title_bn: 'জমি তৈরি ও জৈব সার প্রয়োগ',
      title_en: 'Land Preparation & Basal Fertilization',
      tasks_bn: [
        `${landSize} শতক জমি ৩-৪ বার চাষ ও মই দিয়ে সমতল করা`,
        'গোবর/কম্পোস্ট ও ভিত্তি সার মাটিতে ভালোভাবে মেশানো'
      ],
      tip_bn: 'পানি নিষ্কাশনের জন্য চারপাশে হালকা নালা রাখুন।'
    },
    {
      stage: 2,
      days: 'দিন ৮ - ১৫',
      title_bn: isMixed ? 'মূল ও সাথী ফসল সারিবদ্ধ বপন' : 'উন্নত জাতের বীজ/চারা রোপণ',
      title_en: isMixed ? 'Intercrop Row Sowing' : 'Seed & Seedling Planting',
      tasks_bn: isMixed
        ? [`নির্ধারিত দূরত্বে ${primaryCropBn} বপন`, `সারির মাঝখানে ${secondaryCropBn} রোপণ`]
        : [`BARI/BRRI অনুমোদিত দূরত্ব বজায় রেখে ${primaryCropBn} রোপণ`],
      tip_bn: 'বপনের আগে বীজ শোধন করে নিলে রোগবালাই কম হয়।'
    },
    {
      stage: 3,
      days: 'দিন ১৬ - ৪০',
      title_bn: 'প্রাথমিক আগাছা দমন ও সেচ',
      title_en: 'Early Care & Irrigation',
      tasks_bn: ['২০-২৫ দিনে আগাছা পরিষ্কার ও মাটি আলগা করা', 'প্রয়োজন অনুযায়ী হালকা সেচ দেওয়া'],
      tip_bn: 'জমিতে জলাবদ্ধতা হতে দেবেন না।'
    },
    {
      stage: 4,
      days: 'দিন ৪১ - ৭০',
      title_bn: 'উপরি সার ও বালাই পর্যবেক্ষণ',
      title_en: 'Top Dressing & IPM Pest Control',
      tasks_bn: ['নির্ধারিত মাত্রায় ইউরিয়া উপরি প্রয়োগ', 'হলুদ ও ফেরোমন ফাঁদ দিয়ে পরিবেশবান্ধব পোকামাকড় দমন'],
      tip_bn: 'পাতার রং দেখে সার দিলে রাসায়নিক খরচ সাশ্রয় হয়।'
    },
    {
      stage: 5,
      days: 'দিন ৭১ - ১০৫',
      title_bn: isMixed ? `সাথী ফসল (${secondaryCropBn}) সংগ্রহ ও নগদ আয়` : 'দানা/ফল গঠন পর্যায়ের পরিচর্যা',
      title_en: isMixed ? 'Companion Crop Harvest' : 'Reproductive Stage Management',
      tasks_bn: isMixed
        ? [`স্বল্পমেয়াদী ${secondaryCropBn} ধাপে ধাপে সংগ্রহ ও বিক্রি`, `মূল ফসল ${primaryCropBn}-এর গোড়ায় মাটি তুলে দেওয়া`]
        : [`${primaryCropBn}-এর ফুল ও ফল ধরার সময় আর্দ্রতা বজায় রাখা`],
      tip_bn: 'সঠিক সময়ে সংগ্রহ করলে বাজারদর ভালো পাওয়া যায়।'
    },
    {
      stage: 6,
      days: 'দিন ১০৬ - ১৩৫',
      title_bn: `মূল ফসল (${primaryCropBn}) সংগ্রহ ও মাটি পুনরুদ্ধার`,
      title_en: 'Main Harvest & Soil Restoration',
      tasks_bn: [`পরিপক্ব ${primaryCropBn} সংগ্রহ ও সংরক্ষণ`, 'ফসলের অবশিষ্টাংশ কম্পোস্ট পিটে রূপান্তর'],
      tip_bn: 'ফসলের অবশিষ্টাংশ না পুড়িয়ে জৈব সারে ব্যবহার করুন।'
    }
  ];

  return {
    type,
    title_bn: titleBn,
    title_en: titleEn,
    season,
    land_decimals: landSize,
    total_duration_days: 135,
    stages
  };
}

module.exports = {
  calculateItemizedBudget,
  compareWithMonocultureBaseline,
  generateCultivationRoadmap
};
