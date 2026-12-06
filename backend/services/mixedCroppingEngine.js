/**
 * Mixed Cropping & Alternative Single-Crop Decision Engine (BARI/BRRI/DAE grounded).
 */

const { generateCultivationRoadmap } = require('./profitAndRoadmapEngine');

function normalizeSeasonLocal(season) {
  const s = String(season || '').trim().toLowerCase();
  if (s.includes('rabi') || s.includes('রবি') || s.includes('winter')) return 'রবি';
  if (s.includes('kharif-1') || s.includes('খরিপ-১') || s.includes('summer')) return 'খরিপ-১';
  if (s.includes('kharif-2') || s.includes('খরিপ-২') || s.includes('monsoon')) return 'খরিপ-২';
  return 'রবি';
}

const RAW_MIXED_MODELS = [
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
    root_stratification_bn: 'ভুট্টার গভীর মূল ও বরবটির অগভীর মূল ভিন্ন স্তর থেকে পুষ্টি গ্রহণ করে।',
    canopy_synergy_bn: 'উঁচু ভুট্টার নিচে বরবটি আংশিক ছায়া ও অনুকূল আর্দ্রতা পায়।',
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
    secondary_crop_bn: 'লালশাক',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.38,
    land_advantage_percentage: 38,
    spacing_layout_bn: 'আলুর ৬০ সেমি ভেলির ঢালে দ্রুতবর্ধনশীল লালশাক/পালং বপন।',
    spacing_layout_en: 'Leafy greens sown along the slopes of 60 cm potato ridges.',
    root_stratification_bn: 'শাকের অগভীর শিকড় আলুর কন্দ গঠনে কোনো প্রতিযোগিতা করে না।',
    canopy_synergy_bn: 'প্রথম ৩০ দিনে শাক মাটি ঢেকে রাখায় আগাছা দমন হয়।',
    nutrient_synergy_bn: 'মাটির উপরিভাগের অবশিষ্ট নাইট্রোজেন শাক দ্রুত কাজে লাগায়।',
    harvest_schedule_bn: '২৫-৩৫ দিনে শাক বিক্রি করে নগদ আয়; ৯০ দিনে আলু উত্তোলন।',
    cost_per_decimal: 980,
    revenue_per_decimal: 2150,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'mustard_lentil',
    name_bn: 'মসুর ডাল + সরিষা মিশ্র চাষ',
    name_en: 'Lentil + Mustard Mixed Cropping',
    primary_crop_bn: 'মসুর ডাল',
    secondary_crop_bn: 'সরিষা',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'পলি', 'বেলে'],
    water_need: 'স্বল্প',
    ler: 1.31,
    land_advantage_percentage: 31,
    spacing_layout_bn: 'মসুরের ৬ সারির পর ২ সারি সরিষা (৩০ সেমি সারি দূরত্ব)।',
    spacing_layout_en: '2 rows of Mustard after every 6 rows of Lentil (30 cm spacing).',
    root_stratification_bn: 'মসুর ও সরিষার শিকড়ের গভীরতা ভিন্ন হওয়ায় স্বল্প সেচেও ভালো ফলন হয়।',
    canopy_synergy_bn: 'সরিষা বায়ুপ্রবাহ ও মৌমাছি আকর্ষণে সহায়তা করে।',
    nutrient_synergy_bn: 'মসুরের জৈব নাইট্রোজেন সংবন্ধন সরিষার দানা পুষ্ট করে।',
    harvest_schedule_bn: 'সরিষা ৮০-৮৫ দিনে এবং মসুর ১০০-১০৫ দিনে সংগ্রহ।',
    cost_per_decimal: 260,
    revenue_per_decimal: 640,
    risk_level: 'কম (Low)',
    source: 'BARI'
  },
  {
    id: 'tomato_coriander',
    name_bn: 'টমেটো + ধনেপাতা আন্তঃফসল',
    name_en: 'Tomato + Coriander Intercropping',
    primary_crop_bn: 'টমেটো',
    secondary_crop_bn: 'ধনেপাতা',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.36,
    land_advantage_percentage: 36,
    spacing_layout_bn: 'টমেটোর ৬০x৫০ সেমি সারির ফাঁকা স্থানে ধনেপাতা বপন।',
    spacing_layout_en: 'Coriander sown in inter-row spaces of 60x50 cm Tomato plots.',
    root_stratification_bn: 'ধনেপাতার অগভীর মূল টমেটোর গভীরে প্রসারিত মূলের সাথে সংঘর্ষ করে না।',
    canopy_synergy_bn: 'ধনেপাতার গন্ধ টমেটোর সাদা মাছি ও জাব পোকা দূরে রাখে।',
    nutrient_synergy_bn: 'বেডের জৈব সার উভয় ফসলের প্রাথমিক বৃদ্ধি ত্বরান্বিত করে।',
    harvest_schedule_bn: '৩০-৪৫ দিনে ধনেপাতা বিক্রি; ৮৫-১১০ দিনে টমেটো সংগ্রহ।',
    cost_per_decimal: 850,
    revenue_per_decimal: 1980,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI / DAE'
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
    root_stratification_bn: 'উপরি ও নিম্ন স্তরের দুই ফসলের পুষ্টি চাহিদার সময় ভিন্ন।',
    canopy_synergy_bn: 'মাচার আংশিক ছায়ায় হলুদের পাতা ঝলসানো কমে ও ফলন ২৫% বাড়ে।',
    nutrient_synergy_bn: 'খড়ের মালচিং মাটির আর্দ্রতা ও জৈব গুণাগুণ ধরে রাখে।',
    harvest_schedule_bn: 'করলা ৫৫-১১০ দিনে এবং হলুদ ২৩০-২৪০ দিনে উত্তোলন।',
    cost_per_decimal: 760,
    revenue_per_decimal: 1780,
    risk_level: 'কম (Low)',
    source: 'DAE / BARI'
  },
  {
    id: 'jute_amaranth',
    name_bn: 'পাট + লালশাক / পাটশাক সাথী চাষ',
    name_en: 'Jute + Early Amaranth Companion',
    primary_crop_bn: 'পাট',
    secondary_crop_bn: 'লালশাক',
    seasons: ['খরিপ-১'],
    suitable_soils: ['পলি', 'দোআঁশ'],
    water_need: 'মাঝারি',
    ler: 1.29,
    land_advantage_percentage: 29,
    spacing_layout_bn: 'পাটের ৩০ সেমি সারির ফাঁকে আগাম লালশাক বপন।',
    spacing_layout_en: 'Fast-growing red amaranth sown between 30 cm Jute rows.',
    root_stratification_bn: 'লালশাক ২৫ দিনে উঠে যাওয়ায় পাটের মূল বৃদ্ধিতে কোনো বাধা থাকে না।',
    canopy_synergy_bn: 'খালি জমির প্রথম ৩ সপ্তাহের সূর্যালোক পূর্ণ ব্যবহার হয়।',
    nutrient_synergy_bn: 'প্রাথমিক নিড়ানির সাথে শাক তোলা হয়ে যাওয়ায় শ্রমিক ব্যয় বাঁচে।',
    harvest_schedule_bn: '২৫-৩০ দিনে শাক সংগ্রহ এবং ১২০ দিনে পাট কাটা।',
    cost_per_decimal: 410,
    revenue_per_decimal: 890,
    risk_level: 'কম (Low)',
    source: 'BJRI'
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
    root_stratification_bn: 'আইল ও মূল জমির পানি ও পুষ্টি স্তর সম্পূর্ণ আলাদা।',
    canopy_synergy_bn: 'আইলের সবজি জমির ছায়া নষ্ট না করে বাড়তি আয় দেয়।',
    nutrient_synergy_bn: 'শিম গাছ বাতাস থেকে নাইট্রোজেন মাটিতে যোগ করে।',
    harvest_schedule_bn: 'সবজি ৬০-১১০ দিনে ও আমন ধান ১১৫-১৪০ দিনে সংগ্রহ।',
    cost_per_decimal: 370,
    revenue_per_decimal: 790,
    risk_level: 'কম (Low)',
    source: 'BRRI / DAE'
  }
];

const MIXED_CROPPING_DATABASE = RAW_MIXED_MODELS.map((m) => ({
  ...m,
  cultivation_roadmap: generateCultivationRoadmap('MIXED', m.primary_crop_bn, m.secondary_crop_bn, m.seasons[0], 50)
}));

function computeAffordability(totalCost, budget) {
  if (!budget || budget <= 0) return { status: 'AFFORDABLE', gap: 0 };
  if (totalCost <= budget) return { status: 'AFFORDABLE', gap: 0 };
  if (totalCost <= budget * 1.15) return { status: 'NEAR_BUDGET', gap: Math.round(totalCost - budget) };
  return { status: 'OVER_BUDGET', gap: Math.round(totalCost - budget) };
}

/**
 * Evaluates and ranks mixed cropping models for a farmer profile and land size.
 */
function evaluateMixedCropping(farmer = {}, landSize = 1) {
  const land = Math.max(0.5, parseFloat(landSize) || 1);
  const season = normalizeSeasonLocal(farmer.season);
  const soil = String(farmer.soil_type || 'দোআঁশ');
  const budget = parseFloat(farmer.budget) || 0;

  return MIXED_CROPPING_DATABASE.map((combo) => {
    const totalCost = Math.round(combo.cost_per_decimal * land);
    const totalReturn = Math.round(combo.revenue_per_decimal * land);
    const netProfit = totalReturn - totalCost;
    const roi = totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0;
    const aff = computeAffordability(totalCost, budget);

    const seasonMatch = combo.seasons.includes(season);
    const soilMatch = combo.suitable_soils.some((s) => soil.includes(s) || s.includes(soil));

    let score = 48;
    if (seasonMatch) score += 28;
    if (soilMatch) score += 14;
    if (aff.status === 'AFFORDABLE') score += 8;
    else if (aff.status === 'OVER_BUDGET') score -= 18;
    score = Math.min(98, Math.max(30, score));

    return {
      ...combo,
      season_match: seasonMatch,
      soil_match: soilMatch,
      total_cost: totalCost,
      total_return: totalReturn,
      est_net_profit: netProfit,
      roi_percentage: roi,
      affordability_status: aff.status,
      budget_gap: aff.gap,
      suitability_score: score,
      cultivation_roadmap: generateCultivationRoadmap('MIXED', combo.primary_crop_bn, combo.secondary_crop_bn, season, land)
    };
  }).sort((a, b) => {
    if (a.season_match !== b.season_match) return a.season_match ? -1 : 1;
    if (b.suitability_score !== a.suitability_score) return b.suitability_score - a.suitability_score;
    return b.est_net_profit - a.est_net_profit;
  });
}

/**
 * Evaluates and ranks single-crop alternatives for fair comparison against mixed cropping.
 */
function evaluateAlternativeSingleCrops(sourceCrops = [], farmer = {}, landSize = 1) {
  const land = Math.max(0.5, parseFloat(landSize) || 1);
  const season = normalizeSeasonLocal(farmer.season);
  const soil = String(farmer.soil_type || 'দোআঁশ');
  const budget = parseFloat(farmer.budget) || 0;

  return sourceCrops.map((crop) => {
    const costPerDec = parseFloat(crop.avg_cost_per_decimal) || 350;
    const revPerDec = parseFloat(crop.avg_revenue_per_decimal) || 600;
    const totalCost = Math.round(costPerDec * land);
    const totalReturn = Math.round(revPerDec * land);
    const netProfit = totalReturn - totalCost;
    const roi = totalCost > 0 ? Math.round((netProfit / totalCost) * 100) : 0;
    const aff = computeAffordability(totalCost, budget);

    const cropSeason = normalizeSeasonLocal(crop.season);
    const seasonMatch = cropSeason === season;
    const soilStr = String(crop.recommended_soil || 'দোআঁশ');
    const soilMatch = soilStr.includes(soil);

    let score = 45;
    if (seasonMatch) score += 28;
    if (soilMatch) score += 15;
    if (aff.status === 'AFFORDABLE') score += 8;
    else if (aff.status === 'OVER_BUDGET') score -= 18;
    score = Math.min(96, Math.max(30, score));

    return {
      crop_id: crop.crop_id,
      crop_name: crop.crop_name,
      bengali_name: crop.bengali_name || crop.crop_name,
      season: cropSeason,
      cost_per_decimal: costPerDec,
      revenue_per_decimal: revPerDec,
      total_cost: totalCost,
      total_return: totalReturn,
      est_net_profit: netProfit,
      roi_percentage: roi,
      affordability_status: aff.status,
      budget_gap: aff.gap,
      season_match: seasonMatch,
      soil_match: soilMatch,
      suitability_score: score
    };
  }).sort((a, b) => {
    if (a.season_match !== b.season_match) return a.season_match ? -1 : 1;
    if (b.suitability_score !== a.suitability_score) return b.suitability_score - a.suitability_score;
    return b.est_net_profit - a.est_net_profit;
  });
}

module.exports = {
  MIXED_CROPPING_DATABASE,
  evaluateMixedCropping,
  evaluateAlternativeSingleCrops
};
