/**
 * agroWish Backend - Farmer Resource Inventory & Farming Goals API
 * SRS Reference:
 * - Section 5: FR-05 (Budget & Farming Goals), FR-06 (Existing Resource Inventory),
 *              FR-07 (Input Validation), FR-11 (Resource-Based Planning), FR-27 (Data Isolation)
 */

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { CROP_DATABASE } = require('../services/recommendationEngine');
const { calculateResourceNutrientEquivalents } = require('../utils/resourceCalculator');

router.use(authenticateToken);

const VALID_RESOURCE_TYPES = ['pond', 'livestock', 'poultry', 'crop_residue', 'organic_material', 'water'];
const VALID_RISK_PREFS = ['LOW', 'MEDIUM', 'HIGH'];

const RESOURCE_TYPE_TO_LEGACY_KEY = {
  pond: 'fisheries',
  livestock: 'dairy',
  poultry: 'poultry',
  crop_residue: 'crop_residues',
  organic_material: 'compost'
};

/**
 * Ensures the authenticated farmer has a farmer_profiles row and returns its profile_id
 */
async function ensureFarmerProfile(userId) {
  const [rows] = await pool.execute(
    'SELECT profile_id, has_pond, pond_size, existing_resources FROM farmer_profiles WHERE user_id = ? LIMIT 1',
    [userId]
  );
  if (rows.length > 0) return rows[0];

  const [ins] = await pool.execute(
    'INSERT INTO farmer_profiles (user_id) VALUES (?)',
    [userId]
  );
  return {
    profile_id: ins.insertId,
    has_pond: 0,
    pond_size: 0,
    existing_resources: null
  };
}

/**
 * Synchronizes `resources` table changes back to `farmer_profiles.existing_resources` and pond flags
 * so legacy endpoints remain 100% consistent.
 */
async function syncResourcesToProfile(userId) {
  try {
    const [resRows] = await pool.execute(
      'SELECT resource_type, quantity FROM resources WHERE user_id = ?',
      [userId]
    );
    const [profRows] = await pool.execute(
      'SELECT existing_resources, has_pond, pond_size FROM farmer_profiles WHERE user_id = ? LIMIT 1',
      [userId]
    );
    if (profRows.length === 0) return;

    let legacyList = [];
    if (profRows[0].existing_resources) {
      try {
        legacyList = typeof profRows[0].existing_resources === 'string'
          ? JSON.parse(profRows[0].existing_resources)
          : profRows[0].existing_resources;
        if (!Array.isArray(legacyList)) legacyList = [];
      } catch {
        legacyList = [];
      }
    }

    const mappedSet = new Set(legacyList);
    let pondTotal = 0;
    let hasPondRow = false;

    for (const r of resRows) {
      if (r.resource_type === 'pond') {
        hasPondRow = true;
        pondTotal += parseFloat(r.quantity) || 0;
      }
      const key = RESOURCE_TYPE_TO_LEGACY_KEY[r.resource_type];
      if (key) mappedSet.add(key);
    }

    const nextHasPond = hasPondRow ? 1 : profRows[0].has_pond;
    const nextPondSize = hasPondRow ? pondTotal : profRows[0].pond_size;

    await pool.execute(
      'UPDATE farmer_profiles SET has_pond = ?, pond_size = ?, existing_resources = ? WHERE user_id = ?',
      [nextHasPond ? 1 : 0, nextPondSize || 0, JSON.stringify([...mappedSet]), userId]
    );
  } catch (err) {
    console.warn('[syncResourcesToProfile Warning]', err.message);
  }
}

/**
 * GET /api/resources
 * FR-05, FR-06, FR-27: Fetch authenticated farmer's recorded resources & farming goals
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;

    const [resources] = await pool.execute(
      `SELECT resource_id, profile_id, user_id, resource_name, resource_type, quantity, unit, notes, created_at, updated_at
       FROM resources
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId]
    );

    const [profileRows] = await pool.execute(
      `SELECT profile_id, budget, farming_goal, risk_preference, season, land_size, district, upazila, soil_type, water_availability, has_pond, pond_size
       FROM farmer_profiles
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );

    const profile = profileRows[0] || null;

    return res.status(200).json({
      success: true,
      count: resources.length,
      resources: resources.map((r) => ({
        ...r,
        quantity: parseFloat(r.quantity)
      })),
      goals: profile ? {
        budget: profile.budget !== null ? parseFloat(profile.budget) : 0,
        farming_goal: profile.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
        risk_preference: profile.risk_preference || 'MEDIUM',
        season: profile.season || 'রবি',
        land_size: profile.land_size !== null ? parseFloat(profile.land_size) : 0
      } : {
        budget: 0,
        farming_goal: 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
        risk_preference: 'MEDIUM',
        season: 'রবি',
        land_size: 0
      }
    });
  } catch (error) {
    console.error('[GET /api/resources Error]', error);
    return res.status(500).json({
      success: false,
      message: 'খামারের সম্পদ তালিকা লোড করতে সমস্যা হয়েছে।'
    });
  }
});

/**
 * POST /api/resources
 * FR-06, FR-07, FR-27: Add a new farm resource (pond, livestock, poultry, crop_residue, organic_material, water)
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const { resource_name, resource_type, quantity, unit, notes } = req.body;

    if (!resource_name || typeof resource_name !== 'string' || resource_name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'সম্পদের সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)।'
      });
    }

    if (!resource_type || !VALID_RESOURCE_TYPES.includes(resource_type.trim())) {
      return res.status(400).json({
        success: false,
        message: `সঠিক সম্পদের ধরন নির্বাচন করুন (${VALID_RESOURCE_TYPES.join(', ')})।`
      });
    }

    const numQty = parseFloat(quantity);
    if (quantity === undefined || quantity === null || quantity === '' || isNaN(numQty) || numQty <= 0) {
      return res.status(400).json({
        success: false,
        message: 'সম্পদের পরিমাণ শূন্যের বেশি সংখ্যা হতে হবে।'
      });
    }

    if (!unit || typeof unit !== 'string' || !unit.trim()) {
      return res.status(400).json({
        success: false,
        message: 'সম্পদের একক উল্লেখ করুন (যেমন: শতক, টি, কেজি)।'
      });
    }

    const profile = await ensureFarmerProfile(userId);

    const [insertResult] = await pool.execute(
      `INSERT INTO resources (profile_id, user_id, resource_name, resource_type, quantity, unit, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        profile.profile_id,
        userId,
        resource_name.trim().slice(0, 120),
        resource_type.trim(),
        numQty,
        unit.trim().slice(0, 40),
        notes ? String(notes).trim().slice(0, 255) : null
      ]
    );

    await syncResourcesToProfile(userId);

    const [rows] = await pool.execute(
      'SELECT * FROM resources WHERE resource_id = ? LIMIT 1',
      [insertResult.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'নতুন খামার সম্পদ সফলভাবে যুক্ত হয়েছে!',
      resource: {
        ...rows[0],
        quantity: parseFloat(rows[0].quantity)
      }
    });
  } catch (error) {
    console.error('[POST /api/resources Error]', error);
    return res.status(500).json({
      success: false,
      message: 'খামারের সম্পদ সংরক্ষণ করতে সার্ভারে ত্রুটি হয়েছে।'
    });
  }
});

/**
 * PUT /api/resources/goals & POST /api/resources/goals
 * FR-05, FR-07, FR-11: Update farming budget, goal, and risk preference
 */
async function updateGoalsHandler(req, res) {
  try {
    const userId = req.user.id || req.user.user_id;
    const { budget, farming_goal, risk_preference } = req.body;

    const numBudget = parseFloat(budget);
    if (budget === undefined || budget === null || budget === '' || isNaN(numBudget) || numBudget < 0) {
      return res.status(400).json({
        success: false,
        message: 'বাজেট সঠিকভাবে লিখুন (কমপক্ষে ০ টাকা)।'
      });
    }

    const cleanGoal = farming_goal && typeof farming_goal === 'string' && farming_goal.trim()
      ? farming_goal.trim().slice(0, 120)
      : 'সুষম মুনাফা ও খাদ্য নিরাপত্তা';

    const cleanRisk = risk_preference && VALID_RISK_PREFS.includes(String(risk_preference).toUpperCase())
      ? String(risk_preference).toUpperCase()
      : 'MEDIUM';

    await ensureFarmerProfile(userId);

    await pool.execute(
      `UPDATE farmer_profiles
       SET budget = ?, farming_goal = ?, risk_preference = ?
       WHERE user_id = ?`,
      [numBudget, cleanGoal, cleanRisk, userId]
    );

    return res.status(200).json({
      success: true,
      message: 'চাষাবাদের লক্ষ্য ও বাজেট সফলভাবে হালনাগাদ হয়েছে!',
      goals: {
        budget: numBudget,
        farming_goal: cleanGoal,
        risk_preference: cleanRisk
      }
    });
  } catch (error) {
    console.error('[PUT /api/resources/goals Error]', error);
    return res.status(500).json({
      success: false,
      message: 'লক্ষ্য ও বাজেট সংরক্ষণ করতে সমস্যা হয়েছে।'
    });
  }
}

router.put('/goals', updateGoalsHandler);
router.post('/goals', updateGoalsHandler);

/**
 * Bilingual quick-preview guides for all 6 farm resource types
 */
const RESOURCE_TYPE_GUIDES = {
  pond: {
    label_bn: 'পুকুর / জলাশয় (Pond)',
    label_en: 'Pond / Waterbody',
    quick_examples_bn: ['মিশ্র মাছ চাষ (রুই, কাতলা, তেলাপিয়া)', 'পুকুরপাড়ে লাউ, শিম, পেঁপে ও কলা', 'মাছ ও হাঁস/পোল্ট্রি সমন্বিত চাষ'],
    quick_examples_en: ['Mixed fish culture (Rui, Catla, Tilapia)', 'Pond-dyke bottle gourd, bean, papaya & banana', 'Integrated fish-duck/poultry farming']
  },
  livestock: {
    label_bn: 'গবাদিপশু - গরু/মহিষ/ছাগল (Livestock)',
    label_en: 'Livestock (Cattle / Buffalo / Goat)',
    quick_examples_bn: ['গোবর থেকে কেঁচো সার (ভার্মিকম্পোস্ট)', 'উন্নত গো-খাদ্য ঘাস (নেপিয়ার পাংচং, সাইলেজ ভুট্টা)', 'জৈব সার-ভিত্তিক আলু, টমেটো ও বেগুন', 'বায়োগ্যাস ও বায়ো-স্লারি সার'],
    quick_examples_en: ['Vermicompost & organic manure from cow dung', 'High-yield fodder grass (Napier Pakchong, maize silage)', 'Organic-fertilized potato, tomato & brinjal', 'Biogas & bio-slurry fertilizer production']
  },
  poultry: {
    label_bn: 'হাঁস-মুরগি / পোল্ট্রি (Poultry)',
    label_en: 'Poultry (Duck / Chicken)',
    quick_examples_bn: ['পোল্ট্রি লিটার কম্পোস্টে ভুট্টা, আলু ও শীতকালীন সবজি', 'পুকুর থাকলে পোল্ট্রি-কাম-ফিশ সমন্বিত চাষ', 'নিজস্ব পোল্ট্রি ফিডের জন্য হাইব্রিড ভুট্টা ও সয়াবিন'],
    quick_examples_en: ['Maize, potato & winter vegetables using poultry litter compost', 'Integrated poultry-cum-fish farming (with pond)', 'Hybrid maize & soybean for homemade poultry feed']
  },
  crop_residue: {
    label_bn: 'ফসলের উচ্ছিষ্ট / খড়-নাড়া (Crop Residue)',
    label_en: 'Crop Residue (Straw / Stubble)',
    quick_examples_bn: ['ধানের খড়ে অয়েস্টার (ঝিনুক) মাশরুম চাষ', 'খড়ের মালচিং পদ্ধতিতে আলু, রসুন ও তরমুজ', 'কম্পোস্ট ও ইউরিয়া-মোলাসেস খড় (UMS)'],
    quick_examples_en: ['Oyster mushroom cultivation on rice straw', 'Straw-mulched potato, garlic, watermelon & summer veg', 'Fast compost & Urea-Molasses Straw (UMS) cattle feed']
  },
  organic_material: {
    label_bn: 'জৈব সার / কম্পোস্ট / কচুরিপানা (Organic)',
    label_en: 'Organic Material / Compost / Water Hyacinth',
    quick_examples_bn: ['কচুরিপানায় ভাসমান সবজি বেড (ধাপ চাষ)', 'বিষমুক্ত নিরাপদ সবজি (টমেটো, বেগুন, শিম, পুঁইশাক)', 'বাণিজ্যিক ভার্মিকম্পোস্ট ও ট্রাইকো-কম্পোস্ট'],
    quick_examples_en: ['Floating vegetable beds using water hyacinth', 'Safe/organic vegetables (tomato, brinjal, bean)', 'Commercial vermicompost & tricho-compost']
  },
  water: {
    label_bn: 'সেচ বা পানির উৎস (Water Source)',
    label_en: 'Irrigation / Water Source',
    quick_examples_bn: ['উচ্চ ফলনশীল বোরো ধান (ব্রি ধান৮৯, বঙ্গবন্ধু ধান১০০ - AWD)', 'বারোমাসি ও গ্রীষ্মকালীন সবজি (টমেটো, শসা, করলা)', 'নিয়ন্ত্রিত সেচে ভুট্টা, আলু, পেঁয়াজ ও রসুন'],
    quick_examples_en: ['High-yield Boro rice (BRRI dhan89, 100 with AWD)', 'Year-round & summer high-value vegetables', 'Controlled-irrigation maize, potato, onion & garlic']
  }
};

/**
 * Generates tailored, quantity-scaled cultivation possibilities for a single saved resource.
 */
function buildPossibleCultivationsForResource(resource, resourceTypeSet) {
  const type = String(resource.resource_type || '').trim();
  const qty = Math.max(0.1, parseFloat(resource.quantity) || 1);
  const unit = resource.unit || '';
  const hasPond = resourceTypeSet.has('pond');
  const hasPoultry = resourceTypeSet.has('poultry');

  if (type === 'pond') {
    const pondDecimals = unit.includes('বিঘা') ? qty * 33 : unit.includes('একর') ? qty * 100 : qty;
    const estFishKgMin = Math.round(pondDecimals * 18);
    const estFishKgMax = Math.round(pondDecimals * 26);
    const estDykeProfitMin = Math.round(pondDecimals * 450);
    const estDykeProfitMax = Math.round(pondDecimals * 850);

    return [
      {
        id: 'pond_mixed_fish',
        title_bn: 'মিশ্র মাছ চাষ (কার্প ও সাথী মাছ)',
        title_en: 'Polyculture Mixed Fish Farming',
        crops_or_species_bn: 'রুই, কাতলা, মৃগেল, তেলাপিয়া, শিং/পাঙাশ',
        crops_or_species_en: 'Rui, Catla, Mrigel, Tilapia, Shing / Pangas',
        season_or_duration_bn: 'সারা বছর (৬–৮ মাসে বিক্রয়যোগ্য)',
        season_or_duration_en: 'Year-round (6–8 months to market)',
        expected_output_or_benefit_bn: `${pondDecimals} শতকে সম্ভাব্য উৎপাদন ${estFishKgMin}–${estFishKgMax} কেজি মাছ`,
        expected_output_or_benefit_en: `Est. yield ${estFishKgMin}–${estFishKgMax} kg fish across ${pondDecimals} decimals`,
        management_tip_bn: 'শতক প্রতি ৪০–৫০টি পোনা মজুদ করুন, মাসে একবার চুন (২৫০ গ্রাম/শতক) ও প্লাঙ্কটন পরীক্ষা করুন।',
        management_tip_en: 'Stock 40–50 fingerlings/decimal and apply 250g lime/decimal monthly to maintain water pH.',
        reference_org: 'DoF / BFRI'
      },
      {
        id: 'pond_dyke_vegetables',
        title_bn: 'পুকুরপাড়ে লতানো ও মৌসুমি সবজি চাষ',
        title_en: 'Pond-Dyke Trellis & Seasonal Vegetables',
        crops_or_species_bn: 'লাউ, শিম, মিষ্টিকুমড়া, বরবটি, পেঁপে, কলা',
        crops_or_species_en: 'Bottle gourd, country bean, pumpkin, yardlong bean, papaya, banana',
        season_or_duration_bn: 'রবি ও খরিপ (৭০–১২০ দিন)',
        season_or_duration_en: 'Rabi & Kharif (70–120 days)',
        expected_output_or_benefit_bn: `অতিরিক্ত আয় প্রায় ৳${estDykeProfitMin.toLocaleString()}–৳${estDykeProfitMax.toLocaleString()}`,
        expected_output_or_benefit_en: `Extra return ~৳${estDykeProfitMin.toLocaleString()}–৳${estDykeProfitMax.toLocaleString()}`,
        management_tip_bn: 'পুকুরের পাড়ে বাঁশ/নাইলন নেটের মাচা দিন এবং মাছের নিরাপত্তায় রাসায়নিক বিষের বদলে ফেরোমন ফাঁদ ব্যবহার করুন।',
        management_tip_en: 'Use trellis netting along embankments and pheromone traps instead of chemical sprays near fish.',
        reference_org: 'DAE / BARI'
      },
      {
        id: 'pond_integrated_trellis',
        title_bn: hasPoultry ? 'পুকুর-পাড়-মাচা ও হাঁস/পোল্ট্রি সমন্বিত চাষ' : 'পুকুরের ওপর ঝুলন্ত মাচা সমন্বিত চাষ',
        title_en: hasPoultry ? 'Integrated Fish-Duck/Poultry & Trellis Farming' : 'Over-Pond Trellis Integrated Farming',
        crops_or_species_bn: hasPoultry ? 'মাছ + হাঁস/মুরগি + পাড়ে লাউ/শিম' : 'পুকুরে তেলাপিয়া/কার্প + ঝুলন্ত মাচায় করলা/চিচিঙ্গা',
        crops_or_species_en: hasPoultry ? 'Fish + Duck/Poultry + Dyke gourd/bean' : 'Tilapia/Carp + Overhead bitter/snake gourd',
        season_or_duration_bn: 'সারা বছর (বহুস্তরীয় আয়)',
        season_or_duration_en: 'Year-round multi-tier income',
        expected_output_or_benefit_bn: hasPoultry ? 'মাছের খাদ্য খরচ ৩০–৪০% সাশ্রয় ও দ্বিগুণ আয়' : 'একই পুকুরে জমি ছাড়াই ২০–৩০% বাড়তি সবজি আয়',
        expected_output_or_benefit_en: hasPoultry ? 'Saves 30–40% fish feed cost with dual income' : '20–30% extra vegetable return without extra cropland',
        management_tip_bn: hasPoultry ? 'অতিরিক্ত বিষ্ঠায় অ্যামোনিয়া গ্যাস এড়াতে পাড়ে শক্তির ভারসাম্য ও নিয়মিত পানি চলাচল রাখুন।' : 'মাচা এমনভাবে তৈরি করুন যাতে পুকুরে পর্যাপ্ত সূর্যালোক পৌঁছায়।',
        management_tip_en: hasPoultry ? 'Control manure loading and maintain aeration to prevent ammonia spikes.' : 'Keep partial sunlight open over the pond so plankton grows well.',
        reference_org: 'DoF / DAE'
      }
    ];
  }

  if (type === 'livestock') {
    const heads = Math.max(1, Math.round(qty));
    const annualDungKg = Math.round(heads * 3600);
    const estCompostKg = Math.round(annualDungKg * 0.45);
    return [
      {
        id: 'livestock_vermicompost',
        title_bn: 'গোবর থেকে কেঁচো সার (ভার্মিকম্পোস্ট) ও জৈব সার উৎপাদন',
        title_en: 'Cow-Dung Vermicompost & Organic Manure Production',
        crops_or_species_bn: 'কেঁচো সার (Eisenia fetida), ট্রাইকো-কম্পোস্ট',
        crops_or_species_en: 'Vermicompost (Eisenia fetida), Tricho-compost',
        season_or_duration_bn: 'প্রতি চক্র ৪০–৪৫ দিন (সারা বছর)',
        season_or_duration_en: '40–45 days per cycle (Year-round)',
        expected_output_or_benefit_bn: `${heads}টি পশু থেকে বছরে ~${estCompostKg.toLocaleString()} কেজি উৎকৃষ্ট জৈব সার (সার খরচ ২৫–৩০% সাশ্রয়)`,
        expected_output_or_benefit_en: `~${estCompostKg.toLocaleString()} kg/yr compost from ${heads} head(s) (cuts fertilizer cost 25–30%)`,
        management_tip_bn: 'কাঁচা গোবর সরাসরি না দিয়ে ১৫ দিন ছায়ায় ঠান্ডা করে কেঁচো বা ট্রাইকোডার্মা পিটে দিন।',
        management_tip_en: 'Pre-decompose fresh dung for 15 days in shade before adding earthworms or Trichoderma.',
        reference_org: 'SRDI / DAE'
      },
      {
        id: 'livestock_fodder_grass',
        title_bn: 'উন্নত গো-খাদ্য ঘাস ও সাইলেজ চাষ',
        title_en: 'High-Yield Fodder Grass & Silage Cultivation',
        crops_or_species_bn: 'নেপিয়ার পাংচং, জার্মান ঘাস, সাইলেজ ভুট্টা',
        crops_or_species_en: 'Napier Pakchong, German grass, Silage maize',
        season_or_duration_bn: 'সারা বছর (৪৫–৫০ দিনে প্রথম কাটা)',
        season_or_duration_en: 'Year-round (first cut in 45–50 days)',
        expected_output_or_benefit_bn: 'দানাদার গো-খাদ্যের খরচ ৩৫–৪৫% কমায় ও দুধ উৎপাদন ১৫–২০% বাড়ায়',
        expected_output_or_benefit_en: 'Cuts concentrate feed cost 35–45% and boosts milk yield 15–20%',
        management_tip_bn: 'বাঁধের ধারে বা অপেক্ষাকৃত কম উর্বর জমিতে নেপিয়ার কাটিং রোপণ করুন; প্রথম কাটার পর প্রতি ৩০ দিনে কাটুন।',
        management_tip_en: 'Plant Napier cuttings on bunds/spare land and harvest every 30 days after establishment.',
        reference_org: 'DLS / BLRI'
      },
      {
        id: 'livestock_organic_veg',
        title_bn: 'জৈব সার-ভিত্তিক উচ্চমূল্যের ফসল ও সবজি চাষ',
        title_en: 'Manure-Enriched High-Value Vegetable & Tuber Crops',
        crops_or_species_bn: 'আলু, টমেটো, বেগুন, বাঁধাকপি, ফুলকপি',
        crops_or_species_en: 'Potato, Tomato, Brinjal, Cabbage, Cauliflower',
        season_or_duration_bn: 'রবি ও খরিপ (৮০–১২০ দিন)',
        season_or_duration_en: 'Rabi & Kharif (80–120 days)',
        expected_output_or_benefit_bn: 'রাসায়নিক সারের চেয়ে ১৫–২০% বেশি বাজারদর ও মাটির উর্বরতা সংরক্ষণ',
        expected_output_or_benefit_en: '15–20% better market grade while preserving soil organic matter',
        management_tip_bn: 'জমি তৈরির ৭–১০ দিন আগে শতক প্রতি ৩০–৪০ কেজি পচা গোবর সার মাটিতে ভালোভাবে মিশিয়ে দিন।',
        management_tip_en: 'Incorporate 30–40 kg well-rotted manure per decimal 7–10 days before planting.',
        reference_org: 'BARI / SRDI'
      },
      {
        id: 'livestock_biogas_slurry',
        title_bn: 'বায়োগ্যাস ও বায়ো-স্লারি সার উৎপাদন',
        title_en: 'Biogas & Nutrient-Rich Bio-Slurry Production',
        crops_or_species_bn: 'বায়োগ্যাস জ্বালানি + বায়ো-স্লারি তরল ও শুকনা জৈব সার',
        crops_or_species_en: 'Clean cooking biogas + Bio-slurry liquid/dry fertilizer',
        season_or_duration_bn: 'দৈনিক গ্যাস ও নিয়মিত স্লারি উৎপাদন',
        season_or_duration_en: 'Daily biogas & continuous bio-slurry yield',
        expected_output_or_benefit_bn: 'রান্নার জ্বালানি খরচ সাশ্রয় + মাছ ও ফসলের জন্য জীবাণুমুক্ত স্লারি সার',
        expected_output_or_benefit_en: 'Saves household fuel cost and yields pathogen-free slurry for crops/ponds',
        management_tip_bn: 'স্লারি সরাসরি শাকসবজির গোড়ায় না দিয়ে সেচের পানির সাথে পাতলা করে বা শুকিয়ে ব্যবহার করুন।',
        management_tip_en: 'Dilute bio-slurry with irrigation water or sun-dry before field application.',
        reference_org: 'DLS / IDCOL / DAE'
      }
    ];
  }

  if (type === 'poultry') {
    const birds = Math.max(1, Math.round(qty));
    const estLitterKg = Math.round(birds * 12);
    return [
      {
        id: 'poultry_litter_crops',
        title_bn: 'পোল্ট্রি লিটার কম্পোস্টে ভুট্টা, আলু ও শীতকালীন সবজি চাষ',
        title_en: 'Poultry-Litter Composted Maize, Potato & Winter Vegetables',
        crops_or_species_bn: 'হাইব্রিড ভুট্টা, আলু, টমেটো, বাঁধাকপি, সরিষা',
        crops_or_species_en: 'Hybrid maize, Potato, Tomato, Cabbage, Mustard',
        season_or_duration_bn: 'রবি ও খরিপ-১ (৮৫–১৪০ দিন)',
        season_or_duration_en: 'Rabi & Kharif-1 (85–140 days)',
        expected_output_or_benefit_bn: `${birds}টি পাখি থেকে মৌসুমে ~${estLitterKg.toLocaleString()} কেজি লিটার কম্পোস্ট (ইউরিয়া ও টিএসপি ২০–২৫% সাশ্রয়)`,
        expected_output_or_benefit_en: `~${estLitterKg.toLocaleString()} kg composted litter from ${birds} birds (cuts Urea/TSP 20–25%)`,
        management_tip_bn: 'কাঁচা লিটারে অতিরিক্ত নাইট্রোজেন/তাপ থাকে; খড় ও ছাই মিশিয়ে ৩০ দিন পচিয়ে তবেই জমিতে দিন।',
        management_tip_en: 'Compost raw poultry litter with dry straw/ash for 30 days to avoid root burn.',
        reference_org: 'BARI / SRDI'
      },
      {
        id: 'poultry_cum_fish',
        title_bn: hasPond ? 'পোল্ট্রি-কাম-ফিশ সমন্বিত চাষ (সক্রিয় পুকুরসহ)' : 'পোল্ট্রি-কাম-ফিশ সমন্বিত চাষ মডেল',
        title_en: hasPond ? 'Integrated Poultry-Cum-Fish Farming (With Your Pond)' : 'Integrated Poultry-Cum-Fish Farming Model',
        crops_or_species_bn: 'হাঁস/মুরগি + রুই, কাতলা, তেলাপিয়া, মৃগেল',
        crops_or_species_en: 'Duck / Layer Poultry + Rui, Catla, Tilapia, Mrigel',
        season_or_duration_bn: 'সারা বছর (সমন্বিত খামার)',
        season_or_duration_en: 'Year-round integrated cycle',
        expected_output_or_benefit_bn: hasPond ? 'মাছের প্রাকৃতিক খাদ্য তৈরি হয়ে মাছ চাষে ৩০–৪০% খরচ সাশ্রয়' : 'পুকুর যুক্ত করলে মাছ ও ডিম/মাংস থেকে দ্বিগুণ লাভ',
        expected_output_or_benefit_en: hasPond ? 'Saves 30–40% pond fish feed via natural plankton' : 'Pair with a pond to unlock 30–40% fish feed savings',
        management_tip_bn: 'পুকুরপাড়ে বাউন্ডারি নেট ও বায়োসিকিউরিটি বজায় রাখুন; বর্ষায় রোগ প্রতিরোধে নিয়মিত টিকা দিন।',
        management_tip_en: 'Maintain biosecurity fencing and regular poultry vaccination schedules.',
        reference_org: 'DoF / DLS'
      },
      {
        id: 'poultry_home_feed_crops',
        title_bn: 'নিজস্ব পোল্ট্রি ফিডের জন্য হাইব্রিড ভুট্টা ও সয়াবিন চাষ',
        title_en: 'Home-Grown Feed Crops (Hybrid Maize & Soybean)',
        crops_or_species_bn: 'বারি হাইব্রিড ভুট্টা-৯, বারি সয়াবিন-৬',
        crops_or_species_en: 'BARI Hybrid Maize-9, BARI Soybean-6',
        season_or_duration_bn: 'রবি ও খরিপ-১ (১১০–১৪৫ দিন)',
        season_or_duration_en: 'Rabi & Kharif-1 (110–145 days)',
        expected_output_or_benefit_bn: 'খামারের পোল্ট্রি ফিড ব্যয় ২৫–৩৫% হ্রাস',
        expected_output_or_benefit_en: 'Reduces purchased poultry feed expense by 25–35%',
        management_tip_bn: 'ভুট্টার সাথে সারি মিলিয়ে সয়াবিন আন্তঃফসল করলে জমিতে প্রোটিন ও শক্তির সমন্বিত ফিড পাওয়া যায়।',
        management_tip_en: 'Intercrop Maize and Soybean to produce balanced energy-protein feed on farm.',
        reference_org: 'BARI / BWMRI'
      }
    ];
  }

  if (type === 'crop_residue') {
    const strawKg = unit.includes('মণ') ? qty * 40 : unit.includes('টন') ? qty * 1000 : qty;
    const estMushroomKg = Math.max(10, Math.round(strawKg * 0.55));
    return [
      {
        id: 'residue_oyster_mushroom',
        title_bn: 'ধানের খড়ে অয়েস্টার (ঝিনুক) মাশরুম চাষ',
        title_en: 'Oyster Mushroom Cultivation on Rice Straw',
        crops_or_species_bn: 'অয়েস্টার (ঝিনুক) মাশরুম (Pleurotus spp.)',
        crops_or_species_en: 'Oyster Mushroom (Pleurotus spp.)',
        season_or_duration_bn: 'সারা বছর (৩০–৪৫ দিনে প্রথম ফলন)',
        season_or_duration_en: 'Year-round (first harvest in 30–45 days)',
        expected_output_or_benefit_bn: `${Math.round(strawKg)} কেজি খড় থেকে ~${estMushroomKg} কেজি তাজা মাশরুম (উচ্চ বাজারমূল্য)`,
        expected_output_or_benefit_en: `~${estMushroomKg} kg fresh oyster mushroom potential from ${Math.round(strawKg)} kg straw`,
        management_tip_bn: 'খড় ২–৩ ইঞ্চি টুকরো করে গরম পানিতে জীবাণুমুক্ত করুন এবং ছায়াযুক্ত আর্দ্র ঘরে স্পন বসান।',
        management_tip_en: 'Chop straw to 2–3 inches, pasteurize in hot water, and incubate in a shaded humid room.',
        reference_org: 'DAE / Mushroom Dev. Institute'
      },
      {
        id: 'residue_straw_mulching',
        title_bn: 'খড়ের মালচিং পদ্ধতিতে আলু, রসুন, তরমুজ ও সবজি চাষ',
        title_en: 'Zero-Tillage & Straw-Mulched Potato, Garlic & Vegetables',
        crops_or_species_bn: 'আলু, রসুন, তরমুজ, শসা, ঝিঙা, আদা',
        crops_or_species_en: 'Potato, Garlic, Watermelon, Cucumber, Ridge gourd, Ginger',
        season_or_duration_bn: 'রবি ও খরিপ-১ (৮৫–১২০ দিন)',
        season_or_duration_en: 'Rabi & Kharif-1 (85–120 days)',
        expected_output_or_benefit_bn: 'সেচ খরচ ৩০–৪০% সাশ্রয়, আগাছা দমন ও ফলন ১৫–২০% বৃদ্ধি',
        expected_output_or_benefit_en: 'Saves 30–40% irrigation water, suppresses weeds, and boosts yield 15–20%',
        management_tip_bn: 'রসুন বা আলু বপনের পরপরই জমিতে ৩–৪ ইঞ্চি পুরু খড়ের আস্তরণ (মালচ) বিছিয়ে দিন।',
        management_tip_en: 'Spread a 3–4 inch straw mulch layer immediately after planting garlic or potato.',
        reference_org: 'BARI / DAE'
      },
      {
        id: 'residue_compost_ums',
        title_bn: 'দ্রুত পচনশীল জৈব কম্পোস্ট ও ইউরিয়া-মোলাসেস খড় (UMS) প্রস্তুত',
        title_en: 'Rapid Straw Composting & Urea-Molasses Straw (UMS) Feed',
        crops_or_species_bn: 'কম্পোস্ট সার + গবাদিপশুর পুষ্টিকর UMS গো-খাদ্য',
        crops_or_species_en: 'Organic compost + Protein-enriched UMS cattle feed',
        season_or_duration_bn: 'UMS ৭–১০ দিন / কম্পোস্ট ৩৫–৪৫ দিন',
        season_or_duration_en: 'UMS 7–10 days / Compost 35–45 days',
        expected_output_or_benefit_bn: 'খড় পোড়ানো রোধ, পটাশ সারের চাহিদা পূরণ ও গরুর ওজন/দুধ বৃদ্ধি',
        expected_output_or_benefit_en: 'Prevents stubble burning, recycles potash, and improves cattle nutrition',
        management_tip_bn: 'মাঠে খড় না পুড়িয়ে স্তরে স্তরে গোবর ও ট্রাইকোডার্মা মিশিয়ে পচান অথবা পলিথিনে UMS তৈরি করুন।',
        management_tip_en: 'Never burn straw in the field; layer with cow dung for compost or treat for UMS feed.',
        reference_org: 'DLS / AIS / DAE'
      }
    ];
  }

  if (type === 'organic_material') {
    return [
      {
        id: 'organic_floating_bed',
        title_bn: 'কচুরিপানা দিয়ে ভাসমান সবজি বেড (ধাপ চাষ)',
        title_en: 'Floating Vegetable Gardens (Hydroponic Dhap)',
        crops_or_species_bn: 'লালশাক, লাউ, শসা, ঢেঁড়স, মরিচ, পালংশাক',
        crops_or_species_en: 'Red amaranth, Bottle gourd, Cucumber, Okra, Chili, Spinach',
        season_or_duration_bn: 'বর্ষা ও জলাবদ্ধ মৌসুম (৩০–৭৫ দিন)',
        season_or_duration_en: 'Monsoon / waterlogged season (30–75 days)',
        expected_output_or_benefit_bn: 'জলাবদ্ধ জমিতেও নিরাপদ সবজি উৎপাদন ও মৌসুম শেষে ধাপ থেকে জৈব সার',
        expected_output_or_benefit_en: 'Enables flood-resilient vegetable farming plus rich compost residue',
        management_tip_bn: 'কচুরিপানা পচিয়ে ১৫–২০ দিন পর চারা বল (টেমা) তৈরি করে ভাসমান বেডে রোপণ করুন।',
        management_tip_en: 'Wait 15–20 days for water hyacinth beds to settle before transplanting seedlings in seed balls.',
        reference_org: 'DAE / FAO'
      },
      {
        id: 'organic_safe_vegetables',
        title_bn: 'বিষমুক্ত ও নিরাপদ জৈব সবজি চাষ',
        title_en: 'Chemical-Free Safe Organic Vegetable Cultivation',
        crops_or_species_bn: 'টমেটো, বেগুন, শিম, ফুলকপি, পুঁইশাক, বরবটি',
        crops_or_species_en: 'Tomato, Brinjal, Country bean, Cauliflower, Malabar spinach, Yardlong bean',
        season_or_duration_bn: 'রবি ও খরিপ (৬০–১১০ দিন)',
        season_or_duration_en: 'Rabi & Kharif (60–110 days)',
        expected_output_or_benefit_bn: 'সার খরচ ২৫–৩০% সাশ্রয় ও নিরাপদ সবজির প্রিমিয়াম বাজারদর',
        expected_output_or_benefit_en: '25–30% lower fertilizer cost and premium price for safe produce',
        management_tip_bn: 'জৈব সারের পাশাপাশি নিম তেল ও ফেরোমন ফাঁদ ব্যবহার করলে সম্পূর্ণ বিষমুক্ত সবজি উৎপাদন সম্ভব।',
        management_tip_en: 'Combine organic compost with neem oil and pheromone traps for residue-free harvests.',
        reference_org: 'BARI / DAE'
      },
      {
        id: 'organic_tricho_vermi',
        title_bn: 'বাণিজ্যিক ভার্মিকম্পোস্ট/ট্রাইকো-কম্পোস্ট উৎপাদন ও মাটির স্বাস্থ্য উন্নয়ন',
        title_en: 'Commercial Vermicompost / Tricho-Compost & Soil Restoration',
        crops_or_species_bn: 'ট্রাইকো-কম্পোস্ট, ভার্মিকম্পোস্ট ও জৈব মাটি শোধন',
        crops_or_species_en: 'Tricho-compost, Vermicompost & Bio-soil conditioning',
        season_or_duration_bn: 'প্রতি ব্যাচ ৩৫–৪৫ দিন',
        season_or_duration_en: '35–45 days per batch',
        expected_output_or_benefit_bn: 'নিজস্ব জমিতে ব্যবহার ও বাড়তি সার বিক্রি করে ৳৪,০০০–৳১২,০০০ আয়',
        expected_output_or_benefit_en: 'Saves farm input cost and earns ৳4,000–৳12,000 from surplus compost sales',
        management_tip_bn: 'কম্পোস্টে ৪০–৫০% আর্দ্রতা বজায় রাখুন এবং সরাসরি রোদ ও বৃষ্টির পানি থেকে ঢেকে রাখুন।',
        management_tip_en: 'Maintain 40–50% moisture under shade and protect compost pits from direct rain.',
        reference_org: 'SRDI / BARI'
      }
    ];
  }

  // 'water' (সেচ বা পানির উৎস)
  return [
    {
      id: 'water_boro_awd',
      title_bn: 'উচ্চ ফলনশীল বোরো ধান চাষ (AWD সেচ সাশ্রয়ী পদ্ধতিসহ)',
      title_en: 'High-Yield Boro Rice with AWD Water-Saving Irrigation',
      crops_or_species_bn: 'ব্রি ধান২৮, ব্রি ধান২৯, ব্রি ধান৮৯, বঙ্গবন্ধু ধান১০০',
      crops_or_species_en: 'BRRI dhan28, BRRI dhan29, BRRI dhan89, Bangabandhu dhan100',
      season_or_duration_bn: 'রবি / বোরো মৌসুম (১৪০–১৬০ দিন)',
      season_or_duration_en: 'Rabi / Boro season (140–160 days)',
      expected_output_or_benefit_bn: 'শতক প্রতি ২২–৩০ কেজি ধান; AWD পাইপ ব্যবহারে সেচ খরচ ২৫–৩০% সাশ্রয়',
      expected_output_or_benefit_en: '22–30 kg/decimal paddy yield; AWD saves 25–30% irrigation fuel/cost',
      management_tip_bn: 'জমিতে ছিদ্রযুক্ত AWD পাইপ বসিয়ে পানি ১৫ সেমি নিচে নামলে তবেই সেচ দিন (ফুল ফোটার সময় ২–৩ সেমি পানি রাখুন)।',
      management_tip_en: 'Irrigate only when water drops 15 cm below soil surface in an AWD tube (keep standing water at flowering).',
      reference_org: 'BRRI / DAE'
    },
    {
      id: 'water_high_value_veg',
      title_bn: 'বারোমাসি ও গ্রীষ্মকালীন উচ্চমূল্যের সবজি চাষ',
      title_en: 'Year-Round & Summer High-Value Commercial Vegetables',
      crops_or_species_bn: 'টমেটো, মরিচ, শসা, করলা, বেগুন, পটল',
      crops_or_species_en: 'Tomato, Chili, Cucumber, Bitter gourd, Brinjal, Pointed gourd',
      season_or_duration_bn: 'সারা বছর / খরিপ-১ ও রবি (৭০–১৩০ দিন)',
      season_or_duration_en: 'Year-round / Kharif-1 & Rabi (70–130 days)',
      expected_output_or_benefit_bn: 'অমৌসুমি সবজিতে উচ্চ বাজারদর ও প্রতি শতকে ৳১,০০০–৳১,৮০০ নিট লাভ',
      expected_output_or_benefit_en: 'High off-season market prices yielding ৳1,000–৳1,800 net profit/decimal',
      management_tip_bn: 'ড্রিপ বা নালা সেচ ও পলিথিন/খড় মালচিং ব্যবহার করলে গাছের গোড়ায় পচন কমে ও সেচ বাঁচে।',
      management_tip_en: 'Use furrow/drip irrigation with mulching to prevent collar rot and cut water loss.',
      reference_org: 'BARI / DAE'
    },
    {
      id: 'water_rabi_cash_crops',
      title_bn: 'নিয়ন্ত্রিত সেচভিত্তিক ভুট্টা, আলু, পেঁয়াজ ও রসুন চাষ',
      title_en: 'Controlled-Irrigation Maize, Potato, Onion & Garlic',
      crops_or_species_bn: 'বারি হাইব্রিড ভুট্টা-৯, আলু (ডায়মন্ট), পেঁয়াজ, রসুন',
      crops_or_species_en: 'BARI Hybrid Maize-9, Potato (Diamant), Onion, Garlic',
      season_or_duration_bn: 'রবি মৌসুম (৯০–১৪৫ দিন)',
      season_or_duration_en: 'Rabi season (90–145 days)',
      expected_output_or_benefit_bn: 'নিয়ন্ত্রিত সেচে ২৫–৩৫% বেশি ফলন ও কন্দের/দানার মান উন্নত',
      expected_output_or_benefit_en: '25–35% higher yield with better tuber/bulb/cob quality',
      management_tip_bn: 'সংবেদনশীল পর্যায়ে (যেমন ভুট্টার মোচা বের হওয়া ও আলুর টিউবার গঠন) সময়মতো হালকা সেচ দিন, পানি জমাবেন না।',
      management_tip_en: 'Provide light irrigation at critical growth stages without causing waterlogging.',
      reference_org: 'BARI / BWMRI'
    }
  ];
}

/**
 * Helper: evaluates integrated & waste-to-value options unlocked by saved farm resources
 */
function buildResourceIntegratedOptions(resourceTypeSet, nutrientSavingsBdt, effectiveLandDecimals) {
  const options = [];
  const hasPond = resourceTypeSet.has('pond');
  const hasPoultry = resourceTypeSet.has('poultry');
  const hasLivestock = resourceTypeSet.has('livestock');
  const hasOrganic = resourceTypeSet.has('organic_material');
  const hasResidue = resourceTypeSet.has('crop_residue');
  const hasWater = resourceTypeSet.has('water');

  if (hasPond && hasPoultry) {
    options.push({
      id: 'pond_poultry_fish',
      unlocked: true,
      resource_used_bn: 'পুকুর + হাঁস-মুরগি',
      resource_used_en: 'Pond + Poultry',
      title_bn: 'পুকুরপাড়ে হাঁস ও সমন্বিত মাছ চাষ',
      title_en: 'Integrated Fish & Duck Farming on Pond',
      description_bn: 'পুকুরপাড়ে হাঁসের শেড স্থাপন করলে হাঁসের বিষ্ঠা প্রাকৃতিক প্লাঙ্কটন তৈরি করে, ফলে মাছের সম্পূরক খাদ্যের খরচ ৩০-৪০% কমে।',
      description_en: 'Duck droppings fertilize natural plankton in the pond, cutting supplementary fish feed cost by 30-40%.',
      estimated_benefit_bn: 'বছরে অতিরিক্ত আয় ৳১৫,০০০ – ৳৩০,০০০',
      estimated_benefit_en: 'Extra annual return ৳15,000 – ৳30,000',
      safety_note_bn: 'অতিরিক্ত বিষ্ঠা জমলে অ্যামোনিয়া গ্যাস বাড়তে পারে; নিয়মিত পানি পরিবর্তন ও চুন প্রয়োগ করুন (DoF পরামর্শ নিন)।',
      safety_note_en: 'Monitor pond water quality and apply lime regularly to avoid ammonia buildup (consult DoF).'
    });
  }

  if (hasPond) {
    options.push({
      id: 'pond_dyke_veg',
      unlocked: true,
      resource_used_bn: 'পুকুর / জলাশয়',
      resource_used_en: 'Pond',
      title_bn: 'পুকুরপাড়ে মাচা ও আইল সবজি চাষ (লাউ, শিম, করলা)',
      title_en: 'Pond-Dyke Trellis Vegetable Cultivation',
      description_bn: 'পুকুরের পাড় ও আর্দ্রতা কাজে লাগিয়ে মাচা পদ্ধতিতে লাউ, শিম, করলা ও পুঁইশাক চাষ করা যায়, মূল ফসলের জমি ছাড়াই।',
      description_en: 'Utilize pond embankments and moisture for bottle gourd, country bean, and bitter gourd without using main cropland.',
      estimated_benefit_bn: 'অতিরিক্ত মৌসুমি লাভ ৳৮,০০০ – ৳১৮,০০০',
      estimated_benefit_en: 'Extra seasonal profit ৳8,000 – ৳18,000',
      safety_note_bn: 'পুকুরপাড়ের সবজিতে রাসায়নিক কীটনাশক স্প্রে করা থেকে বিরত থাকুন যাতে মাছের ক্ষতি না হয়।',
      safety_note_en: 'Avoid chemical pesticide runoff near pond water; use pheromone traps instead.'
    });
  }

  if (hasLivestock || hasOrganic) {
    const savingsDisplay = nutrientSavingsBdt > 0 ? `৳${nutrientSavingsBdt.toLocaleString()}` : '২৫–৩০%';
    options.push({
      id: 'livestock_vermicompost',
      unlocked: true,
      resource_used_bn: hasLivestock ? 'গবাদিপশু ও জৈব সম্পদ' : 'জৈব সার / কম্পোস্ট',
      resource_used_en: hasLivestock ? 'Livestock & Organic' : 'Organic Material',
      title_bn: 'গোবর ও জৈব বর্জ্য থেকে কেঁচো সার (Vermicompost) ও ট্রাইকো-কম্পোস্ট',
      title_en: 'Vermicompost & Tricho-Compost Production',
      description_bn: `${effectiveLandDecimals} শতক জমিতে এই জৈব সার ব্যবহার করলে ইউরিয়া, টিএসপি ও এমওপি সারের ব্যয় উল্লেখযোগ্যভাবে কমে এবং মাটির জৈব পদার্থ বাড়ে।`,
      description_en: `Applying compost across ${effectiveLandDecimals} decimals cuts chemical NPK fertilizer costs and improves soil health.`,
      estimated_benefit_bn: `সার ব্যয় সাশ্রয় প্রায় ${savingsDisplay} / মৌসুম`,
      estimated_benefit_en: `Estimated fertilizer savings ~${savingsDisplay} / season`,
      safety_note_bn: 'কাঁচা গোবর সরাসরি জমিতে দেবেন না; ৩০-৪০ দিন ভালোভাবে পচিয়ে প্রয়োগ করুন।',
      safety_note_en: 'Never apply raw manure directly; compost fully for 30-40 days before field application.'
    });
  }

  if (hasResidue) {
    options.push({
      id: 'residue_mushroom_mulch',
      unlocked: true,
      resource_used_bn: 'ফসলের উচ্ছিষ্ট (খড়/নাড়া)',
      resource_used_en: 'Crop Residue',
      title_bn: 'ধানের খড় থেকে ঝিনুক মাশরুম চাষ ও জৈব মালচিং',
      title_en: 'Oyster Mushroom Cultivation & Organic Mulching',
      description_bn: 'খড় না পুড়িয়ে জীবাণুমুক্ত করে ঝিনুক মাশরুম উৎপাদন এবং আলু/সবজির বেডে মালচিং হিসেবে ব্যবহার করে পানির অপচয় রোধ করা যায়।',
      description_en: 'Convert rice straw into oyster mushroom beds or field mulch to retain soil moisture and suppress weeds.',
      estimated_benefit_bn: 'প্রতি চক্রে আয় ৳৩,০০০ – ৳৭,৫০০',
      estimated_benefit_en: 'Return ৳3,000 – ৳7,500 per cycle',
      safety_note_bn: 'মাশরুম ঘরে পরিচ্ছন্নতা ও জীবাণুমুক্ত স্পন নিশ্চিত করুন (DAE/হর্টিকালচার সেন্টারের সহায়তা নিন)।',
      safety_note_en: 'Maintain sterile spawning conditions to prevent mold contamination.'
    });
  }

  if (hasPoultry && !hasPond) {
    options.push({
      id: 'poultry_compost',
      unlocked: true,
      resource_used_bn: 'হাঁস-মুরগি (পোল্ট্রি)',
      resource_used_en: 'Poultry',
      title_bn: 'পোল্ট্রি লিটার প্রক্রিয়াজাত জৈব সার',
      title_en: 'Composted Poultry Litter Bio-Fertilizer',
      description_bn: 'মুরগির বিষ্ঠা শুকনা খড় বা ছাইয়ের সাথে পচিয়ে নাইট্রোজেন ও ফসফরাসসমৃদ্ধ জৈব সার তৈরি করা যায়।',
      description_en: 'Compost poultry litter with dry straw to create nitrogen- and phosphorus-rich organic fertilizer.',
      estimated_benefit_bn: 'রাসায়নিক সারের ব্যয় ২০–২৫% সাশ্রয়',
      estimated_benefit_en: '20–25% reduction in chemical fertilizer cost',
      safety_note_bn: 'তাপ-প্রক্রিয়াজাত ও সম্পূর্ণ শুষ্ক না করে ফসলে ব্যবহার করবেন না।',
      safety_note_en: 'Ensure thorough thermophilic composting before applying to vegetables.'
    });
  }

  if (hasWater) {
    options.push({
      id: 'water_high_yield_crops',
      unlocked: true,
      resource_used_bn: 'সেচ বা পানির উৎস',
      resource_used_en: 'Irrigation / Water Source',
      title_bn: 'নিশ্চিত সেচে উচ্চ ফলনশীল বোরো ধান, আলু ও বাণিজ্যিক সবজি চাষ',
      title_en: 'Irrigated High-Yield Boro Rice, Potato & Commercial Vegetables',
      description_bn: 'নিজস্ব সেচ সুবিধা থাকায় শুষ্ক রবি মৌসুমে বোরো ধান (ব্রি ধান৮৯), আলু ও টমেটো চাষে সর্বোচ্চ ফলন নিশ্চিত করা সম্ভব।',
      description_en: 'Reliable irrigation unlocks high-yielding Rabi crops such as BRRI dhan89 Boro rice, potato, and tomato.',
      estimated_benefit_bn: 'বৃষ্টি-নির্ভর চাষের তুলনায় ২৫–৪০% বেশি ফলন',
      estimated_benefit_en: '25–40% higher yield vs. rainfed farming',
      safety_note_bn: 'বোরো ধানে AWD (পর্যায়ক্রমে ভেজানো ও শুকানো) পদ্ধতি অনুসরণ করলে সেচের খরচ ২৫% কমে।',
      safety_note_en: 'Use Alternate Wetting and Drying (AWD) in Boro rice to save up to 25% irrigation water.'
    });
  }

  if (options.length === 0) {
    options.push(
      {
        id: 'starter_vermicompost',
        unlocked: false,
        resource_used_bn: 'প্রস্তাবিত: গবাদিপশু / জৈব বর্জ্য',
        resource_used_en: 'Suggested: Livestock / Organic',
        title_bn: 'কেঁচো সার / জৈব কম্পোস্ট ইউনিট শুরু করুন',
        title_en: 'Start a Vermicompost / Organic Compost Unit',
        description_bn: 'খামারে গরু, ছাগল বা জৈব উপাদান যোগ করলে প্রতি মৌসুমে সারের খরচ ২৫-৩০% কমানো সম্ভব।',
        description_en: 'Adding livestock or organic materials enables 25-30% seasonal fertilizer cost savings.',
        estimated_benefit_bn: 'সম্ভাব্য সার সাশ্রয় ৳২,০০০ – ৳৫,০০০',
        estimated_benefit_en: 'Potential fertilizer savings ৳2,000 – ৳5,000',
        safety_note_bn: 'উপরে "নতুন খামার সম্পদ যোগ করুন" ফর্মে আপনার সম্পদ যোগ করলে ব্যক্তিগত হিসাব দেখাবে।',
        safety_note_en: 'Add your resources in the form above to unlock personalized calculations.'
      },
      {
        id: 'starter_pond_dyke',
        unlocked: false,
        resource_used_bn: 'প্রস্তাবিত: পুকুর / সেচ উৎস',
        resource_used_en: 'Suggested: Pond / Water Source',
        title_bn: 'পুকুর বা সেচ উৎস যুক্ত করে সমন্বিত চাষ',
        title_en: 'Integrated Farming with Pond or Water Source',
        description_bn: 'পুকুর বা নিজস্ব সেচ পাম্প থাকলে তালিকাভুক্ত করুন—তাহলে পুকুরপাড়ে সবজি ও উচ্চ ফলনশীল ফসল আনলক হবে।',
        description_en: 'Record any pond or irrigation pump above to unlock pond-dyke vegetables and irrigated crop bonuses.',
        estimated_benefit_bn: 'অতিরিক্ত আয় ও স্থিতিশীল উৎপাদন',
        estimated_benefit_en: 'Higher yield stability & extra income',
        safety_note_bn: 'বিস্তারিত পরিকল্পনার জন্য উপজেলা কৃষি বা মৎস্য কর্মকর্তার পরামর্শ নিন।',
        safety_note_en: 'Consult your local DAE/DoF office for site-specific setup.'
      }
    );
  }

  return options;
}

/**
 * GET /api/resources/cultivation-chart
 * Evaluates all crops and integrated farming options against saved budget, goal, risk, and farm resources.
 */
router.get('/cultivation-chart', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;

    const [profileRows] = await pool.execute(
      `SELECT profile_id, budget, farming_goal, risk_preference, land_size, soil_type, season,
              water_availability, has_pond, pond_size, existing_resources
       FROM farmer_profiles
       WHERE user_id = ?
       LIMIT 1`,
      [userId]
    );
    const profile = profileRows[0] || {};

    let landRows = [];
    try {
      const [lRows] = await pool.execute(
        'SELECT area_decimals, soil_type, irrigation_facility FROM lands WHERE user_id = ?',
        [userId]
      );
      landRows = lRows || [];
    } catch {
      landRows = [];
    }

    const [resources] = await pool.execute(
      'SELECT resource_id, resource_name, resource_type, quantity, unit, notes FROM resources WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const landsTotal = landRows.reduce((sum, l) => sum + (parseFloat(l.area_decimals) || 0), 0);
    const profileLand = parseFloat(profile.land_size) || 0;
    let effectiveLandDecimals = 33;
    let landSource = 'default_1_bigha';
    if (landsTotal > 0) {
      effectiveLandDecimals = parseFloat(landsTotal.toFixed(2));
      landSource = 'lands';
    } else if (profileLand > 0) {
      effectiveLandDecimals = parseFloat(profileLand.toFixed(2));
      landSource = 'profile';
    }

    const budget = profile.budget !== undefined && profile.budget !== null ? parseFloat(profile.budget) || 0 : 0;
    const farmingGoal = profile.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা';
    const riskPref = VALID_RISK_PREFS.includes(String(profile.risk_preference || '').toUpperCase())
      ? String(profile.risk_preference).toUpperCase()
      : 'MEDIUM';

    const resourceTypeSet = new Set();
    for (const r of resources) {
      if (r.resource_type) resourceTypeSet.add(r.resource_type);
    }
    if (profile.has_pond) resourceTypeSet.add('pond');
    if (profile.water_availability === 'উচ্চ') resourceTypeSet.add('water');

    const nutrientAnalysis = calculateResourceNutrientEquivalents(resources, effectiveLandDecimals);
    const hasOrganicResources =
      resourceTypeSet.has('livestock') ||
      resourceTypeSet.has('poultry') ||
      resourceTypeSet.has('organic_material') ||
      resourceTypeSet.has('crop_residue');
    const hasWaterResource = resourceTypeSet.has('water');
    const hasPondResource = resourceTypeSet.has('pond');

    const goalText = String(farmingGoal);
    const isCommercialGoal = goalText.includes('বাণিজ্যিক') || goalText.includes('সর্বোচ্চ');
    const isOrganicGoal = goalText.includes('জৈব') || goalText.includes('সমন্বিত') || goalText.includes('কম খরচে');
    const isLowRiskNutritionGoal = goalText.includes('পারিবারিক') || goalText.includes('স্বল্প ঝুঁকি') || goalText.includes('পুষ্টি');

    const cultivableCrops = CROP_DATABASE.map((crop) => {
      const estCost = Math.round(crop.base_cost_per_decimal * effectiveLandDecimals);
      const maxCropFertSavings = Math.round(estCost * 0.35 * 0.40);
      const fertSavings = Math.min(maxCropFertSavings, Math.round(nutrientAnalysis.total_savings_bdt || 0));
      const adjustedCost = Math.max(0, estCost - fertSavings);

      const estRevMin = Math.round(crop.base_return_min_per_decimal * effectiveLandDecimals);
      const estRevMax = Math.round(crop.base_return_max_per_decimal * effectiveLandDecimals);
      const estRevAvg = Math.round((estRevMin + estRevMax) / 2);
      const estProfitAvg = estRevAvg - adjustedCost;
      const roiPct = adjustedCost > 0 ? Math.round((estProfitAvg / adjustedCost) * 100) : 0;

      let affordabilityStatus = 'AFFORDABLE';
      if (budget > 0) {
        if (adjustedCost <= budget) affordabilityStatus = 'AFFORDABLE';
        else if (adjustedCost <= budget * 1.15) affordabilityStatus = 'NEAR_BUDGET';
        else affordabilityStatus = 'OVER_BUDGET';
      }

      const isLowRiskCrop = String(crop.risk_level || '').includes('Low') || String(crop.risk_level || '').includes('কম (');
      const isHighRiskCrop = String(crop.risk_level || '').includes('High') || String(crop.risk_level || '').includes('উচ্চ');
      const isHighWaterCrop = crop.water_need === 'উচ্চ';
      const isLowWaterCrop = crop.water_need === 'স্বল্প';

      let score = 52;
      const matchReasons = [];

      // 1. Budget fit (up to +24 / -22)
      if (budget <= 0) {
        score += 10;
        matchReasons.push({
          bn: 'বাজেট প্রাক্কলিত (সুনির্দিষ্ট বাজেট দিলে আরও নিখুঁত ফিল্টার হবে)',
          en: 'Estimated budget (set a budget for strict affordability filtering)'
        });
      } else if (affordabilityStatus === 'AFFORDABLE') {
        score += 24;
        matchReasons.push({
          bn: `নির্ধারিত বাজেটের (৳${budget.toLocaleString()}) মধ্যে সম্পূর্ণ বাস্তবায়নযোগ্য`,
          en: `Fits cleanly within saved budget (৳${budget.toLocaleString()})`
        });
      } else if (affordabilityStatus === 'NEAR_BUDGET') {
        score += 8;
        matchReasons.push({
          bn: `বাজেটের কাছাকাছি (অতিরিক্ত প্রয়োজন: ৳${(adjustedCost - budget).toLocaleString()})`,
          en: `Near budget (gap: ৳${(adjustedCost - budget).toLocaleString()})`
        });
      } else {
        score -= 22;
        matchReasons.push({
          bn: `বাজেটের তুলনায় খরচ ৳${(adjustedCost - budget).toLocaleString()} বেশি`,
          en: `Exceeds saved budget by ৳${(adjustedCost - budget).toLocaleString()}`
        });
      }

      // 2. Risk preference alignment (up to +12 / -10)
      if (riskPref === 'LOW') {
        if (isLowRiskCrop) {
          score += 12;
          matchReasons.push({ bn: 'কম ঝুঁকি ও স্থায়ী আয়ের পছন্দের সাথে সামঞ্জস্যপূর্ণ', en: 'Matches LOW risk preference' });
        } else if (isHighRiskCrop) {
          score -= 10;
          matchReasons.push({ bn: 'উচ্চ বাজার/রোগ ঝুঁকি থাকায় কম ঝুঁকি পছন্দে সতর্কতা প্রয়োজন', en: 'Higher market/disease risk vs. LOW preference' });
        } else {
          score += 4;
        }
      } else if (riskPref === 'HIGH') {
        if (roiPct >= 80 || estProfitAvg >= 15000) {
          score += 12;
          matchReasons.push({ bn: `উচ্চ বাণিজ্যিক মুনাফা (${roiPct}% ROI) লক্ষ্যের উপযোগী`, en: `High ROI (${roiPct}%) aligns with commercial risk appetite` });
        } else {
          score += 3;
        }
      } else {
        if (!isHighRiskCrop) score += 8;
        else score += 5;
        matchReasons.push({ bn: 'সুষম ঝুঁকি ও লাভের ভারসাম্যের সাথে মানানসই', en: 'Balanced risk-to-return profile' });
      }

      // 3. Farming goal alignment
      if (isCommercialGoal && (roiPct >= 75 || estRevAvg / effectiveLandDecimals >= 850)) {
        score += 8;
        matchReasons.push({ bn: 'বাণিজ্যিক সর্বোচ্চ মুনাফার লক্ষ্যের সাথে সংগতিপূর্ণ', en: 'Supports commercial profit maximization goal' });
      } else if (isOrganicGoal && (fertSavings > 0 || crop.base_cost_per_decimal <= 400)) {
        score += 8;
        matchReasons.push({ bn: 'কম খরচে জৈব ও সাশ্রয়ী চাষের লক্ষ্যের উপযোগী', en: 'Fits low-cost organic/integrated goal' });
      } else if (isLowRiskNutritionGoal && (isLowRiskCrop || /সবজি|ডাল|ধান|আলু/.test(crop.category + crop.name_bn))) {
        score += 8;
        matchReasons.push({ bn: 'পারিবারিক খাদ্য ও পুষ্টি নিরাপত্তা লক্ষ্যের উপযোগী', en: 'Supports family food & nutrition security' });
      }

      // 4. Farm Resource Synergy
      if (fertSavings > 0 && hasOrganicResources) {
        score += 6;
        matchReasons.push({
          bn: `খামারের জৈব সম্পদে সারের খরচ ৳${fertSavings.toLocaleString()} সাশ্রয়`,
          en: `Saves ৳${fertSavings.toLocaleString()} on fertilizer via farm organic resources`
        });
      }
      if (hasWaterResource && (isHighWaterCrop || crop.water_need === 'মাঝারি')) {
        score += 6;
        matchReasons.push({ bn: 'নিজস্ব সেচ সম্পদের সাথে উচ্চ ফলনশীল সমন্বয়', en: 'Boosted by recorded irrigation/water resource' });
      } else if (!hasWaterResource && isLowWaterCrop) {
        score += 5;
        matchReasons.push({ bn: 'স্বল্প সেচ চাহিদা (অতিরিক্ত পাম্প ছাড়াই উপযোগী)', en: 'Low water demand suits limited irrigation' });
      }
      if (hasPondResource && /সবজি|Vegetable/i.test(crop.category)) {
        score += 4;
        matchReasons.push({ bn: 'পুকুরপাড়ের আর্দ্রতা ও আইলে সমন্বিতভাবে চাষযোগ্য', en: 'Compatible with pond-dyke integrated cultivation' });
      }

      const finalScore = Math.min(98, Math.max(25, score));
      const suitabilityTier = finalScore >= 75 ? 'HIGH' : finalScore >= 55 ? 'MEDIUM' : 'LIMITED';

      return {
        crop_id: crop.crop_id,
        name: crop.name,
        name_bn: crop.name_bn,
        category: crop.category,
        seasons: crop.seasons,
        water_need: crop.water_need,
        risk_level: crop.risk_level,
        suitability_score: finalScore,
        suitability_tier: suitabilityTier,
        affordability_status: affordabilityStatus,
        est_cost: estCost,
        adjusted_cost: adjustedCost,
        fertilizer_savings: fertSavings,
        est_revenue_min: estRevMin,
        est_revenue_max: estRevMax,
        est_revenue_avg: estRevAvg,
        est_profit_avg: estProfitAvg,
        roi_pct: roiPct,
        varieties: crop.varieties || [],
        match_reasons: matchReasons
      };
    }).sort((a, b) => {
      if (b.suitability_score !== a.suitability_score) return b.suitability_score - a.suitability_score;
      return b.est_profit_avg - a.est_profit_avg;
    });

    const integratedOptions = buildResourceIntegratedOptions(
      resourceTypeSet,
      Math.round(nutrientAnalysis.total_savings_bdt || 0),
      effectiveLandDecimals
    );

    const resourceCultivationList = resources.map((r) => ({
      resource_id: r.resource_id,
      resource_name: r.resource_name,
      resource_type: r.resource_type,
      quantity: parseFloat(r.quantity),
      unit: r.unit,
      notes: r.notes || null,
      possible_cultivations: buildPossibleCultivationsForResource(r, resourceTypeSet)
    }));

    return res.status(200).json({
      success: true,
      summary: {
        budget,
        farming_goal: farmingGoal,
        risk_preference: riskPref,
        total_resources: resources.length,
        recorded_resource_types: [...resourceTypeSet],
        effective_land_decimals: effectiveLandDecimals,
        land_source: landSource,
        nutrient_savings_bdt: Math.round(nutrientAnalysis.total_savings_bdt || 0),
        urea_kg_saved: nutrientAnalysis.urea_kg_saved || 0,
        tsp_kg_saved: nutrientAnalysis.tsp_kg_saved || 0,
        mop_kg_saved: nutrientAnalysis.mop_kg_saved || 0,
        affordable_count: cultivableCrops.filter((c) => c.affordability_status === 'AFFORDABLE').length,
        total_crops: cultivableCrops.length
      },
      cultivable_crops: cultivableCrops,
      integrated_options: integratedOptions,
      resource_cultivation_list: resourceCultivationList,
      resource_type_guides: RESOURCE_TYPE_GUIDES
    });
  } catch (error) {
    console.error('[GET /api/resources/cultivation-chart Error]', error);
    return res.status(500).json({
      success: false,
      message: 'বাজেট ও খামার সম্পদ অনুযায়ী চাষের চার্ট তৈরি করতে সমস্যা হয়েছে।'
    });
  }
});

/**
 * PUT /api/resources/:id
 * FR-06, FR-07, FR-27: Update an existing farm resource owned by the authenticated farmer
 */
router.put('/:id', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const resourceId = parseInt(req.params.id, 10);
    if (isNaN(resourceId) || resourceId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ সম্পদ আইডি।' });
    }

    const [existing] = await pool.execute(
      'SELECT * FROM resources WHERE resource_id = ? AND user_id = ? LIMIT 1',
      [resourceId, userId]
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'সম্পদটি খুঁজে পাওয়া যায়নি অথবা আপনার পরিবর্তনের অনুমতি নেই।'
      });
    }

    const { resource_name, resource_type, quantity, unit, notes } = req.body;
    const curr = existing[0];

    const nextName = resource_name !== undefined ? String(resource_name).trim() : curr.resource_name;
    if (nextName.length < 2) {
      return res.status(400).json({ success: false, message: 'সম্পদের সঠিক নাম লিখুন।' });
    }

    const nextType = resource_type !== undefined ? String(resource_type).trim() : curr.resource_type;
    if (!VALID_RESOURCE_TYPES.includes(nextType)) {
      return res.status(400).json({ success: false, message: 'অবৈধ সম্পদের ধরন।' });
    }

    const nextQty = quantity !== undefined ? parseFloat(quantity) : parseFloat(curr.quantity);
    if (isNaN(nextQty) || nextQty <= 0) {
      return res.status(400).json({ success: false, message: 'পরিমাণ শূন্যের বেশি হতে হবে।' });
    }

    const nextUnit = unit !== undefined ? String(unit).trim() : curr.unit;
    if (!nextUnit) {
      return res.status(400).json({ success: false, message: 'একক প্রদান করুন।' });
    }

    const nextNotes = notes !== undefined ? (notes ? String(notes).trim().slice(0, 255) : null) : curr.notes;

    await pool.execute(
      `UPDATE resources
       SET resource_name = ?, resource_type = ?, quantity = ?, unit = ?, notes = ?
       WHERE resource_id = ? AND user_id = ?`,
      [nextName.slice(0, 120), nextType, nextQty, nextUnit.slice(0, 40), nextNotes, resourceId, userId]
    );

    await syncResourcesToProfile(userId);

    const [updated] = await pool.execute('SELECT * FROM resources WHERE resource_id = ? LIMIT 1', [resourceId]);
    return res.status(200).json({
      success: true,
      message: 'খামার সম্পদ সফলভাবে হালনাগাদ হয়েছে।',
      resource: {
        ...updated[0],
        quantity: parseFloat(updated[0].quantity)
      }
    });
  } catch (error) {
    console.error('[PUT /api/resources/:id Error]', error);
    return res.status(500).json({
      success: false,
      message: 'খামার সম্পদ হালনাগাদ করতে সমস্যা হয়েছে।'
    });
  }
});

/**
 * DELETE /api/resources/:id
 * FR-06, FR-27: Delete a resource owned by the authenticated farmer
 */
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const resourceId = parseInt(req.params.id, 10);
    if (isNaN(resourceId) || resourceId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ সম্পদ আইডি।' });
    }

    const [result] = await pool.execute(
      'DELETE FROM resources WHERE resource_id = ? AND user_id = ?',
      [resourceId, userId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'সম্পদটি খুঁজে পাওয়া যায়নি অথবা আপনার মুছে ফেলার অনুমতি নেই।'
      });
    }

    await syncResourcesToProfile(userId);

    return res.status(200).json({
      success: true,
      message: 'খামার সম্পদটি সফলভাবে মুছে ফেলা হয়েছে।'
    });
  } catch (error) {
    console.error('[DELETE /api/resources/:id Error]', error);
    return res.status(500).json({
      success: false,
      message: 'খামার সম্পদ মুছে ফেলতে সমস্যা হয়েছে।'
    });
  }
});

module.exports = router;
