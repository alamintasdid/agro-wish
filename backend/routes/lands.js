/**
 * Multi-plot Land Management API routes (/api/lands).
 */

const express = require('express');
const router = express.Router();
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const { convertToDecimals, convertFromDecimals } = require('../utils/landUnits');

router.use(authenticateToken);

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
