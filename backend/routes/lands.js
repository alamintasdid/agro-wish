/**
 * Multi-plot Land Management API routes (/api/lands).
 */

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { convertToDecimals, convertFromDecimals } = require('../utils/landUnits');
const { CROP_DATABASE } = require('../services/recommendationEngine');

router.use(authenticateToken);

// Map LandManager soil codes to Bangla soil categories used in CROP_DATABASE
const SOIL_CODE_TO_BN = {
  LOAMY: ['দোআঁশ'],
  CLAY_LOAM: ['এঁটেল', 'দোআঁশ'],
  SANDY_LOAM: ['বেলে', 'দোআঁশ'],
  CLAY: ['এঁটেল'],
  SILTY: ['পলি']
};

const SOIL_LABELS = {
  LOAMY: { bn: 'দোআঁশ', en: 'Loamy' },
  CLAY_LOAM: { bn: 'এঁটেল দোআঁশ', en: 'Clay Loam' },
  SANDY_LOAM: { bn: 'বেলে দোআঁশ', en: 'Sandy Loam' },
  CLAY: { bn: 'এঁটেল', en: 'Clay' },
  SILTY: { bn: 'পলি', en: 'Silty' }
};

// Bangladesh DAE/BARI/BRRI elevation suitability per crop_id
const CROP_ELEVATION_PREFS = {
  1: { ideal: ['MEDIUM_LOW', 'LOW', 'MEDIUM_HIGH'], acceptable: ['HIGH'] }, // Boro Rice
  2: { ideal: ['MEDIUM_HIGH', 'MEDIUM_LOW'], acceptable: ['LOW', 'HIGH'] }, // Aman Rice
  3: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: ['MEDIUM_LOW'] }, // Wheat
  4: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: [] }, // Potato
  5: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: ['MEDIUM_LOW'] }, // Maize
  6: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: ['MEDIUM_LOW'] }, // Mustard
  7: { ideal: ['HIGH', 'MEDIUM_HIGH', 'MEDIUM_LOW'], acceptable: [] }, // Aus Rice
  8: { ideal: ['MEDIUM_HIGH', 'MEDIUM_LOW'], acceptable: ['HIGH', 'LOW'] }, // Jute
  9: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: ['MEDIUM_LOW'] }, // Lentil
  10: { ideal: ['HIGH', 'MEDIUM_HIGH'], acceptable: [] } // Brinjal
};

const ELEVATION_LABELS = {
  HIGH: { bn: 'উঁচু জমি', en: 'High Land' },
  HIGH_LAND: { bn: 'উঁচু জমি', en: 'High Land' },
  MEDIUM_HIGH: { bn: 'মাঝারি উঁচু', en: 'Medium High' },
  MEDIUM_LOW: { bn: 'মাঝারি নিচু', en: 'Medium Low' },
  LOW: { bn: 'নিচু জমি', en: 'Low Land' },
  LOW_LAND: { bn: 'নিচু জমি', en: 'Low Land' }
};

function evaluatePlotCrops(land) {
  const area = Math.max(0.1, parseFloat(land.area_decimals) || 0);
  const soilKey = String(land.soil_type || 'LOAMY').toUpperCase();
  const rawElev = String(land.elevation_level || 'MEDIUM_HIGH').toUpperCase();
  const elevKey = rawElev === 'HIGH_LAND' ? 'HIGH' : (rawElev === 'LOW_LAND' ? 'LOW' : rawElev);
  const hasIrrigation = !(
    land.irrigation_facility === false ||
    land.irrigation_facility === 0 ||
    land.irrigation_facility === '0'
  );
  const ownershipKey = String(land.ownership_status || 'OWNED').toUpperCase();

  const plotSoils = SOIL_CODE_TO_BN[soilKey] || ['দোআঁশ'];
  const soilLabel = SOIL_LABELS[soilKey] || { bn: soilKey, en: soilKey };
  const elevLabel = ELEVATION_LABELS[elevKey] || { bn: elevKey, en: elevKey };

  const evaluated = CROP_DATABASE.map((crop) => {
    let score = 0;
    const reasonsBn = [];
    const reasonsEn = [];

    // 1. Soil compatibility (40 pts)
    const exactSoilMatches = plotSoils.filter((s) => crop.suitable_soils.includes(s));
    if (exactSoilMatches.length > 0) {
      score += 40;
      reasonsBn.push(`${soilLabel.bn} মাটি এই ফসলের জন্য উপযোগী`);
      reasonsEn.push(`${soilLabel.en} soil is well-suited for this crop`);
    } else if (
      (plotSoils.includes('পলি') && crop.suitable_soils.includes('দোআঁশ')) ||
      (plotSoils.includes('দোআঁশ') && crop.suitable_soils.includes('পলি'))
    ) {
      score += 26;
      reasonsBn.push(`${soilLabel.bn} মাটিতে মাঝারি থেকে ভালো ফলন সম্ভব`);
      reasonsEn.push(`Moderate to good yield possible in ${soilLabel.en} soil`);
    } else {
      score += 8;
      reasonsBn.push(`${soilLabel.bn} মাটিতে বাড়তি জৈব সার ও পরিচর্যা প্রয়োজন`);
      reasonsEn.push(`Requires extra organic matter and soil care in ${soilLabel.en} soil`);
    }

    // 2. Elevation compatibility (30 pts)
    const elevPref = CROP_ELEVATION_PREFS[crop.crop_id] || {
      ideal: ['HIGH', 'MEDIUM_HIGH'],
      acceptable: ['MEDIUM_LOW']
    };
    if (elevPref.ideal.includes(elevKey)) {
      score += 30;
      reasonsBn.push(`${elevLabel.bn}-তে আদর্শ ফলন পাওয়া যায়`);
      reasonsEn.push(`Ideal match for ${elevLabel.en}`);
    } else if (elevPref.acceptable.includes(elevKey)) {
      score += 18;
      reasonsBn.push(`${elevLabel.bn}-তে পানি নিষ্কাশন/সেচ মেনে চাষযোগ্য`);
      reasonsEn.push(`Cultivable on ${elevLabel.en} with proper drainage/water management`);
    } else {
      score -= 10;
      reasonsBn.push(`${elevLabel.bn}-তে জলাবদ্ধতা বা উচ্চতার ঝুঁকি রয়েছে`);
      reasonsEn.push(`Elevation/waterlogging risk on ${elevLabel.en}`);
    }

    // 3. Irrigation / Water compatibility (25 pts)
    const isRainfedSeason = crop.seasons.includes('খরিপ-১') || crop.seasons.includes('খরিপ-২');
    if (hasIrrigation) {
      score += 25;
      reasonsBn.push('সেচ সুবিধা থাকায় পানির চাহিদা সহজেই পূরণ হবে');
      reasonsEn.push('Available irrigation covers water requirements');
    } else if (crop.water_need === 'স্বল্প') {
      score += 24;
      reasonsBn.push('কম পানির ফসল—বৃষ্টি-নির্ভর বা অবশিষ্ট আর্দ্রতায় চাষযোগ্য');
      reasonsEn.push('Low-water crop suitable for rainfed/residual moisture cultivation');
    } else if (crop.water_need === 'মাঝারি' && isRainfedSeason) {
      score += 20;
      reasonsBn.push('বর্ষা/প্রাক-বর্ষার বৃষ্টিতে সেচ ছাড়াই চাষ সম্ভব');
      reasonsEn.push('Rainfed monsoon/pre-monsoon cultivation is viable');
    } else if (crop.water_need === 'মাঝারি') {
      score += 8;
      reasonsBn.push('সম্পূরক সেচ ছাড়া ফলন কিছুটা কম হতে পারে');
      reasonsEn.push('May need supplemental watering for optimal yield');
    } else {
      score -= 20;
      reasonsBn.push('উচ্চ সেচ প্রয়োজন—সেচ সুবিধা ছাড়া ঝুঁকিপূর্ণ');
      reasonsEn.push('High irrigation demand—risky without irrigation');
    }

    // 4. Ownership / cashflow alignment bonus (5 pts)
    const isFastCashCrop = [4, 5, 6, 9, 10].includes(crop.crop_id);
    if ((ownershipKey === 'LEASED' || ownershipKey === 'SHARECROP' || ownershipKey === 'SHARED') && isFastCashCrop) {
      score += 5;
      reasonsBn.push(
        ownershipKey === 'LEASED'
          ? 'লিজ জমিতে দ্রুত রিটার্ন ও উচ্চ মুনাফার জন্য উপযোগী'
          : 'বর্গা চাষে স্বল্প মেয়াদে ভালো আয় নিশ্চিত করে'
      );
      reasonsEn.push('Fast-turnaround high-ROI option well-suited for leased/sharecropped land');
    } else if (ownershipKey === 'OWNED') {
      score += 5;
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(score)));
    let suitabilityGradeBn = 'সীমিত উপযোগী';
    let suitabilityGradeEn = 'Limited Fit';
    let suitabilityTier = 'LIMITED';

    if (finalScore >= 80) {
      suitabilityGradeBn = 'অত্যন্ত উপযোগী';
      suitabilityGradeEn = 'Highly Suitable';
      suitabilityTier = 'HIGH';
    } else if (finalScore >= 60) {
      suitabilityGradeBn = 'উপযোগী';
      suitabilityGradeEn = 'Suitable';
      suitabilityTier = 'MEDIUM';
    }

    const estCost = Math.round(crop.base_cost_per_decimal * area);
    const estRevenueMin = Math.round(crop.base_return_min_per_decimal * area);
    const estRevenueMax = Math.round(crop.base_return_max_per_decimal * area);
    const estRevenueAvg = Math.round((estRevenueMin + estRevenueMax) / 2);
    const estProfitMin = estRevenueMin - estCost;
    const estProfitMax = estRevenueMax - estCost;
    const estProfitAvg = estRevenueAvg - estCost;
    const roiPct = estCost > 0 ? Math.round((estProfitAvg / estCost) * 100) : 0;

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
      suitability_grade_bn: suitabilityGradeBn,
      suitability_grade_en: suitabilityGradeEn,
      est_cost: estCost,
      est_revenue_min: estRevenueMin,
      est_revenue_max: estRevenueMax,
      est_revenue_avg: estRevenueAvg,
      est_profit_min: estProfitMin,
      est_profit_max: estProfitMax,
      est_profit_avg: estProfitAvg,
      roi_pct: roiPct,
      varieties: (crop.varieties || []).slice(0, 3),
      rationale_bn: crop.rationale_bn,
      match_reasons_bn: reasonsBn,
      match_reasons_en: reasonsEn
    };
  });

  // Include crops with meaningful suitability (>= 45), sorted by score then avg profit
  return evaluated
    .filter((c) => c.suitability_score >= 45)
    .sort((a, b) => b.suitability_score - a.suitability_score || b.est_profit_avg - a.est_profit_avg);
}

/**
 * GET /api/lands
 * List authenticated farmer's land plots and unit conversions.
 */
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [lands] = await pool.execute(
      'SELECT * FROM lands WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const totalDecimals = parseFloat(
      lands.reduce((sum, l) => sum + (parseFloat(l.area_decimals) || 0), 0).toFixed(2)
    );

    return res.status(200).json({
      success: true,
      count: lands.length,
      total_decimals: totalDecimals,
      conversions: {
        decimal: totalDecimals,
        katha: convertFromDecimals(totalDecimals, 'katha'),
        bigha: convertFromDecimals(totalDecimals, 'bigha'),
        acre: convertFromDecimals(totalDecimals, 'acre'),
        hectare: convertFromDecimals(totalDecimals, 'hectare')
      },
      lands
    });
  } catch (error) {
    console.error('[GET /api/lands Error]', error);
    return res.status(500).json({ success: false, message: 'জমির তালিকা লোড করতে সমস্যা হয়েছে।' });
  }
});

/**
 * POST /api/lands
 * Create a new land plot for the authenticated farmer.
 */
router.post('/', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const {
      plot_name,
      area_decimals,
      area,
      unit = 'decimal',
      soil_type = 'LOAMY',
      elevation_level = 'MEDIUM_HIGH',
      irrigation_facility = 1,
      ownership_status = 'OWNED'
    } = req.body;

    if (!plot_name || typeof plot_name !== 'string' || !plot_name.trim()) {
      return res.status(400).json({ success: false, message: 'প্লটের নাম প্রদান করুন।' });
    }

    const decimals = area_decimals !== undefined && area_decimals !== ''
      ? parseFloat(area_decimals)
      : convertToDecimals(area, unit);

    if (isNaN(decimals) || decimals <= 0) {
      return res.status(400).json({ success: false, message: 'জমির পরিমাণ শূন্যের বেশি হতে হবে।' });
    }

    const ELEVATION_MAP = {
      HIGH: 'HIGH_LAND',
      HIGH_LAND: 'HIGH_LAND',
      MEDIUM_HIGH: 'MEDIUM_HIGH',
      MEDIUM_LOW: 'MEDIUM_LOW',
      LOW: 'LOW_LAND',
      LOW_LAND: 'LOW_LAND'
    };
    const OWNERSHIP_MAP = {
      OWNED: 'OWNED',
      LEASED: 'LEASED',
      SHARED: 'SHARED',
      SHARECROP: 'SHARED'
    };
    const SOIL_SET = new Set(['CLAY', 'SANDY', 'LOAMY', 'CLAY_LOAM', 'SANDY_LOAM', 'SILTY']);

    const cleanSoil = SOIL_SET.has(String(soil_type).toUpperCase()) ? String(soil_type).toUpperCase() : 'LOAMY';
    const cleanElevation = ELEVATION_MAP[String(elevation_level).toUpperCase()] || 'MEDIUM_HIGH';
    const cleanOwnership = OWNERSHIP_MAP[String(ownership_status).toUpperCase()] || 'OWNED';
    const irrigationFlag = irrigation_facility === false || irrigation_facility === 0 || irrigation_facility === '0' ? 0 : 1;

    const [result] = await pool.execute(
      `INSERT INTO lands (user_id, plot_name, area_decimals, soil_type, elevation_level, irrigation_facility, ownership_status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, plot_name.trim(), decimals, cleanSoil, cleanElevation, irrigationFlag, cleanOwnership]
    );

    return res.status(201).json({
      success: true,
      message: 'নতুন জমির প্লট সফলভাবে সংরক্ষিত হয়েছে।',
      land_id: result.insertId,
      area_decimals: decimals
    });
  } catch (error) {
    console.error('[POST /api/lands Error]', error);
    return res.status(500).json({ success: false, message: 'জমি সংরক্ষণ করতে সমস্যা হয়েছে।' });
  }
});

const LAND_SOIL_TO_BN = {
  LOAMY: 'দোআঁশ',
  SANDY: 'বেলে',
  SANDY_LOAM: 'বেলে',
  CLAY: 'এঁটেল',
  CLAY_LOAM: 'এঁটেল',
  SILTY: 'পলি'
};

function mapLandSoilToProfileBn(soilType) {
  return LAND_SOIL_TO_BN[String(soilType || '').toUpperCase()] || 'দোআঁশ';
}

async function applyPlotFieldsToProfile(userId, landSize, soilTypeBn, waterAvailabilityBn) {
  const [existing] = await pool.execute(
    'SELECT profile_id FROM farmer_profiles WHERE user_id = ? LIMIT 1',
    [userId]
  );

  if (existing.length > 0) {
    if (soilTypeBn && waterAvailabilityBn) {
      await pool.execute(
        'UPDATE farmer_profiles SET land_size = ?, soil_type = ?, water_availability = ? WHERE user_id = ?',
        [landSize, soilTypeBn, waterAvailabilityBn, userId]
      );
    } else {
      await pool.execute(
        'UPDATE farmer_profiles SET land_size = ? WHERE user_id = ?',
        [landSize, userId]
      );
    }
  } else {
    await pool.execute(
      'INSERT INTO farmer_profiles (user_id, land_size, soil_type, water_availability) VALUES (?, ?, ?, ?)',
      [userId, landSize, soilTypeBn || 'দোআঁশ', waterAvailabilityBn || 'মাঝারি']
    );
  }
}

/**
 * POST /api/lands/sync-profile
 * Syncs the total decimals of all farmer plots into farmer_profiles.land_size.
 */
router.post('/sync-profile', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [lands] = await pool.execute(
      'SELECT * FROM lands WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    if (lands.length === 0) {
      return res.status(400).json({ success: false, message: 'প্রথমে অন্তত একটি জমির প্লট যোগ করুন।' });
    }

    const totalDecimals = parseFloat(
      lands.reduce((sum, l) => sum + (parseFloat(l.area_decimals) || 0), 0).toFixed(2)
    );
    await applyPlotFieldsToProfile(userId, totalDecimals, null, null);

    return res.status(200).json({
      success: true,
      message: `মোট ${totalDecimals} শতক জমি খামার প্রোফাইলে সংযুক্ত হয়েছে!`,
      land_size: totalDecimals
    });
  } catch (error) {
    console.error('[POST /api/lands/sync-profile Error]', error);
    return res.status(500).json({ success: false, message: 'খামার প্রোফাইলে জমি সংযুক্ত করতে সমস্যা হয়েছে।' });
  }
});

/**
 * POST /api/lands/:id/apply-to-profile
 * Applies a specific land plot's area, soil type, and irrigation status to farmer_profiles.
 */
router.post('/:id/apply-to-profile', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const landId = parseInt(req.params.id, 10);
    if (isNaN(landId) || landId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ জমি আইডি।' });
    }

    const [rows] = await pool.execute(
      'SELECT * FROM lands WHERE land_id = ? AND user_id = ?',
      [landId, userId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'জমির প্লটটি খুঁজে পাওয়া যায়নি।' });
    }

    const plot = rows[0];
    const areaDecimals = parseFloat(plot.area_decimals) || 0;
    const soilBn = mapLandSoilToProfileBn(plot.soil_type);
    const waterBn = plot.irrigation_facility ? 'উচ্চ' : 'স্বল্প';

    await applyPlotFieldsToProfile(userId, areaDecimals, soilBn, waterBn);

    return res.status(200).json({
      success: true,
      message: `'${plot.plot_name}' (${areaDecimals} শতক, ${soilBn} মাটি) খামার প্রোফাইলে প্রয়োগ করা হয়েছে!`,
      applied: {
        land_id: plot.land_id,
        plot_name: plot.plot_name,
        land_size: areaDecimals,
        soil_type: soilBn,
        water_availability: waterBn
      }
    });
  } catch (error) {
    console.error('[POST /api/lands/:id/apply-to-profile Error]', error);
    return res.status(500).json({ success: false, message: 'প্লটের তথ্য প্রোফাইলে প্রয়োগ করতে সমস্যা হয়েছে।' });
  }
});

/**
 * GET /api/lands/crop-chart
 * Computes a full crop suitability chart across all saved land plots for the authenticated farmer.
 */
router.get('/crop-chart', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [lands] = await pool.execute(
      'SELECT * FROM lands WHERE user_id = ? ORDER BY created_at DESC',
      [userId]
    );

    const plotCharts = lands.map((land) => {
      const areaDecimals = parseFloat(land.area_decimals) || 0;
      const suitableCrops = evaluatePlotCrops(land);
      return {
        land_id: land.land_id,
        plot_name: land.plot_name,
        area_decimals: areaDecimals,
        soil_type: land.soil_type || 'LOAMY',
        elevation_level: land.elevation_level || 'MEDIUM_HIGH',
        irrigation_facility: Boolean(land.irrigation_facility),
        ownership_status: land.ownership_status || 'OWNED',
        suitable_crops: suitableCrops
      };
    });

    const totalDecimals = parseFloat(
      plotCharts.reduce((sum, p) => sum + (parseFloat(p.area_decimals) || 0), 0).toFixed(2)
    );

    // Aggregate crop suitability across all saved plots (weighted by plot area)
    const aggMap = new Map();
    for (const plot of plotCharts) {
      const weight = Math.max(0.1, plot.area_decimals);
      for (const crop of plot.suitable_crops) {
        if (!aggMap.has(crop.crop_id)) {
          aggMap.set(crop.crop_id, {
            ...crop,
            weighted_score_sum: crop.suitability_score * weight,
            total_weight: weight,
            matching_plots: [{ land_id: plot.land_id, plot_name: plot.plot_name, score: crop.suitability_score, area_decimals: plot.area_decimals }]
          });
        } else {
          const entry = aggMap.get(crop.crop_id);
          entry.weighted_score_sum += crop.suitability_score * weight;
          entry.total_weight += weight;
          entry.est_cost += crop.est_cost;
          entry.est_revenue_min += crop.est_revenue_min;
          entry.est_revenue_max += crop.est_revenue_max;
          entry.est_revenue_avg += crop.est_revenue_avg;
          entry.est_profit_min += crop.est_profit_min;
          entry.est_profit_max += crop.est_profit_max;
          entry.est_profit_avg += crop.est_profit_avg;
          entry.matching_plots.push({ land_id: plot.land_id, plot_name: plot.plot_name, score: crop.suitability_score, area_decimals: plot.area_decimals });
        }
      }
    }

    const combinedCrops = [...aggMap.values()]
      .map((entry) => {
        const avgScore = Math.round(entry.weighted_score_sum / entry.total_weight);
        const roiPct = entry.est_cost > 0 ? Math.round((entry.est_profit_avg / entry.est_cost) * 100) : 0;
        let tier = 'LIMITED';
        let gradeBn = 'সীমিত উপযোগী';
        let gradeEn = 'Limited Fit';
        if (avgScore >= 80) {
          tier = 'HIGH';
          gradeBn = 'অত্যন্ত উপযোগী';
          gradeEn = 'Highly Suitable';
        } else if (avgScore >= 60) {
          tier = 'MEDIUM';
          gradeBn = 'উপযোগী';
          gradeEn = 'Suitable';
        }
        return {
          crop_id: entry.crop_id,
          name: entry.name,
          name_bn: entry.name_bn,
          category: entry.category,
          seasons: entry.seasons,
          water_need: entry.water_need,
          risk_level: entry.risk_level,
          suitability_score: avgScore,
          suitability_tier: tier,
          suitability_grade_bn: gradeBn,
          suitability_grade_en: gradeEn,
          est_cost: entry.est_cost,
          est_revenue_min: entry.est_revenue_min,
          est_revenue_max: entry.est_revenue_max,
          est_revenue_avg: entry.est_revenue_avg,
          est_profit_min: entry.est_profit_min,
          est_profit_max: entry.est_profit_max,
          est_profit_avg: entry.est_profit_avg,
          roi_pct: roiPct,
          varieties: entry.varieties,
          rationale_bn: entry.rationale_bn,
          match_reasons_bn: entry.match_reasons_bn,
          match_reasons_en: entry.match_reasons_en,
          matching_plots: entry.matching_plots
        };
      })
      .sort((a, b) => b.suitability_score - a.suitability_score || b.est_profit_avg - a.est_profit_avg);

    return res.status(200).json({
      success: true,
      total_plots: plotCharts.length,
      total_decimals: totalDecimals,
      combined_crops: combinedCrops,
      plot_charts: plotCharts
    });
  } catch (error) {
    console.error('[GET /api/lands/crop-chart Error]', error);
    return res.status(500).json({
      success: false,
      message: 'জমির উপযোগী ফসলের চার্ট তৈরি করতে সমস্যা হয়েছে।'
    });
  }
});

/**
 * GET /api/lands/:id
 * Fetch a single plot owned by the authenticated farmer.
 */
router.get('/:id', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const landId = parseInt(req.params.id, 10);
    if (isNaN(landId) || landId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ জমি আইডি।' });
    }

    const [rows] = await pool.execute(
      'SELECT * FROM lands WHERE land_id = ? AND user_id = ?',
      [landId, userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'জমির প্লটটি খুঁজে পাওয়া যায়নি।' });
    }

    return res.status(200).json({ success: true, land: rows[0] });
  } catch (error) {
    console.error('[GET /api/lands/:id Error]', error);
    return res.status(500).json({ success: false, message: 'জমির তথ্য লোড করতে সমস্যা হয়েছে।' });
  }
});

/**
 * DELETE /api/lands/:id
 * Delete a plot owned by the authenticated farmer.
 */
router.delete('/:id', async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const landId = parseInt(req.params.id, 10);
    if (isNaN(landId) || landId <= 0) {
      return res.status(400).json({ success: false, message: 'অবৈধ জমি আইডি।' });
    }

    const [result] = await pool.execute(
      'DELETE FROM lands WHERE land_id = ? AND user_id = ?',
      [landId, userId]
    );

    if (!result || result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'জমির প্লটটি খুঁজে পাওয়া যায়নি।' });
    }

    return res.status(200).json({ success: true, message: 'জমির প্লটটি মুছে ফেলা হয়েছে।' });
  } catch (error) {
    console.error('[DELETE /api/lands/:id Error]', error);
    return res.status(500).json({ success: false, message: 'জমি মুছতে সমস্যা হয়েছে।' });
  }
});

module.exports = router;
