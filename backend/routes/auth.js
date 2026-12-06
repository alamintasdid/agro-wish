/**
 * agroWish Backend - Authentication and Session Routes
 * SE-331 Software Engineering Design Capstone Project
 * Member 2: Most Tasnim Jahan Rifa (ID: 241-35-116)
 * 
 * SRS Reference:
 * - Section 5: FR-01 (User Registration and Login), FR-02 (RBAC), FR-03 (Profile), FR-07 (Input Validation), FR-31 (Session/Logout)
 * - Section 6: NFR-04 (Security, Bcrypt Salt Rounds = 10, JWT)
 * - Section 7.4: ERD (users, farmer_profiles)
 */

const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../db');
const { authenticateToken } = require('../middleware/auth');
const {
  RFC_EMAIL_REGEX,
  BD_PHONE_REGEX,
  normalizeBdPhone,
  validatePasswordStrength,
  getLockedFields
} = require('../utils/validation');

const JWT_SECRET = process.env.JWT_SECRET || 'agrowish_secret_key_jwt_2026';
const JWT_EXPIRES_IN = '1d'; // 24-hour session expiration as per SRS

/**
 * Generates signed JWT token containing id, full_name, email, phone, and role
 */
function generateToken(payload) {
  return jwt.sign(
    {
      id: payload.id,
      user_id: payload.id,
      full_name: payload.full_name,
      name: payload.full_name,
      email: payload.email || null,
      phone: payload.phone || null,
      role: payload.role
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

/**
 * POST /api/auth/register
 * FR-01, FR-07, NFR-04: Registration with EITHER email OR Bangladeshi phone (or optionally both),
 * strong password validation (8+ chars, 1+ number, 1+ special char), and bcrypt hashing.
 */
router.post('/register', async (req, res) => {
  try {
    const { email, phone, password, role } = req.body;
    const full_name = req.body.full_name || req.body.name;

    // 1. Validate full name
    if (!full_name || typeof full_name !== 'string' || !full_name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'অনুগ্রহ করে আপনার সম্পূর্ণ নাম প্রদান করুন।'
      });
    }

    const trimmedName = full_name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      return res.status(400).json({
        success: false,
        message: 'পূর্ণ নাম কমপক্ষে ২ থেকে ১০০ অক্ষরের মধ্যে হতে হবে।'
      });
    }

    // 2. Validate email OR phone (at least one mandatory, providing both is optional)
    const rawEmail = email !== undefined && email !== null ? String(email).trim().toLowerCase() : '';
    const rawPhone = phone !== undefined && phone !== null ? normalizeBdPhone(phone) : '';

    if (!rawEmail && !rawPhone) {
      return res.status(400).json({
        success: false,
        message: 'নিবন্ধনের জন্য ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর—যেকোনো একটি প্রদান করা আবশ্যক।'
      });
    }

    if (rawEmail && !RFC_EMAIL_REGEX.test(rawEmail)) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক ইমেইল ঠিকানা দিন (যেমন: farmer@example.com)।'
      });
    }

    if (rawPhone && !BD_PHONE_REGEX.test(rawPhone)) {
      return res.status(400).json({
        success: false,
        message: 'সঠিক ১১ ডিজিটের বাংলাদেশী মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।'
      });
    }

    // 3. Validate password security (min 8 chars, >=1 digit, >=1 special char)
    if (!password || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'পাসওয়ার্ড প্রদান করা আবশ্যক।'
      });
    }

    const pwdCheck = validatePasswordStrength(password);
    if (!pwdCheck.valid) {
      return res.status(400).json({
        success: false,
        message: pwdCheck.message
      });
    }

    // 4. Check duplicate email / phone
    if (rawEmail) {
      const [existingEmail] = await pool.execute(
        'SELECT user_id FROM users WHERE LOWER(email) = ? LIMIT 1',
        [rawEmail]
      );
      if (existingEmail.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'এই ইমেইলটি ইতিমধ্যে নিবন্ধিত হয়েছে।'
        });
      }
    }

    if (rawPhone) {
      const [existingPhone] = await pool.execute(
        'SELECT user_id FROM users WHERE phone = ? LIMIT 1',
        [rawPhone]
      );
      if (existingPhone.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'এই মোবাইল নম্বরটি ইতিমধ্যে নিবন্ধিত হয়েছে।'
        });
      }
    }

    // 5. Hash password using bcryptjs (salt rounds = 10)
    const password_hash = await bcrypt.hash(password, 10);

    // 6. Determine original registration identifier (locked on future profile edits)
    const assignedRole = (role && String(role).toUpperCase() === 'ADMIN') ? 'ADMIN' : 'FARMER';
    const registeredWith = rawEmail && rawPhone ? 'both' : (rawEmail ? 'email' : 'phone');
    const finalEmail = rawEmail || null;
    const finalPhone = rawPhone || null;

    const [insertResult] = await pool.execute(
      `INSERT INTO users (full_name, email, phone, registered_with, password_hash, role)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [trimmedName, finalEmail, finalPhone, registeredWith, password_hash, assignedRole]
    );

    const newUserId = insertResult.insertId;

    // Auto-create initial farmer_profile for farmers (FR-03)
    if (assignedRole === 'FARMER') {
      try {
        await pool.execute(
          'INSERT INTO farmer_profiles (user_id) VALUES (?)',
          [newUserId]
        );
      } catch (profileErr) {
        console.warn(`[Profile Initialization Warning] Deferred profile creation for user ${newUserId}: ${profileErr.message}`);
      }
    }

    const userData = {
      id: newUserId,
      user_id: newUserId,
      full_name: trimmedName,
      name: trimmedName,
      email: finalEmail,
      phone: finalPhone,
      registered_with: registeredWith,
      locked_fields: getLockedFields(registeredWith),
      blood_group: null,
      nationality: null,
      role: assignedRole
    };

    const token = generateToken(userData);

    return res.status(201).json({
      success: true,
      message: 'ব্যবহারকারী সফলভাবে নিবন্ধিত হয়েছে।',
      token,
      user: userData
    });
  } catch (error) {
    console.error('[Register API Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage
    });
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'এই ইমেইল অথবা মোবাইল নম্বরটি ইতিমধ্যে ব্যবহৃত হয়েছে।'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'সার্ভারে অভ্যন্তরীণ ত্রুটি দেখা দিয়েছে। দয়া করে আবার চেষ্টা করুন।',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * POST /api/auth/login
 * FR-01, NFR-04: Login with either Email OR 11-digit BD Phone number + bcrypt comparison + 1-day JWT
 */
router.post('/login', async (req, res) => {
  try {
    const rawIdentifier = req.body.identifier ?? req.body.email ?? req.body.phone;
    const { password } = req.body;

    if (!rawIdentifier || typeof rawIdentifier !== 'string' || !rawIdentifier.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: 'ইমেইল অথবা মোবাইল নম্বর এবং পাসওয়ার্ড প্রদান করুন।'
      });
    }

    const trimmed = rawIdentifier.trim();
    const isEmailInput = trimmed.includes('@');
    let rows = [];

    if (isEmailInput) {
      const normalizedEmail = trimmed.toLowerCase();
      if (!RFC_EMAIL_REGEX.test(normalizedEmail)) {
        return res.status(400).json({
          success: false,
          message: 'সঠিক ইমেইল ঠিকানা প্রদান করুন।'
        });
      }
      const [found] = await pool.execute(
        `SELECT user_id, full_name, email, phone, registered_with, password_hash, role, blood_group, nationality
         FROM users
         WHERE LOWER(email) = ?
         LIMIT 1`,
        [normalizedEmail]
      );
      rows = found;
    } else {
      const normalizedPhone = normalizeBdPhone(trimmed);
      if (!BD_PHONE_REGEX.test(normalizedPhone)) {
        return res.status(400).json({
          success: false,
          message: 'সঠিক ইমেইল অথবা ১১ ডিজিটের মোবাইল নম্বর (01XXXXXXXXX) দিন।'
        });
      }
      const [found] = await pool.execute(
        `SELECT user_id, full_name, email, phone, registered_with, password_hash, role, blood_group, nationality
         FROM users
         WHERE phone = ?
         LIMIT 1`,
        [normalizedPhone]
      );
      rows = found;
    }

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'ভুল ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ড।'
      });
    }

    const user = rows[0];

    // Compare input password with bcrypt.compare
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'ভুল ইমেইল/মোবাইল নম্বর অথবা পাসওয়ার্ড।'
      });
    }

    const registeredWith = user.registered_with || (user.email ? 'email' : 'phone');
    const payload = {
      id: user.user_id,
      user_id: user.user_id,
      full_name: user.full_name,
      name: user.full_name,
      email: user.email || null,
      phone: user.phone || null,
      role: user.role
    };

    const token = generateToken(payload);

    return res.status(200).json({
      success: true,
      message: 'লগইন সফল হয়েছে!',
      token,
      user: {
        id: user.user_id,
        user_id: user.user_id,
        full_name: user.full_name,
        name: user.full_name,
        email: user.email || null,
        phone: user.phone || null,
        registered_with: registeredWith,
        locked_fields: getLockedFields(registeredWith),
        blood_group: user.blood_group || null,
        nationality: user.nationality || null,
        role: user.role
      }
    });
  } catch (error) {
    console.error('[Login API Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage
    });
    return res.status(500).json({
      success: false,
      message: 'সার্ভারে অভ্যন্তরীণ ত্রুটি দেখা দিয়েছে। দয়া করে আবার চেষ্টা করুন।',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * GET /api/auth/me
 * FR-01, FR-03: Protected route returning the current authenticated user's details
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id || req.user.user_id;
    const [rows] = await pool.execute(
      `SELECT u.user_id, u.full_name, u.email, u.phone, u.registered_with, u.role,
              u.blood_group, u.nationality, u.created_at, u.updated_at AS user_updated_at,
              fp.profile_id, fp.district, fp.upazila, fp.land_size, fp.soil_type,
              fp.water_availability, fp.season, fp.budget, fp.farming_goal, fp.risk_preference,
              fp.has_pond, fp.pond_size, fp.existing_resources, fp.updated_at AS profile_updated_at
       FROM users u
       LEFT JOIN farmer_profiles fp ON u.user_id = fp.user_id
       WHERE u.user_id = ?
       LIMIT 1`,
      [userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ব্যবহারকারীর তথ্য খুঁজে পাওয়া যায়নি।'
      });
    }

    const userData = rows[0];
    const registeredWith = userData.registered_with || (userData.email ? 'email' : 'phone');

    let parsedResources = [];
    if (userData.existing_resources) {
      try {
        parsedResources = typeof userData.existing_resources === 'string'
          ? JSON.parse(userData.existing_resources)
          : userData.existing_resources;
      } catch {
        parsedResources = [];
      }
    }

    return res.status(200).json({
      success: true,
      user: {
        id: userData.user_id,
        user_id: userData.user_id,
        full_name: userData.full_name,
        name: userData.full_name,
        email: userData.email || null,
        phone: userData.phone || null,
        registered_with: registeredWith,
        locked_fields: getLockedFields(registeredWith),
        blood_group: userData.blood_group || null,
        nationality: userData.nationality || null,
        role: userData.role,
        created_at: userData.created_at,
        updated_at: userData.user_updated_at,
        profile: {
          profile_id: userData.profile_id,
          district: userData.district,
          upazila: userData.upazila,
          land_size: userData.land_size !== null ? parseFloat(userData.land_size) : null,
          soil_type: userData.soil_type,
          water_availability: userData.water_availability,
          season: userData.season,
          budget: userData.budget !== null ? parseFloat(userData.budget) : 0,
          farming_goal: userData.farming_goal || 'সুষম মুনাফা ও খাদ্য নিরাপত্তা',
          risk_preference: userData.risk_preference || 'MEDIUM',
          has_pond: Boolean(userData.has_pond),
          pond_size: userData.pond_size !== null ? parseFloat(userData.pond_size) : 0,
          existing_resources: parsedResources,
          updated_at: userData.profile_updated_at
        }
      }
    });
  } catch (error) {
    console.error('[Me API Error]', {
      message: error.message,
      code: error.code,
      sqlMessage: error.sqlMessage
    });
    return res.status(500).json({
      success: false,
      message: 'প্রোফাইল তথ্য লোড করতে সমস্যা হয়েছে।',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

/**
 * POST /api/auth/logout
 * FR-31: Logout and Session Handling
 */
router.post('/logout', authenticateToken, (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'সফলভাবে লগআউট সম্পন্ন হয়েছে।'
  });
});

module.exports = router;
