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
    root_stratification_bn: 'শাকের অগভীর শিকড় আলুর কন্দ গঠনে কোনো প্রতিযোগিতা করে না।',
    canopy_synergy_bn: 'প্রথম ৩০ দিনে শাক মাটি ঢেকে রাখায় আগাছা দমন হয়।',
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
    nutrient_synergy_en: 'Biological nitrogen fixation by lentil improves mustard seed filling.',
    harvest_schedule_bn: 'সরিষা ৮০-৮৫ দিনে এবং মসুর ১০০-১০৫ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest mustard at 80-85 days and lentil at 100-105 days.',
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
    nutrient_synergy_en: 'Organic compost on raised beds boosts early vigor of both crops while repelling aphids.',
    harvest_schedule_bn: '৩০-৪৫ দিনে ধনেপাতা বিক্রি; ৮৫-১১০ দিনে টমেটো সংগ্রহ।',
    harvest_schedule_en: 'Sell coriander at 30-45 days; harvest ripe tomatoes at 85-110 days.',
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
    nutrient_synergy_en: 'Straw mulching preserves soil moisture and organic matter under filtered shade.',
    harvest_schedule_bn: 'করলা ৫৫-১১০ দিনে এবং হলুদ ২৩০-২৪০ দিনে উত্তোলন।',
    harvest_schedule_en: 'Pick bitter gourd at 55-110 days and lift mature turmeric at 230-240 days.',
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
    nutrient_synergy_en: 'Harvesting greens doubles as first weeding, saving labor and generating early cash.',
    harvest_schedule_bn: '২৫-৩০ দিনে শাক সংগ্রহ এবং ১২০ দিনে পাট কাটা।',
    harvest_schedule_en: 'Harvest amaranth at 25-30 days and cut jute stems at 120 days.',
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
    nutrient_synergy_en: 'Country bean vines fix atmospheric nitrogen while utilizing idle paddy bunds.',
    harvest_schedule_bn: 'সবজি ৬০-১১০ দিনে ও আমন ধান ১১৫-১৪০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest bund vegetables at 60-110 days and Aman paddy at 115-140 days.',
    cost_per_decimal: 370,
    revenue_per_decimal: 790,
    risk_level: 'কম (Low)',
    source: 'BRRI / DAE'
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
    root_stratification_bn: 'আলু/পেঁয়াজের অগভীর মূল উপরি স্তর ব্যবহার করে আর আখ গভীর স্তরে বাড়ে।',
    canopy_synergy_bn: 'আখের ধীর প্রাথমিক বৃদ্ধির সময় ফাঁকা জায়গা পূর্ণভাবে ব্যবহার হয়ে আগাছা কমায়।',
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
    id: 'maize_potato',
    name_bn: 'ভুট্টা + আলু উচ্চ-মুনাফা আন্তঃফসল',
    name_en: 'Maize + Potato High-Profit Intercropping',
    primary_crop_bn: 'ভুট্টা',
    secondary_crop_bn: 'আলু',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.48,
    land_advantage_percentage: 48,
    spacing_layout_bn: '৬০ সেমি আলুর ভেলির দুই সারির পরপর বা প্রতি ভেলিতে ৭৫ সেমি দূরত্বে ভুট্টা রোপণ।',
    spacing_layout_en: 'Maize planted at 75 cm row spacing paired alongside 60 cm raised potato ridges.',
    root_stratification_bn: 'আলুর টিউবার স্তর ও ভুট্টার গভীর শিকড় ভিন্ন গভীরতায় জল ও পুষ্টি শোষণ করে।',
    canopy_synergy_bn: 'আলু উত্তোলনের পর ভুট্টা পূর্ণ সূর্যালোক পেয়ে মোচা বড় হয়।',
    nutrient_synergy_bn: 'উভয় ফসলের সুষম পটাশ ও জৈব সার ব্যবস্থাপনায় সার ব্যবহার দক্ষতা বাড়ে।',
    nutrient_synergy_en: 'Shared potassium-rich basal dressing and ridge earthing benefit both tubers and maize stalks.',
    harvest_schedule_bn: 'আলু ৮৫-৯৫ দিনে এবং ভুট্টা ১৩৫-১৪৫ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest potato tubers at 85-95 days and dry maize cobs at 135-145 days.',
    cost_per_decimal: 1120,
    revenue_per_decimal: 2680,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'brinjal_radish_amaranth',
    name_bn: 'বেগুন + মুলা / লালশাক সাথী ফসল',
    name_en: 'Brinjal + Radish / Red Amaranth',
    primary_crop_bn: 'বেগুন',
    secondary_crop_bn: 'মুলা / লালশাক',
    seasons: ['রবি', 'খরিপ-১'],
    suitable_soils: ['দোআঁশ', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.39,
    land_advantage_percentage: 39,
    spacing_layout_bn: 'বেগুনের ৭৫x৬০ সেমি সারির ফাঁকা জায়গায় ১ সারি মুলা বা ছিটিয়ে লালশাক বপন।',
    spacing_layout_en: '1 row of quick-maturing radish or broadcast red amaranth between 75x60 cm brinjal rows.',
    root_stratification_bn: 'স্বল্পমেয়াদি মুলা ও লালশাক ৪০ দিনের মধ্যে উঠে যাওয়ায় বেগুনের মূলের ক্ষতি হয় না।',
    canopy_synergy_bn: 'বেগুনের চারা ছোট থাকা অবস্থায় সাথী ফসল মাটি ঢেকে আর্দ্রতা ধরে রাখে।',
    nutrient_synergy_bn: 'প্রাথমিক পরিচর্যা ও সেচের সাথেই বাড়তি শাক-সবজি উৎপাদন সম্ভব হয়।',
    nutrient_synergy_en: 'Short-cycle companion greens capture early irrigation and fertilizer with zero extra land.',
    harvest_schedule_bn: 'লালশাক ২৫-৩০ দিন, মুলা ৪০-৫০ দিন ও বেগুন ৭০-১৫০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest red amaranth in 25-30 days, radish in 40-50 days, and brinjal over 70-150 days.',
    cost_per_decimal: 740,
    revenue_per_decimal: 1720,
    risk_level: 'কম (Low)',
    source: 'BARI'
  },
  {
    id: 'chili_onion_garlic',
    name_bn: 'মরিচ + পেঁয়াজ / রসুন আন্তঃফসল',
    name_en: 'Chili + Onion / Garlic Intercropping',
    primary_crop_bn: 'মরিচ',
    secondary_crop_bn: 'পেঁয়াজ / রসুন',
    seasons: ['রবি', 'খরিপ-১'],
    suitable_soils: ['দোআঁশ', 'বেলে', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.41,
    land_advantage_percentage: 41,
    spacing_layout_bn: '১২০ সেমি চওড়া বেডে মরিচের (৫০x৪০ সেমি) সারির মাঝে ১৫x১০ সেমি দূরত্বে পেঁয়াজ/রসুন।',
    spacing_layout_en: 'On 120 cm raised beds, plant onion/garlic at 15x10 cm between 50x40 cm chili rows.',
    root_stratification_bn: 'পেঁয়াজ-রসুনের গুচ্ছমূল অগভীর আর মরিচের মূল মাঝারি-গভীর স্তরে ছড়ায়।',
    canopy_synergy_bn: 'পেঁয়াজ ও রসুনের সালফার গন্ধ মরিচের থ্রিপস ও মাকড় আক্রমণ প্রাকৃতিকভাবে কমায়।',
    nutrient_synergy_bn: 'বেডের খড় মালচ ও জৈব সার মসলা জাতীয় উভয় ফসলের গুণমান বাড়ায়।',
    nutrient_synergy_en: 'Pungent allium volatiles deter chili thrips and mites while optimizing bed nutrition.',
    harvest_schedule_bn: 'পেঁয়াজ/রসুন ৯৫-১১০ দিনে ও মরিচ ৮৫-১৬০ দিনে ধাপে ধাপে সংগ্রহ।',
    harvest_schedule_en: 'Pull onion/garlic bulbs at 95-110 days; pick green and red chilies from 85-160 days.',
    cost_per_decimal: 890,
    revenue_per_decimal: 2120,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'wheat_chickpea',
    name_bn: 'গম + ছোলা / মসুর মিশ্র চাষ',
    name_en: 'Wheat + Chickpea / Lentil Mixed Cropping',
    primary_crop_bn: 'গম',
    secondary_crop_bn: 'ছোলা / মসুর',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'পলি', 'এঁটেল'],
    water_need: 'স্বল্প',
    ler: 1.33,
    land_advantage_percentage: 33,
    spacing_layout_bn: 'গমের ৪ সারির পরপর ২ সারি ছোলা বা মসুর (২০ সেমি সারি দূরত্বে) বপন।',
    spacing_layout_en: 'Alternate 4 rows of wheat with 2 rows of chickpea or lentil at 20 cm row spacing.',
    root_stratification_bn: 'গমের আঁশালো মূল উপরের স্তরে এবং ছোলার প্রধান মূল গভীর স্তরের রস ব্যবহার করে।',
    canopy_synergy_bn: 'বিভিন্ন উচ্চতার ছাউনি সূর্যালোক ধারণ বাড়ায় ও শুষ্ক অঞ্চলে ফলন ঝুঁকি কমায়।',
    nutrient_synergy_bn: 'ছোলা/মসুর শিকড়ের নডিউলে নাইট্রোজেন জমিয়ে গমের প্রোটিন ও ফলন বাড়ায়।',
    nutrient_synergy_en: 'Legume root nodulation supplies biological nitrogen to adjacent wheat rows in low-input soils.',
    harvest_schedule_bn: 'গম ও ছোলা/মসুর ১১০-১২০ দিনের মধ্যে সংগ্রহ।',
    harvest_schedule_en: 'Harvest both wheat and pulse crops within 110-120 days.',
    cost_per_decimal: 340,
    revenue_per_decimal: 820,
    risk_level: 'কম (Low)',
    source: 'BARI'
  },
  {
    id: 'boro_dyke_pumpkin_okra',
    name_bn: 'বোরো ধান + আইলে মিষ্টিকুমড়া / ঢেঁড়স',
    name_en: 'Boro Rice + Bund Pumpkin / Okra',
    primary_crop_bn: 'বোরো ধান',
    secondary_crop_bn: 'মিষ্টিকুমড়া / ঢেঁড়স',
    seasons: ['রবি'],
    suitable_soils: ['এঁটেল', 'দোআঁশ', 'পলি'],
    water_need: 'উচ্চ',
    ler: 1.32,
    land_advantage_percentage: 32,
    spacing_layout_bn: 'মূল জমিতে বোরো ধান এবং ৬০-৭৫ সেমি প্রশস্ত আইলে ২ মিটার দূরে মিষ্টিকুমড়া ও ৬০ সেমি দূরে ঢেঁড়স।',
    spacing_layout_en: 'Boro rice in main paddy with pumpkin (2 m) and okra (60 cm) planted along raised 60-75 cm bunds.',
    root_stratification_bn: 'উঁচু আইল ও জলাবদ্ধ ধানি জমির শিকড় অঞ্চল সম্পূর্ণ পৃথক।',
    canopy_synergy_bn: 'আইলের সবজি ধানের বৃদ্ধিতে ছায়া দেয় না এবং পরাগায়নকারী পোকা আকর্ষণ করে।',
    nutrient_synergy_bn: 'ধানের জমির সেচের পরোক্ষ আর্দ্রতায় আইলের সবজিতে বাড়তি সেচ কম লাগে।',
    nutrient_synergy_en: 'Seepage moisture from paddy irrigation sustains bund vegetables with minimal extra water.',
    harvest_schedule_bn: 'ঢেঁড়স ও মিষ্টিকুমড়া ৬০-১১৫ দিনে এবং বোরো ধান ১৩৫-১৫০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Pick okra & pumpkin at 60-115 days; harvest Boro paddy at 135-150 days.',
    cost_per_decimal: 560,
    revenue_per_decimal: 1180,
    risk_level: 'কম (Low)',
    source: 'BRRI / DAE'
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
    root_stratification_bn: 'কলার বিস্তৃত মূল ও আদা/হলুদের উপরিভাগের রাইজোম স্তর পরস্পরের পরিপূরক।',
    canopy_synergy_bn: 'কলা পাতার আংশিক ছায়ায় আদা ও হলুদ পাতার ঝলসানো রোগ থেকে রক্ষা পায়।',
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
    id: 'papaya_chili_spinach',
    name_bn: 'পেঁপে + মরিচ / পালংশাক আন্তঃফসল',
    name_en: 'Papaya + Chili / Spinach Intercropping',
    primary_crop_bn: 'পেঁপে',
    secondary_crop_bn: 'মরিচ / পালংশাক',
    seasons: ['খরিপ-১', 'রবি'],
    suitable_soils: ['দোআঁশ', 'বেলে'],
    water_need: 'মাঝারি',
    ler: 1.46,
    land_advantage_percentage: 46,
    spacing_layout_bn: '২ মি. x ২ মি. দূরত্বে পেঁপে চারার সারির মাঝে ৬০x৪৫ সেমি মরিচ ও ফাঁকে পালংশাক বপন।',
    spacing_layout_en: 'Papaya at 2 m x 2 m intercropped with 60x45 cm chili rows and short-cycle spinach.',
    root_stratification_bn: 'পেঁপের কেন্দ্রীভূত মূল এবং শাক-মরিচের অগভীর মূল মাটির আলাদা স্তর ব্যবহার করে।',
    canopy_synergy_bn: 'পেঁপে ফল ধরা পর্যন্ত প্রথম ৫-৬ মাসে শাক ও মরিচ থেকে নিয়মিত নগদ আয় আসে।',
    nutrient_synergy_bn: 'নিয়মিত আগাছা পরিষ্কার ও মালচিং পেঁপে গাছের কাণ্ডপচা রোগ ঝুঁকি কমায়।',
    nutrient_synergy_en: 'Ground cover suppresses weeds while continuous greens/chili harvests finance papaya care.',
    harvest_schedule_bn: 'পালংশাক ৩০ দিনে, মরিচ ৭৫-১৫০ দিনে ও পেঁপে ৬-১২ মাসে সংগ্রহ।',
    harvest_schedule_en: 'Harvest spinach at 30 days, chilies at 75-150 days, and papaya from month 6-12.',
    cost_per_decimal: 960,
    revenue_per_decimal: 2380,
    risk_level: 'মাঝারি (Medium)',
    source: 'BARI'
  },
  {
    id: 'cauliflower_radish_coriander',
    name_bn: 'ফুলকপি / বাঁধাকপি + মুলা / ধনেপাতা',
    name_en: 'Cole Crops + Radish / Coriander',
    primary_crop_bn: 'ফুলকপি / বাঁধাকপি',
    secondary_crop_bn: 'মুলা / ধনেপাতা',
    seasons: ['রবি'],
    suitable_soils: ['দোআঁশ', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.37,
    land_advantage_percentage: 37,
    spacing_layout_bn: 'কপির ৬০x৪৫ সেমি সারির মাঝখানে দ্রুতবর্ধনশীল মুলা অথবা বেডের কিনারায় ধনেপাতা বপন।',
    spacing_layout_en: 'Fast-growing radish or coriander seeded along the edges of 60x45 cm cole crop beds.',
    root_stratification_bn: 'ধনেপাতা ও মুলার শিকড় কপির পাতা ছড়ানোর আগেই পরিপক্ক হয়ে জমি খালি করে।',
    canopy_synergy_bn: 'ধনেপাতার তীব্র ঘ্রাণ কপির ডায়মন্ডব্যাক মথ ও জাব পোকার আক্রমণ হ্রাস করে।',
    nutrient_synergy_bn: 'একই সেচ ও জৈব সারে দুই পর্যায়ের সবজি থেকে দ্রুত পুঁজি ফেরত আসে।',
    nutrient_synergy_en: 'Coriander scent deters cole pests while early harvest returns working capital quickly.',
    harvest_schedule_bn: 'ধনেপাতা ৩০-৪০ দিন, মুলা ৪০-৪৫ দিন ও ফুলকপি/বাঁধাকপি ৬৫-৮৫ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Harvest coriander in 30-40 days, radish in 40-45 days, and cauliflower/cabbage in 65-85 days.',
    cost_per_decimal: 780,
    revenue_per_decimal: 1840,
    risk_level: 'কম (Low)',
    source: 'BARI'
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
    ler: 1.30,
    land_advantage_percentage: 30,
    spacing_layout_bn: 'উঁচু ও মাঝারি-উঁচু জমিতে বোনা আউশ ধানের ৩ সারির পর ১ সারি মুগডাল বা তিল বপন।',
    spacing_layout_en: 'Direct-seeded Aus rice in 3 rows alternated with 1 row of mungbean or sesame on upland soils.',
    root_stratification_bn: 'তিল ও মুগডালের প্রধান মূল খরা-সহনশীল হওয়ায় বৃষ্টি-নির্ভর মৌসুমে ঝুঁকি কমায়।',
    canopy_synergy_bn: 'আংশিক খরা বা অনিয়মিত বৃষ্টিতেও তিল ও মুগ নিশ্চিত ফলন দেয়।',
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
    id: 'bottlegourd_taro_malabar',
    name_bn: 'লাউ (মাচা) + মুখীকচু / পুঁইশাক',
    name_en: 'Bottle Gourd Trellis + Taro / Malabar Spinach',
    primary_crop_bn: 'লাউ',
    secondary_crop_bn: 'মুখীকচু / পুঁইশাক',
    seasons: ['খরিপ-১', 'খরিপ-২'],
    suitable_soils: ['এঁটেল', 'দোআঁশ', 'পলি'],
    water_need: 'মাঝারি',
    ler: 1.49,
    land_advantage_percentage: 49,
    spacing_layout_bn: 'উপরে ১.৮ মিটার মাচায় লাউ এবং নিচের ছায়ায় ৪৫x৩০ সেমি দূরত্বে মুখীকচু বা পুঁইশাক।',
    spacing_layout_en: 'Overhead 1.8 m bottle gourd trellis shading understory taro or Malabar spinach at 45x30 cm.',
    root_stratification_bn: 'মাদায় লাউয়ের মূল এবং সমতল বেডে কচুর কন্দ আলাদা স্তরে বৃদ্ধি পায়।',
    canopy_synergy_bn: 'লাউ মাচার আংশিক ছায়া ও আর্দ্রতায় নিচে পুঁইশাক ও মুখীকচু সতেজ থাকে।',
    nutrient_synergy_bn: 'বর্ষাকালীন জৈব সার ও পচা লতাপাতা উভয় স্তরের ফসলে সমান কাজে আসে।',
    nutrient_synergy_en: 'Two-tier vertical canopy captures monsoon light while understory taro stabilizes bed soil.',
    harvest_schedule_bn: 'পুঁইশাক ৪৫-১১০ দিন, লাউ ৬৫-১২৫ দিন ও মুখীকচু ১৮০-২০০ দিনে সংগ্রহ।',
    harvest_schedule_en: 'Pick Malabar spinach in 45-110 days, bottle gourd in 65-125 days, and taro corms in 180-200 days.',
    cost_per_decimal: 690,
    revenue_per_decimal: 1660,
    risk_level: 'কম (Low)',
    source: 'DAE / BARI'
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
    root_stratification_bn: 'উভয় ফসল আমন কাটার পর জমির অবশিষ্ট রসেই স্বল্প খরচে বেড়ে ওঠে।',
    canopy_synergy_bn: 'সরিষার ডালপালা মটরশুঁটিকে দাঁড়িয়ে থাকতে সহায়তা করে এবং মৌমাছি পরাগায়ন বাড়ায়।',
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

const MIXED_CROPPING_DATABASE = RAW_MIXED_MODELS.map((m) => ({
  ...m,
  net_profit_per_decimal: (m.revenue_per_decimal || 0) - (m.cost_per_decimal || 0),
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
